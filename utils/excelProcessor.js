// backend/utils/excelProcessor.js

const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');
const chokidar = require('chokidar'); // For watching folder changes

/**
 * Excel Processor utility to handle both .xlsx and .xlsb files
 */
class ExcelProcessor {
  constructor(watchFolder) {
    this.watchFolder = watchFolder;
    this.processedFiles = new Set();
  }

  /**
   * Initialize the watcher for new Excel files
   * @param {Function} callback - Function to call when new files are processed
   */
  initWatcher(callback) {
    console.log(`Watching folder: ${this.watchFolder} for new Excel files`);
    
    const watcher = chokidar.watch(this.watchFolder, {
      ignored: /(^|[\/\\])\../, // Ignore dot files
      persistent: true
    });

    watcher
      .on('add', async (filePath) => {
        if (this.isExcelFile(filePath) && !this.processedFiles.has(filePath)) {
          console.log(`New Excel file detected: ${filePath}`);
          try {
            const data = await this.processExcelFile(filePath);
            this.processedFiles.add(filePath);
            if (callback && typeof callback === 'function') {
              callback(filePath, data);
            }
          } catch (error) {
            console.error(`Error processing file ${filePath}:`, error);
          }
        }
      });

    return watcher;
  }

  /**
   * Check if file is an Excel file
   * @param {string} filePath - Path to the file
   * @returns {boolean}
   */
  isExcelFile(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    return ext === '.xlsx' || ext === '.xlsb';
  }

  /**
   * Process an Excel file and extract data
   * @param {string} filePath - Path to the Excel file
   * @returns {Promise<Object>} - Processed data
   */
  async processExcelFile(filePath) {
    const workbook = new ExcelJS.Workbook();
    let excelData = {};
    
    try {
      // Load the workbook based on file extension
      const ext = path.extname(filePath).toLowerCase();
      if (ext === '.xlsx') {
        await workbook.xlsx.readFile(filePath);
      } else if (ext === '.xlsb') {
        await workbook.xlsb.readFile(filePath);
      } else {
        throw new Error('Unsupported file format');
      }

      // Process each worksheet
      workbook.eachSheet((worksheet, sheetId) => {
        const sheetName = worksheet.name;
        excelData[sheetName] = {
          columns: [],
          rows: []
        };

        // Get column headers (assuming they're in the first row)
        const headerRow = worksheet.getRow(1);
        headerRow.eachCell((cell, colNumber) => {
          excelData[sheetName].columns.push({
            index: colNumber,
            name: cell.value ? cell.value.toString() : `Column${colNumber}`
          });
        });

        // Check for special AEP Energy Matrix format
        const isMatrixFormat = this.detectMatrixFormat(worksheet);
        
        if (isMatrixFormat) {
          // Handle the special matrix format
          excelData[sheetName].matrixFormat = true;
          excelData[sheetName].matrixData = this.extractMatrixData(worksheet);
        } else {
          // Process regular data rows (starting from row 2)
          for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
            const row = worksheet.getRow(rowNumber);
            if (this.isEmptyRow(row)) continue;
            
            const rowData = {};
            row.eachCell((cell, colNumber) => {
              const columnName = excelData[sheetName].columns[colNumber - 1]?.name || `Column${colNumber}`;
              rowData[columnName] = cell.value;
            });
            
            excelData[sheetName].rows.push(rowData);
          }
        }
      });

      return {
        fileName: path.basename(filePath),
        fileType: path.extname(filePath).substring(1),
        data: excelData
      };
    } catch (error) {
      console.error(`Error processing Excel file ${filePath}:`, error);
      throw error;
    }
  }

  /**
   * Detect if worksheet follows the AEP Energy Matrix format
   * @param {Worksheet} worksheet - ExcelJS worksheet
   * @returns {boolean}
   */
  detectMatrixFormat(worksheet) {
    // Look for "Matrix Pricing Finder" text which appears in the AEP template
    let isMatrixFormat = false;
    worksheet.eachRow((row, rowNumber) => {
      row.eachCell((cell) => {
        if (cell.value && typeof cell.value === 'string' && 
            cell.value.includes('Matrix Pricing Finder')) {
          isMatrixFormat = true;
        }
      });
    });
    return isMatrixFormat;
  }

  /**
   * Extract data from the AEP Energy Matrix format
   * @param {Worksheet} worksheet - ExcelJS worksheet
   * @returns {Object} - Structured matrix data
   */
  extractMatrixData(worksheet) {
    const matrixData = {
      date: null,
      inputs: {},
      terms: [],
      prices: {}
    };

    // Extract date
    worksheet.eachRow((row, rowNumber) => {
      row.eachCell((cell, colNumber) => {
        if (cell.value && typeof cell.value === 'string' && 
            cell.value.includes('Date of Matrix')) {
          // Look for the date value in adjacent cells
          const dateCell = worksheet.getCell(rowNumber, colNumber + 1);
          if (dateCell.value) {
            matrixData.date = dateCell.value;
          }
        }
      });
    });

    // Extract input fields
    const inputFields = ['Matrix Type', 'State', 'Utility', 'Rate Class', 'Rate Code(s)/Description',
                         'Start Month-Yr', 'Annual MWhs', 'Load Factor'];
    
    inputFields.forEach(field => {
      worksheet.eachRow((row, rowNumber) => {
        row.eachCell((cell, colNumber) => {
          if (cell.value === field) {
            // Get the value from the adjacent cell
            const valueCell = worksheet.getCell(rowNumber, colNumber + 1);
            matrixData.inputs[field] = valueCell.value;
          }
        });
      });
    });

    // Extract term months and pricing data
    let termRow = null;
    let priceRows = [];

    worksheet.eachRow((row, rowNumber) => {
      row.eachCell((cell) => {
        if (cell.value === 'Term (Months)') {
          termRow = rowNumber;
        }
      });
    });

    if (termRow) {
      // Get terms
      const row = worksheet.getRow(termRow + 1);
      row.eachCell((cell, colNumber) => {
        if (cell.value && typeof cell.value === 'number') {
          matrixData.terms.push(cell.value);
        }
      });

      // Get price rows (they follow the term row)
      for (let i = termRow + 2; i < termRow + 6; i++) {
        const row = worksheet.getRow(i);
        if (!this.isEmptyRow(row)) {
          priceRows.push(i);
        }
      }

      // Extract prices for each term
      matrixData.terms.forEach((term, index) => {
        matrixData.prices[term] = {};
        priceRows.forEach((rowNum, priceIndex) => {
          const cell = worksheet.getCell(rowNum, index + 2); // +2 because terms start in column B
          matrixData.prices[term][`price${priceIndex + 1}`] = cell.value;
        });
      });
    }

    return matrixData;
  }

  /**
   * Check if a row is empty
   * @param {Row} row - ExcelJS row
   * @returns {boolean}
   */
  isEmptyRow(row) {
    let isEmpty = true;
    row.eachCell((cell) => {
      if (cell.value !== null && cell.value !== undefined && cell.value !== '') {
        isEmpty = false;
      }
    });
    return isEmpty;
  }
}

module.exports = ExcelProcessor;