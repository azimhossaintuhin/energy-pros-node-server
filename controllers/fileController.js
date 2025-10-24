const { PrismaClient } = require('@prisma/client');
const path = require('path');
const XLSX = require('xlsx');
const fs = require('fs');
const { log } = require('console');
const prisma = new PrismaClient();

// Define supplier schema mapping
const SUPPLIER_SCHEMAS = {
  'engie': 'engie',
  'directenergy': 'directenergy',
  'direct energy': 'directenergy',
  'DE': 'directenergy'
  // Add more suppliers here as needed
  // 'aepenergy': 'aepEnergy',
  // 'constellation': 'constellation',
};

// Get the correct schema name based on supplier
function getSchemaName(supplierName) {
  const normalizedSupplier = supplierName.toLowerCase().trim();
  return SUPPLIER_SCHEMAS[normalizedSupplier] || null;
}

exports.uploadFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded!' });
    }

    const { supplier_name } = req.body;
    
    if (!supplier_name) {
      // Clean up uploaded file if supplier name is missing
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({ message: 'Supplier name is required!' });
    }

    // Validate supplier schema exists
    const schemaName = getSchemaName(supplier_name);
    if (!schemaName) {
      // Clean up uploaded file if supplier is not supported
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({ 
        message: `Supplier '${supplier_name}' is not supported. Supported suppliers: ${Object.keys(SUPPLIER_SCHEMAS).join(', ')}` 
      });
    }

    // Check if file with same original name and supplier already exists
    const existingFile = await prisma.file.findFirst({
      where: {
        original_name: req.file.originalname,
        supplier_name: supplier_name
      }
    });

    let fileRecord;

    if (existingFile) {
      // Delete old physical file if it exists
      if (fs.existsSync(existingFile.path)) {
        fs.unlinkSync(existingFile.path);
      }

      // Delete existing data from supplier table
      await deleteExistingSupplierData(schemaName, existingFile.id);

      // Update existing file record
      fileRecord = await prisma.file.update({
        where: { id: existingFile.id },
        data: {
          file_name: req.file.filename,
          mime_type: req.file.mimetype,
          size: req.file.size,
          path: req.file.path,
          uploaded_at: new Date()
        }
      });

      console.log(`File updated and existing data cleared: ${req.file.path}`);
    } else {
      // Create new file record
      fileRecord = await prisma.file.create({
        data: {
          file_name: req.file.filename,
          original_name: req.file.originalname,
          supplier_name: supplier_name,
          mime_type: req.file.mimetype,
          size: req.file.size,
          path: req.file.path,
        }
      });

      console.log(`New file uploaded and saved: ${req.file.path}`);
    }

    res.status(200).json({
      message: existingFile ? 'File updated successfully!' : 'File uploaded successfully!',
      file: fileRecord,
      supplier_schema: schemaName
    });
  } catch (error) {
    console.error('Error uploading file:', error);
    
    // Clean up uploaded file on error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    res.status(500).json({ message: 'Server error during file upload' });
  }
};

// Helper function to delete existing supplier data
async function deleteExistingSupplierData(schemaName, fileId) {
  try {
    switch (schemaName) {
      case 'engie':
        await prisma.engie.deleteMany({
          where: { fileId: fileId }
        });
        break;
      // Add cases for other suppliers
       case 'directenergy':
           await prisma.directenergy.deleteMany({
             where: { fileId: fileId }
           });
           break;
      default:
        console.warn(`No delete handler for schema: ${schemaName}`);
    }
    console.log(`Existing data deleted for schema: ${schemaName}, fileId: ${fileId}`);
  } catch (error) {
    console.error(`Error deleting existing data for ${schemaName}:`, error);
    throw error;
  }
}

function parseAnnualVolumeRange(rangeStr) {
  const parts = rangeStr.split('-');
  if (parts.length === 2) {
    // Remove commas and trim spaces
    const lowStr = parts[0].replace(/,/g, '').trim();
    const highStr = parts[1].replace(/,/g, '').trim();

    const low = parseInt(lowStr, 10);
    const high = parseInt(highStr, 10);

    if (!isNaN(low) && !isNaN(high)) {
      return { low, high };
    }
  }
  return { low: null, high: null };
}

// Generic parse function that routes to specific supplier parser
exports.parseFile = async (req, res) => {
  const fileId = parseInt(req.params.fileId);

  try {
    const fileRecord = await prisma.file.findUnique({
      where: { id: fileId }
    });

    if (!fileRecord) {
      return res.status(404).json({ message: 'File not found!' });
    }

    const schemaName = getSchemaName(fileRecord.supplier_name);
    if (!schemaName) {
      return res.status(400).json({ 
        message: `Supplier '${fileRecord.supplier_name}' is not supported for parsing.` 
      });
    }

    // Route to specific parser based on supplier
    switch (schemaName) {
      case 'engie':
        await parseEngieFile(fileRecord);
        break;
      case 'directenergy':
        await parseDirectEnergyFile(fileRecord);
        break;
      // Add cases for other suppliers
      // case 'aepEnergy':
      //   await parseAepEnergyFile(fileRecord);
      //   break;
      default:
        return res.status(400).json({ 
          message: `No parser available for supplier: ${fileRecord.supplier_name}` 
        });
    }

    res.status(200).json({ 
      message: `Data extracted and saved for ${fileRecord.supplier_name} successfully.`,
      supplier: fileRecord.supplier_name,
      schema: schemaName
    });
  } catch (error) {
    console.error('Error parsing file:', error);
    res.status(500).json({ message: 'Server error during file parsing.' });
  }
};

// Specific parser for Engie files
async function parseEngieFile(fileRecord) {
  const workbook = XLSX.readFile(fileRecord.path);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];

  const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "" });
  
  // Extract dynamic headers
  const headers = rawData[2];  // Assume headers are in the third row

  // Identify columns dynamically
  const startMonthIndex = headers.indexOf("Start Month");
  const utilityIndex = headers.indexOf("Utility");
  const billCopyIndex = headers.indexOf("Bill Copy Description");
  const termIndex = headers.indexOf("Term");
  const stateIndex = headers.indexOf("State");
  const notesIndex = headers.indexOf("Notes");
  
  // Dynamically find kWh range columns
  const rangeColumns = headers.slice(6, 11);  // Assume range columns start at 6th index
  console.log(`Range columns identified: ${rangeColumns}`);
  
  const dataRows = rawData.slice(3);  // Start after the header rows
  console.log(`Data rows count: ${dataRows.length}`);

  for (const row of dataRows) {
    const startMonth = row[startMonthIndex];
    const utility = row[utilityIndex];
    const billCopy = row[billCopyIndex];
    const term = parseInt(row[termIndex]);
    const state = row[stateIndex];
    const notes = row[notesIndex];

    if (!utility || !startMonth || !billCopy || isNaN(term) || !state || !notes) {
      console.log('Skipping row due to missing data');
      continue;
    }

    for (let i = 0; i < rangeColumns.length; i++) {
      const price = parseFloat(row[i + 6]);  // Ensure this index matches your structure
      const annualVolumeRange = rangeColumns[i];

      if (!isNaN(price)) {
        const { low, high } = parseAnnualVolumeRange(annualVolumeRange);
        
        await prisma.engie.create({
          data: {
            utility,
            startMonth,
            billCopy,
            term,
            price,
            annualVolume: annualVolumeRange,
            annualVolume_low: low,
            annualVolume_high: high,
            supplier_name: fileRecord.supplier_name,
            File: {
              connect: { id: fileRecord.id }
            },
            state,
            notes
          }
        });
      }
    }
  }

  console.log('Engie data saved successfully.');
}

// Replace the existing excelDateToReadable function with this updated version
function excelDateToReadable(excelDate) {
  if (typeof excelDate === 'string') {
    // If it's already a string, try to parse and convert it
    // Handle formats like "2025/6" or "2025/06"
    const match = excelDate.match(/^(\d{4})\/(\d{1,2})$/);
    if (match) {
      const year = parseInt(match[1]);
      const month = parseInt(match[2]) - 1; // JavaScript months are 0-indexed
      const date = new Date(year, month, 1);
      const monthName = date.toLocaleString('default', { month: 'long' });
      return `${monthName} ${year}`;
    }
    // If it's already in the desired format or unrecognized, return as-is
    return excelDate;
  }
  
  if (typeof excelDate === 'number') {
    // Excel date serial number - convert to JavaScript Date
    // Excel's epoch starts from January 1, 1900 (with some quirks)
    const excelEpoch = new Date(1900, 0, 1);
    const jsDate = new Date(excelEpoch.getTime() + (excelDate - 2) * 24 * 60 * 60 * 1000);
    
    // Format as "Month YYYY"
    const year = jsDate.getFullYear();
    const monthName = jsDate.toLocaleString('default', { month: 'long' });
    
    return `${monthName} ${year}`; // e.g., "June 2025"
  }
  
  return excelDate; // Return as-is if it's neither string nor number
}

// Alternative approach: Add a separate function specifically for converting "YYYY/M" to "Month YYYY"
function convertDateFormat(dateString) {
  if (typeof dateString !== 'string') {
    return dateString;
  }
  
  // Handle formats like "2025/6" or "2025/06"
  const match = dateString.match(/^(\d{4})\/(\d{1,2})$/);
  if (match) {
    const year = parseInt(match[1]);
    const month = parseInt(match[2]) - 1; // JavaScript months are 0-indexed
    const date = new Date(year, month, 1);
    const monthName = date.toLocaleString('default', { month: 'long' });
    return `${monthName} ${year}`;
  }
  
  return dateString; // Return as-is if format doesn't match
}

// Updated parseDirectEnergyFile function with the fix
async function parseDirectEnergyFile(fileRecord) {
  const workbook = XLSX.readFile(fileRecord.path);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];

  const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "" });
  console.log(`Raw data extracted: ${rawData.length} rows`);
  
  const unitRow = rawData[50]; // Row 51 contains "Annual Volume (MWh)"
  console.log(`Unit row (51):`, unitRow);

  const headers = rawData[51];  // Assume headers are in the third row
  console.log(`Headers identified:`, headers);
  
  const volumeUnitInfo = unitRow ? unitRow.find(cell => cell && cell.toString().includes('MWh')) : null;
  const isMWh = volumeUnitInfo && volumeUnitInfo.includes('MWh');
  console.log(`Volume unit detected: ${isMWh ? 'MWh' : 'Unknown'} from: "${volumeUnitInfo}"`);  

  // Identify columns dynamically
  const startMonthIndex = headers.indexOf("Contract Start Month");
  const utilityIndex = headers.indexOf("Utility");
  const billCopyIndex = headers.indexOf("Billing Method");
  const termIndex = headers.indexOf("Term");
  const stateIndex = headers.indexOf("State");
  const zoneIndex = headers.indexOf("Zone");
  const rateCodeIndex = headers.indexOf("Rate Code(s)");
  const productTypeIndex = headers.indexOf("Product Special Options");
  
  // Dynamically find kWh range columns
  const rangeColumns = headers.slice(8, 11);  // Assume range columns start at 6th index
  console.log(`Range columns identified: ${rangeColumns}`);
  
  const dataRows = rawData.slice(52);  // Start after the header rows
  console.log(`Data rows count: ${dataRows.length}`);

  for (const row of dataRows) {
    const startMonthRaw = row[startMonthIndex];
    
    // Convert the date format using the updated function
    let startMonth = excelDateToReadable(startMonthRaw);
    
    // Additional conversion if needed (in case the above function doesn't handle all cases)
    if (typeof startMonth === 'string' && startMonth.match(/^\d{4}\/\d{1,2}$/)) {
      startMonth = convertDateFormat(startMonth);
    }
    
    const utility = row[utilityIndex];
    const billingMethod = row[billCopyIndex];
    const term = parseInt(row[termIndex]);
    const state = row[stateIndex];
    const whichZone = row[zoneIndex];
    const rateClass = row[rateCodeIndex];
    const productType = row[productTypeIndex];

    console.log(`Raw start month: ${startMonthRaw}, Converted: ${startMonth}`);

    if (!utility || !state) {
      continue;
    }

    for (let i = 0; i < rangeColumns.length; i++) {
      const price = parseFloat(row[i + 8]);  // Ensure this index matches your structure
      const annualVolumeRangeMWh = rangeColumns[i];

      if (!isNaN(price) && annualVolumeRangeMWh) {
        const { low, high } = parseAnnualVolumeRange(annualVolumeRangeMWh);
        const lowKWh = low * 1000;
        const highKWh = high * 1000;
        const annualVolumeRangeKWh = `${lowKWh.toLocaleString()}-${highKWh.toLocaleString()}`;
        const pricePerKWh = price / 1000;

        await prisma.directEnergy.create({
          data: {
            utility,
            startMonth, // This will now be in "June 2025" format
            billingMethod,
            term,
            whichZone,
            rateClass,
            productType,
            price: pricePerKWh,
            annualVolume: annualVolumeRangeKWh,
            annualVolume_low: lowKWh,
            annualVolume_high: highKWh,
            supplier_name: fileRecord.supplier_name,
            File: {
              connect: { id: fileRecord.id }
            },
            state
          }
        });
      }
    }
  }

  console.log('DE data saved successfully.');
}





