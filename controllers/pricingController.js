// controllers/pricingController.js - Enhanced with Utility Name Mapping
const { PrismaClient } = require('@prisma/client');
const path = require('path');
const XLSX = require('xlsx');
const prisma = new PrismaClient();

// **NEW: UTILITY NAME MAPPING CONFIGURATION**
// This maps full utility display names to supplier-specific utility codes
const UTILITY_NAME_MAPPING = {
  // Ohio utilities with their full display names
  'AEP Columbus Southern': {
    displayName: 'AEP Columbus Southern',
    supplierCodes: {
      'engie': 'AEPCS',
      'directenergy': 'CS'
    },
    state: 'OH'
  },
  'AEP Ohio Power': {
    displayName: 'AEP Ohio Power', 
    supplierCodes: {
      'engie': 'AEPOP',
      'directenergy': 'OPCO'
    },
    state: 'OH'
  },
  'Cleveland Electric Illuminating': {
    displayName: 'Cleveland Electric Illuminating (The Illuminating Company)',
    supplierCodes: {
      'engie': 'ATSICE',
      'directenergy': 'CEI'
    },
    state: 'OH'
  },
  'Ohio Edison': {
    displayName: 'Ohio Edison',
    supplierCodes: {
      'engie': 'ATSIOE', 
      'directenergy': 'OE'
    },
    state: 'OH'
  },
  'Toledo Edison': {
    displayName: 'Toledo Edison',
    supplierCodes: {
      'engie': 'ATSITE',
      'directenergy': 'TE'
    },
    state: 'OH'
  },
  'Dayton Power and Light (AES)': {
    displayName: 'Dayton Power and Light (AES)',
    supplierCodes: {
      'engie': 'DAYTON',
      'directenergy': 'DPL'
    },
    state: 'OH'
  },
  'Duke Energy Ohio': {
    displayName: 'Duke Energy Ohio',
    supplierCodes: {
      'engie': 'DEOK',
      'directenergy': 'CGE'
    },
    state: 'OH'
  }
  // Add more states and utilities here as needed
  // 'Texas Utility Example': {
  //   displayName: 'Texas Utility Example',
  //   supplierCodes: {
  //     'engie': 'TX_CODE',
  //     'directenergy': 'TX_DE_CODE',
  //     'newSupplier': 'TX_NEW_CODE'
  //   },
  //   state: 'TX'
  // }
};

// **NEW: REVERSE MAPPING - Maps supplier codes back to display names**
const SUPPLIER_CODE_TO_DISPLAY_NAME = {};
Object.keys(UTILITY_NAME_MAPPING).forEach(displayName => {
  const utility = UTILITY_NAME_MAPPING[displayName];
  Object.keys(utility.supplierCodes).forEach(supplierKey => {
    const code = utility.supplierCodes[supplierKey];
    if (!SUPPLIER_CODE_TO_DISPLAY_NAME[supplierKey]) {
      SUPPLIER_CODE_TO_DISPLAY_NAME[supplierKey] = {};
    }
    SUPPLIER_CODE_TO_DISPLAY_NAME[supplierKey][code] = displayName;
  });
});

// **NEW: Utility mapping helper functions**
function getUtilityDisplayNames(state) {
  return Object.keys(UTILITY_NAME_MAPPING).filter(name => 
    UTILITY_NAME_MAPPING[name].state === state
  );
}

function getSupplierCodeForUtility(displayName, supplierKey) {
  const utility = UTILITY_NAME_MAPPING[displayName];
  if (!utility) return displayName; // fallback to original name
  return utility.supplierCodes[supplierKey] || displayName;
}

function getDisplayNameForSupplierCode(supplierCode, supplierKey) {
  if (SUPPLIER_CODE_TO_DISPLAY_NAME[supplierKey] && 
      SUPPLIER_CODE_TO_DISPLAY_NAME[supplierKey][supplierCode]) {
    return SUPPLIER_CODE_TO_DISPLAY_NAME[supplierKey][supplierCode];
  }
  return supplierCode; // fallback to original code
}

function getAvailableStatesFromMapping() {
  const states = new Set();
  Object.values(UTILITY_NAME_MAPPING).forEach(utility => {
    states.add(utility.state);
  });
  return Array.from(states);
}

// Supplier configuration with enhanced multiple default rate classes support
const SUPPLIER_CONFIGS = {
  'engie': {
    name: 'engie',
    displayName: 'ENGIE',
    schema: 'engie',
    rateClassField: 'billCopy',
    priceField: 'price',
    tableName: 'engie',
    defaultRateClasses: {
      'AEPCS': ['CCCSGS2U,840,842,844,845,876,877'],
      'AEPOP': ['CCOPGS2U,840'],
      'ATSICE': ['CE_GS', 'CE-GSF', 'CE-GSD'], // Multiple values
      'ATSIOE': ['OE_GS', 'OE-GSF', 'OE-GSD'], // **UPDATED: Multiple values for Ohio Edison**
      'ATSITE': ['TE_GS', 'TE-GSF', 'TE-GSD'], // Multiple values  
      'DAYTON': ['ED SECONDARY SNGL PH'],
      'DEOK': ['DM0', 'DM01'] // Multiple values
    }
  },
  'directenergy': {
    name: 'directenergy',
    displayName: 'Direct Energy',
    schema: 'directEnergy',
    rateClassField: 'rateClass',
    priceField: 'price',
    tableName: 'directEnergy',
    defaultRateClasses: {
      'CEI': ['GPD, GPF, GSD, GSF, POLSD, POLSF, STLD, STLF'],
      'CGE': ['DS, DS01, DS02, DS03, DS04, DS07, DS08, DS10'], 
      'CS': ['84100, 203, 207, 208, 209, 217, 218, 219, 220, 221, 222, 228, 230, 231, 840, 841, 842, 843, 844, 845, 846, 847, 876, 911, 925, 932, G2, SL00'],
      'DPL': ['065, 117, 127, 137, 157, 65, 717, 727, 737, 757, 765, 836, 838, 841, 843, 846, 848, 851, 853, 856, 858, SS'],
      'OE': ['GPD', 'GPF', 'GSD', 'GSF', 'POLSD', 'POLSF', 'STLD', 'STLF'], // **NEW: Multiple values for Ohio Edison**
      'OPCO': ['094, 097, 098, 107, 109, 114, 116, 208, 209, 210, 211, 214, 215, 217, 218, 219, 233, 236, 239, 635, 830, 839, 840, 841, 842, 843, 845, 876, 882, 885, 886, 914, 916, 917, 920, 921, 924, 925, 98, G1, G2'],
      'TE': ['GPD, GPF, GSD, GSF, POLSD, POLSF, STLD, STLF']
    }
  }
};

// **UPDATED: Enhanced function to get default rate classes (returns array)**
function getDefaultRateClasses(supplierName, utilityCode) {
  const config = getSupplierConfig(supplierName);
  if (!config) return [];
  
  const normalizedUtility = utilityCode.toUpperCase().trim();
  const defaultClasses = config.defaultRateClasses[normalizedUtility];
  
  // Always return an array
  if (Array.isArray(defaultClasses)) {
    return defaultClasses;
  } else if (defaultClasses) {
    return [defaultClasses]; // Convert single value to array
  }
  
  return [];
}

// **UPDATED: Enhanced function to find matching rate classes (supports multiple defaults)**
async function findMatchingRateClasses(supplierConfig, utilityDisplayName, defaultRateClasses) {
  try {
    // Convert display name to supplier code
    const utilityCode = getSupplierCodeForUtility(utilityDisplayName, supplierConfig.name);
    
    const rateClasses = await getRateClassesFromSchema(supplierConfig, utilityCode);
    
    if (!defaultRateClasses || defaultRateClasses.length === 0 || rateClasses.length === 0) {
      return rateClasses.slice(0, 5); // Return first 5 if no defaults
    }
    
    // Find all matching rate classes from the database
    const matchingClasses = [];
    
    defaultRateClasses.forEach(defaultClass => {
      // Check for exact matches first
      const exactMatch = rateClasses.find(rc => 
        rc.trim().toLowerCase() === defaultClass.trim().toLowerCase()
      );
      if (exactMatch && !matchingClasses.includes(exactMatch)) {
        matchingClasses.push(exactMatch);
      }
    });
    
    // If we have exact matches, return them
    if (matchingClasses.length > 0) {
      return matchingClasses;
    }
    
    // **ENHANCED: Flexible matching for different suppliers**
    const utilityUpper = utilityCode.toUpperCase();
    
    switch (supplierConfig.name) {
      case 'engie':
        defaultRateClasses.forEach(defaultClass => {
          // Check if any database rate class contains parts of the default class
          const flexibleMatch = rateClasses.find(rc => {
            const rcLower = rc.toLowerCase();
            const defaultLower = defaultClass.toLowerCase();
            
            // For AEPCS with complex rate class strings
            if (utilityUpper === 'AEPCS' && defaultLower.includes('CCCSGS2U,840,842, 844, 845, 876, 877')) {
              return rcLower.includes('CCCSGS2U,840,842, 844, 845, 876, 877');
            }
            
            // For Dayton/AES utilities  
            if (utilityUpper === 'DAYTON' && defaultLower.includes('ed secondary')) {
              return rcLower.includes('ed secondary') || rc === 'ED SECONDARY SNGL PH';
            }
            
            // For other utilities, try partial matching
            return rcLower.includes(defaultLower) || defaultLower.includes(rcLower);
          });
          
          if (flexibleMatch && !matchingClasses.includes(flexibleMatch)) {
            matchingClasses.push(flexibleMatch);
          }
        });
        break;

      case 'directenergy':
        defaultRateClasses.forEach(defaultClass => {
          const match = rateClasses.find(rc => 
            rc.toUpperCase() === defaultClass.toUpperCase()
          );
          if (match && !matchingClasses.includes(match)) {
            matchingClasses.push(match);
          }
        });
        break;
    }
    
    // Return matching classes or first few available classes as fallback
    return matchingClasses.length > 0 ? matchingClasses : rateClasses.slice(0, 5);
    
  } catch (error) {
    //console.error('Error finding matching rate classes:', error);
    return [];
  }
}

// **UPDATED: Get default rate class endpoint (now supports multiple classes)**
exports.getDefaultRateClass = async (req, res) => {
  try {
    const { utility } = req.params;
    const { supplier } = req.query;
    
    if (!utility) {
      return res.status(400).json({ message: 'Utility parameter is required' });
    }

    let defaultRateClasses = [];

    if (supplier) {
      const config = getSupplierConfig(supplier);
      if (config) {
        // Convert display name to supplier code for internal lookup
        const utilityCode = getSupplierCodeForUtility(utility, config.name);
        const predefinedDefaults = getDefaultRateClasses(supplier, utilityCode);
        defaultRateClasses = await findMatchingRateClasses(config, utility, predefinedDefaults);
      }
    } else {
      // Get defaults from all suppliers and combine
      const allDefaults = [];
      
      for (const supplierKey of getAvailableSuppliers()) {
        const config = getSupplierConfig(supplierKey);
        const utilityCode = getSupplierCodeForUtility(utility, config.name);
        const predefinedDefaults = getDefaultRateClasses(supplierKey, utilityCode);
        const matches = await findMatchingRateClasses(config, utility, predefinedDefaults);
        
        allDefaults.push(...matches);
      }
      
      // Remove duplicates
      defaultRateClasses = [...new Set(allDefaults)];
    }

    res.status(200).json({ 
      utility: utility,
      defaultRateClasses: defaultRateClasses, // **CHANGED: Now returns array**
      defaultRateClass: defaultRateClasses[0] || null, // **KEEP: For backward compatibility**
      supplier: supplier || 'all',
      count: defaultRateClasses.length
    });
  } catch (error) {
    //console.error('Error fetching default rate classes:', error);
    res.status(500).json({ message: 'Server error fetching default rate classes' });
  }
};

// **UPDATED: Get rate classes by utility (enhanced for multiple defaults)**
exports.getRateClassesByUtility = async (req, res) => {
  try {
    const { utility } = req.params;
    const { supplier, includeDefault } = req.query;
    
    if (!utility) {
      return res.status(400).json({ message: 'Utility parameter is required' });
    }

    let rateClasses = [];
    let defaultRateClasses = [];

    if (supplier) {
      const config = getSupplierConfig(supplier);
      if (config) {
        // Convert display name to supplier code
        const utilityCode = getSupplierCodeForUtility(utility, config.name);
        rateClasses = await getRateClassesFromSchema(config, utilityCode);
        
        if (includeDefault === 'true') {
          const predefinedDefaults = getDefaultRateClasses(supplier, utilityCode);
          defaultRateClasses = await findMatchingRateClasses(config, utility, predefinedDefaults);
        }
      }
    } else {
      const allDefaultClasses = [];
      
      for (const supplierKey of getAvailableSuppliers()) {
        const config = getSupplierConfig(supplierKey);
        const utilityCode = getSupplierCodeForUtility(utility, config.name);
        const supplierRateClasses = await getRateClassesFromSchema(config, utilityCode);
        rateClasses = rateClasses.concat(supplierRateClasses);
        
        if (includeDefault === 'true') {
          const predefinedDefaults = getDefaultRateClasses(supplierKey, utilityCode);
          const matches = await findMatchingRateClasses(config, utility, predefinedDefaults);
          allDefaultClasses.push(...matches);
        }
      }
      
      rateClasses = [...new Set(rateClasses)];
      defaultRateClasses = [...new Set(allDefaultClasses)];
    }

    // **UPDATED: Sort with multiple defaults first**
    if (defaultRateClasses.length > 0) {
      const nonDefaults = rateClasses.filter(rc => !defaultRateClasses.includes(rc));
      rateClasses = [...defaultRateClasses, ...nonDefaults];
    }

    const response = { 
      rateClasses: rateClasses,
      defaultRateClasses: defaultRateClasses, // **NEW: Array of defaults**
      defaultRateClass: defaultRateClasses[0] || null // **KEEP: For backward compatibility**
    };

    res.status(200).json(response);
  } catch (error) {
    console.error('Error fetching rate classes:', error);
    res.status(500).json({ message: 'Server error fetching rate classes' });
  }
};

// **UPDATED: Main data fetching function with multiple default rate classes support**
exports.getFilteredData = async (req, res) => {
  const { 
    state, 
    utility, 
    annualVolumeRange, 
    startMonth, 
    rateClass,
    supplier,
    useDefault,
    page = 1, 
    limit = 10
  } = req.query;

  try {
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = [10, 15].includes(parseInt(limit)) ? parseInt(limit) : 10;
    
    const skip = (pageNum - 1) * limitNum;
    const take = limitNum;

    let allData = [];
    let totalCount = 0;

    //console.log('=== ENHANCED FILTER REQUEST START ===');
    //console.log(`Requested Utility: "${utility}"`);
    //console.log(`State: ${state}, Supplier: ${supplier || 'ALL'}`);
    //console.log(`Rate Class: ${rateClass || 'NONE'}, Use Default: ${useDefault}`);

    // **UPDATED: Handle multiple default rate classes**
    let effectiveRateClasses = rateClass ? [rateClass] : [];
    
    // Handle default rate class logic with multiple classes support
    if (!rateClass && useDefault === 'true' && utility) {
      if (supplier) {
        const config = getSupplierConfig(supplier);
        if (config) {
          const utilityCode = getSupplierCodeForUtility(utility, config.name);
          const predefinedDefaults = getDefaultRateClasses(supplier, utilityCode);
          const matchingDefaults = await findMatchingRateClasses(config, utility, predefinedDefaults);
          effectiveRateClasses = matchingDefaults;
        }
      } else {
        // When no specific supplier is requested, get defaults from all suppliers
        const allDefaults = [];
        
        for (const supplierKey of getAvailableSuppliers()) {
          const config = getSupplierConfig(supplierKey);
          const utilityCode = getSupplierCodeForUtility(utility, config.name);
          const predefinedDefaults = getDefaultRateClasses(supplierKey, utilityCode);
          const matchingDefaults = await findMatchingRateClasses(config, utility, predefinedDefaults);
          
          allDefaults.push(...matchingDefaults);
        }
        
        effectiveRateClasses = [...new Set(allDefaults)];
      }
    }

    console.log(`Effective Rate Classes: [${effectiveRateClasses.join(', ')}]`);

    if (supplier) {
      // **SINGLE SUPPLIER MODE**: Get data from specific supplier only
      const config = getSupplierConfig(supplier);
      if (config) {
        // Convert display name to supplier code for database lookup
        const utilityCode = utility ? getSupplierCodeForUtility(utility, config.name) : null;
        
        //console.log(`SINGLE SUPPLIER: ${config.displayName}`);
        //console.log(`Display Name: "${utility}" → Supplier Code: "${utilityCode}"`);
        //console.log(`Rate Classes for Query: [${effectiveRateClasses.join(', ')}]`);
        
        const result = await getDataFromSchemaWithMultipleRateClasses(config, {
          state, 
          utility: utilityCode, // Use supplier code for database lookup
          annualVolumeRange, 
          startMonth, 
          rateClasses: effectiveRateClasses // **UPDATED: Pass multiple rate classes**
        }, skip, take);
        
       // console.log(`${config.displayName} Query Result: ${result.count} plans found`);
        
        // Normalize the data (this will add utilityDisplayName)
        allData = result.data.map(plan => normalizeEnergyPlan(plan, config.name));
        totalCount = result.count;
      }
    } else {
      // **ALL SUPPLIERS MODE**: Get data from all suppliers, normalize, and combine
      //console.log('=== ALL SUPPLIERS MODE ===');
      
      const allResults = [];
      
      for (const supplierKey of getAvailableSuppliers()) {
        const config = getSupplierConfig(supplierKey);
        // Convert display name to supplier-specific code
        const utilityCode = utility ? getSupplierCodeForUtility(utility, config.name) : null;
        
        // **UPDATED: Get supplier-specific default rate classes**
        let supplierRateClasses = effectiveRateClasses;
        
        if (!rateClass && useDefault === 'true' && utility) {
          const predefinedDefaults = getDefaultRateClasses(supplierKey, utilityCode);
          const matchingDefaults = await findMatchingRateClasses(config, utility, predefinedDefaults);
          supplierRateClasses = matchingDefaults;
        }
        
        //console.log(`--- ${config.displayName.toUpperCase()} ---`);
        //console.log(`Display Name: "${utility}" → Code: "${utilityCode}"`);
       // console.log(`Rate Classes: [${supplierRateClasses.join(', ')}]`);
        
        try {
          const result = await getDataFromSchemaWithMultipleRateClasses(config, {
            state, 
            utility: utilityCode, // Use supplier code for database lookup
            annualVolumeRange, 
            startMonth, 
            rateClasses: supplierRateClasses // **UPDATED: Use supplier-specific rate classes**
          });
          
          //console.log(`${config.displayName} Database Query:`);
          //console.log(`  - Searched with code: "${utilityCode}"`);
          //console.log(`  - Rate classes: [${supplierRateClasses.join(', ')}]`);
          //console.log(`  - Plans found: ${result.count}`);
          //console.log(`  - Sample plan utilities: ${result.data.slice(0, 3).map(p => p.utility).join(', ')}`);
          
          // Normalize the data for this supplier
          const normalizedData = result.data.map(plan => normalizeEnergyPlan(plan, config.name));
          
          allResults.push({ data: normalizedData, count: result.count, supplier: config.displayName });
        } catch (error) {
         // console.error(`Error querying ${config.displayName}:`, error.message);
          allResults.push({ data: [], count: 0, supplier: config.displayName, error: error.message });
        }
      }

      // **ENHANCED: Detailed result logging**
      console.log('=== QUERY RESULTS SUMMARY ===');
      allResults.forEach(result => {
        if (result.error) {
         // console.log(`${result.supplier}: ERROR - ${result.error}`);
        } else {
         // console.log(`${result.supplier}: ${result.count} plans`);
        }
      });

      // Combine all normalized data
      const combinedData = allResults.flatMap(result => result.data);
      totalCount = allResults.reduce((sum, result) => sum + result.count, 0);
      
      //console.log(`COMBINED TOTAL: ${totalCount} plans from all suppliers`);

      // **ENHANCED: Random mixing of supplier results for better display**
      if (combinedData.length > 0) {
        // Group by supplier for better mixing
        const supplierGroups = {};
        combinedData.forEach(plan => {
          const supplierName = plan._supplierConfig?.displayName || plan.supplier_name;
          if (!supplierGroups[supplierName]) {
            supplierGroups[supplierName] = [];
          }
          supplierGroups[supplierName].push(plan);
        });

        // Sort each supplier group by price
        Object.keys(supplierGroups).forEach(supplier => {
          supplierGroups[supplier].sort((a, b) => Number(a.price) - Number(b.price));
        });

        // **ENHANCED: Interleave results from different suppliers for random display**
        const mixedResults = [];
        const supplierKeys = Object.keys(supplierGroups);
        const maxLength = Math.max(...supplierKeys.map(key => supplierGroups[key].length));
        
        for (let i = 0; i < maxLength; i++) {
          // Shuffle supplier order for each position to create randomness
          const shuffledSuppliers = [...supplierKeys].sort(() => Math.random() - 0.5);
          
          shuffledSuppliers.forEach(supplier => {
            if (supplierGroups[supplier][i]) {
              mixedResults.push(supplierGroups[supplier][i]);
            }
          });
        }

        // Apply pagination to mixed results
        allData = mixedResults.slice(skip, skip + take);
      } else {
        allData = [];
      }
      
      //console.log(`PAGINATION: Showing ${allData.length} plans (page ${pageNum}, limit ${limitNum})`);
     /* console.log(`Plan distribution: ${allData.map(p => p._supplierConfig?.displayName || p.supplier_name).reduce((acc, supplier) => {
        acc[supplier] = (acc[supplier] || 0) + 1;
        return acc;
      }, {})}`);*/
    }

    const totalPages = Math.ceil(totalCount / limitNum);
    const hasNextPage = pageNum < totalPages;
    const hasPrevPage = pageNum > 1;

    // **ENHANCED RESPONSE**: Include multiple rate classes information
    const response = {
      data: allData || [],
      appliedRateClasses: effectiveRateClasses, // **NEW: Array of applied rate classes**
      appliedRateClass: effectiveRateClasses[0] || null, // **KEEP: For backward compatibility**
      appliedUtilityDisplayName: utility, // The display name that was requested
      utilityMapping: utility ? {
        displayName: utility,
        supplierCodes: UTILITY_NAME_MAPPING[utility]?.supplierCodes || {},
        actualCodesUsed: getAvailableSuppliers().reduce((acc, supplierKey) => {
          const config = getSupplierConfig(supplierKey);
          const code = getSupplierCodeForUtility(utility, config.name);
          acc[supplierKey] = code;
          return acc;
        }, {}),
        mappingExists: !!UTILITY_NAME_MAPPING[utility]
      } : null,
      debug: process.env.NODE_ENV === 'development' ? {
        requestedUtility: utility,
        supplierCodeMappings: getAvailableSuppliers().reduce((acc, supplierKey) => {
          const config = getSupplierConfig(supplierKey);
          acc[config.displayName] = getSupplierCodeForUtility(utility, config.name);
          return acc;
        }, {}),
        effectiveRateClasses: effectiveRateClasses,
        totalCombinedPlans: totalCount,
        paginatedPlans: allData.length
      } : undefined,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalCount,
        totalPages: totalPages || 1,
        hasNextPage,
        hasPrevPage,
        from: totalCount > 0 ? skip + 1 : 0,
        to: totalCount > 0 ? Math.min(skip + limitNum, totalCount) : 0
      }
    };

   // console.log('=== ENHANCED FILTER REQUEST END ===\n');
    return res.status(200).json(response);
  } catch (error) {
   // console.error('Error fetching data:', error);
    return res.status(500).json({ 
      message: 'Server error fetching data',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// **NEW: Enhanced data fetching function that supports multiple rate classes**
async function getDataFromSchemaWithMultipleRateClasses(supplierConfig, filters, skip = 0, take = null) {
  const { state, utility, annualVolumeRange, startMonth, rateClasses = [] } = filters;
  
  const where = {};
  
  if (state) {
    where.state = {
      equals: state,
      mode: 'insensitive',
    };
  }

  if (utility) {
    where.utility = {
      equals: utility,
      mode: 'insensitive',
    };
  }

  if (startMonth) {
    where.startMonth = {
      contains: startMonth,
      mode: 'insensitive',
    };
  }

  if (annualVolumeRange) {
    const [inputMinStr, inputMaxStr] = annualVolumeRange.replace(/â€"/g, '-').split('-');
    const inputMin = parseInt(inputMinStr.replace(/,/g, '').trim());
    const inputMax = parseInt(inputMaxStr.replace(/,/g, '').trim());

    where.AND = [
      { annualVolume_high: { gte: inputMin } },
      { annualVolume_low: { lte: inputMax } }
    ];
  }

  // **NEW: Handle multiple rate classes with OR condition**
  if (rateClasses && rateClasses.length > 0) {
    const rateClassField = supplierConfig.rateClassField;
    
    if (rateClasses.length === 1) {
      // Single rate class - simple condition
      where[rateClassField] = {
        equals: rateClasses[0],
        mode: 'insensitive',
      };
    } else {
      // Multiple rate classes - OR condition
      where.OR = rateClasses.map(rateClass => ({
        [rateClassField]: {
          equals: rateClass,
          mode: 'insensitive',
        }
      }));
    }
  }

  try {
    switch (supplierConfig.name) {
      case 'engie':
        const engieQueryOptions = {
          where: Object.keys(where).length > 0 ? where : undefined,
          select: {
            id: true,
            state: true,
            utility: true,
            startMonth: true,
            billCopy: true,
            notes: true,
            term: true,
            price: true,
            annualVolume: true,
            annualVolume_low: true,
            annualVolume_high: true,
            fileId: true,
            supplier_name: true
          },
          orderBy: [
            { price: 'asc' },
            { term: 'asc' }
          ]
        };

        if (take !== null) {
          engieQueryOptions.skip = skip;
          engieQueryOptions.take = take;
        }

        const [engieData, engieCount] = await Promise.all([
          prisma.engie.findMany(engieQueryOptions),
          prisma.engie.count({ 
            where: Object.keys(where).length > 0 ? where : undefined 
          })
        ]);

        return { data: engieData, count: engieCount };

      case 'directenergy':
        const deQueryOptions = {
          where: Object.keys(where).length > 0 ? where : undefined,
          select: {
            id: true,
            state: true,
            utility: true,
            startMonth: true,
            rateClass: true,
            billingMethod: true,
            term: true,
            price: true,
            annualVolume: true,
            annualVolume_low: true,
            annualVolume_high: true,
            fileId: true,
            supplier_name: true,
            productType: true,
            whichZone: true
          },
          orderBy: [
            { price: 'asc' },
            { term: 'asc' }
          ]
        };

        if (take !== null) {
          deQueryOptions.skip = skip;
          deQueryOptions.take = take;
        }

        const [deData, deCount] = await Promise.all([
          prisma.directEnergy.findMany(deQueryOptions),
          prisma.directEnergy.count({ 
            where: Object.keys(where).length > 0 ? where : undefined 
          })
        ]);

        return { data: deData, count: deCount };

      default:
       // console.warn(`No data fetcher for supplier: ${supplierConfig.name}`);
        return { data: [], count: 0 };
    }
  } catch (error) {
    //console.error(`Error fetching data from ${supplierConfig.name}:`, error);
    return { data: [], count: 0 };
  }
}

// Field mapping configuration for normalization
const FIELD_MAPPINGS = {
  'engie': {
    rateClass: 'billCopy',
    billingMethod: 'billCopy',
    additionalInfo: 'notes',
    zone: 'state',
    productType: null,
    hasNotes: true,
    hasZone: false,
    hasProductType: false
  },
  'directenergy': {
    rateClass: 'rateClass',
    billingMethod: 'billingMethod',
    additionalInfo: 'whichZone',
    whichZone: 'whichZone',
    productType: 'productType',
    hasNotes: false,
    hasZone: true,
    hasProductType: true
  }
};

// Legacy mapping for backward compatibility
const SUPPLIER_SCHEMAS = Object.keys(SUPPLIER_CONFIGS).reduce((acc, key) => {
  const config = SUPPLIER_CONFIGS[key];
  acc[key] = config.schema;
  acc[config.displayName.toLowerCase()] = config.schema;
  if (key === 'directenergy') {
    acc['direct energy'] = config.schema;
    acc['DE'] = config.schema;
  }
  return acc;
}, {});

// Utility functions
function getSupplierConfig(supplierName) {
  const normalized = supplierName.toLowerCase().trim();
  
  if (normalized === 'direct energy' || normalized === 'de') {
    return SUPPLIER_CONFIGS['directenergy'];
  }
  
  return SUPPLIER_CONFIGS[normalized] || null;
}

function getAllSupplierConfigs() {
  return Object.values(SUPPLIER_CONFIGS);
}

function getAvailableSuppliers() {
  return Object.keys(SUPPLIER_CONFIGS);
}

function getSchemaName(supplierName) {
  const config = getSupplierConfig(supplierName);
  return config ? config.schema : null;
}

function getDefaultRateClass(supplierName, utilityCode) {
  const config = getSupplierConfig(supplierName);
  if (!config) return null;
  
  const normalizedUtility = utilityCode.toUpperCase().trim();
  return config.defaultRateClasses[normalizedUtility] || null;
}

// **UPDATED: Data normalization function with utility display name mapping**
function normalizeEnergyPlan(plan, supplierName) {
  const supplierConfig = getSupplierConfig(supplierName);
  const fieldMapping = FIELD_MAPPINGS[supplierConfig?.name];
  
  if (!fieldMapping || !plan) return plan;

  // **NEW: Convert supplier-specific utility code to display name**
  const displayUtilityName = getDisplayNameForSupplierCode(plan.utility, supplierConfig.name);

  // Create normalized plan with common interface
  const normalizedPlan = {
    // Common fields (same across all suppliers)
    id: plan.id,
    state: plan.state,
    utility: plan.utility, // Keep original supplier code for backend operations
    utilityDisplayName: displayUtilityName, // **NEW: Add display name**
    supplier_name: plan.supplier_name,
    startMonth: plan.startMonth,
    term: plan.term,
    price: plan.price,
    annualVolume: plan.annualVolume,
    annualVolume_low: plan.annualVolume_low,
    annualVolume_high: plan.annualVolume_high,
    fileId: plan.fileId,

    // Normalized fields using common interface
    rateClass: plan[fieldMapping.rateClass] || '',
    billingMethod: plan[fieldMapping.billingMethod] || '',
    additionalInfo: fieldMapping.additionalInfo ? (plan[fieldMapping.additionalInfo] || '') : '',
    zone: fieldMapping.zone !== 'state' ? (plan[fieldMapping.zone] || plan.state || '') : (plan.state || ''),
    productType: fieldMapping.productType ? (plan[fieldMapping.productType] || '') : '',

    // Keep original fields for backward compatibility
    ...plan,

    // Add supplier-specific metadata
    _supplierConfig: {
      name: supplierConfig.name,
      displayName: supplierConfig.displayName,
      hasNotes: fieldMapping.hasNotes,
      hasZone: fieldMapping.hasZone,
      hasProductType: fieldMapping.hasProductType
    }
  };

  return normalizedPlan;
}

// **NEW: Get available utilities for a state (returns display names)**
exports.getUtilitiesForState = async (req, res) => {
  try {
    const { state } = req.params;
    const { supplier } = req.query;
    
    if (!state) {
      return res.status(400).json({ message: 'State parameter is required' });
    }

    const stateUpper = state.toUpperCase();
    
    // Get display names from mapping
    const mappedUtilities = getUtilityDisplayNames(stateUpper);
    
    // If we have mapped utilities, return those
    if (mappedUtilities.length > 0) {
      return res.status(200).json({ 
        utilities: mappedUtilities,
        source: 'mapping',
        state: stateUpper
      });
    }
    
    // Fallback to database lookup for backward compatibility
    let utilities = [];
    
    if (supplier) {
      const config = getSupplierConfig(supplier);
      if (config) {
        utilities = await getUtilitiesFromSchema(config, stateUpper);
      }
    } else {
      for (const supplierKey of getAvailableSuppliers()) {
        const config = getSupplierConfig(supplierKey);
        const supplierUtilities = await getUtilitiesFromSchema(config, stateUpper);
        utilities = utilities.concat(supplierUtilities);
      }
      
      utilities = [...new Set(utilities)];
    }

    res.status(200).json({ 
      utilities: utilities,
      source: 'database',
      state: stateUpper
    });
  } catch (error) {
    //console.error('Error fetching utilities for state:', error);
    res.status(500).json({ message: 'Server error fetching utilities' });
  }
};

// **UPDATED: Get utilities by state with utility name mapping**
exports.getUtilities = async (req, res) => {
  try {
    const { state } = req.params;
    const { supplier } = req.query;
    
    if (!state) {
      return res.status(400).json({ message: 'State parameter is required' });
    }

    const stateUpper = state.toUpperCase();
    
    // **NEW: First check if we have mapped utilities for this state**
    const mappedUtilities = getUtilityDisplayNames(stateUpper);
    
    if (mappedUtilities.length > 0) {
      return res.status(200).json({ 
        utilities: mappedUtilities,
        source: 'mapping'
      });
    }

    // **Fallback to original database lookup**
    let utilities = [];

    if (supplier) {
      const config = getSupplierConfig(supplier);
      if (config) {
        utilities = await getUtilitiesFromSchema(config, stateUpper);
        // Convert supplier codes to display names
        utilities = utilities.map(code => 
          getDisplayNameForSupplierCode(code, config.name)
        );
      }
    } else {
      for (const supplierKey of getAvailableSuppliers()) {
        const config = getSupplierConfig(supplierKey);
        const supplierUtilities = await getUtilitiesFromSchema(config, stateUpper);
        const displayNames = supplierUtilities.map(code => 
          getDisplayNameForSupplierCode(code, config.name)
        );
        utilities = utilities.concat(displayNames);
      }
      
      utilities = [...new Set(utilities)];
    }

    res.status(200).json({ 
      utilities: utilities,
      source: 'database'
    });
  } catch (error) {
    //console.error('Error fetching utilities:', error);
    res.status(500).json({ message: 'Server error fetching utilities' });
  }
};

// Helper function to find matching rate class in database (generalized)
async function findMatchingRateClass(supplierConfig, utilityDisplayName, defaultRateClass) {
  try {
    // Convert display name to supplier code
    const utilityCode = getSupplierCodeForUtility(utilityDisplayName, supplierConfig.name);
    
    const rateClasses = await getRateClassesFromSchema(supplierConfig, utilityCode);
    
    if (!defaultRateClass || rateClasses.length === 0) {
      return rateClasses[0] || null;
    }
    
    // Check for exact match first
    let exactMatch = null;
    if (Array.isArray(defaultRateClass)) {
      exactMatch = rateClasses.find(rc =>
        defaultRateClass.some(defClass =>
          typeof defClass === 'string' &&
          rc.trim().toLowerCase() === defClass.trim().toLowerCase()
        )
      );
    } else if (typeof defaultRateClass === 'string') {
      exactMatch = rateClasses.find(rc =>
        rc.trim().toLowerCase() === defaultRateClass.trim().toLowerCase()
      );
    }
    if (exactMatch) return exactMatch;
    
    // Supplier-specific flexible matching
    const utilityUpper = utilityCode.toUpperCase();
    
    switch (supplierConfig.name) {
      case 'engie':
        if (utilityUpper === 'AEPCS' && defaultRateClass.includes('CCCSGS2U,840,842, 844, 845, 876, 877')) {
          const match = rateClasses.find(rc => rc.includes('CCCSGS2U,840,842, 844, 845, 876, 877'));
          if (match) return match;
        }
        
        if (utilityUpper === 'DAYTON') {
          const match = rateClasses.find(rc => {
            const rcLower = rc.toLowerCase();
            return (
              rcLower.includes('ed secondary') ||
              rc === 'ED SECONDARY SNGL PH'
            );
          });
          if (match) return match;
        }
        break;

      case 'directenergy':
        if (['CEI', 'OE', 'TE'].includes(utilityUpper) && defaultRateClass === 'GSD') {
          const match = rateClasses.find(rc => rc.toUpperCase() === 'GSD');
          if (match) return match;
        }

        if (utilityUpper === 'CGE' && defaultRateClass === 'DS01') {
          const match = rateClasses.find(rc => rc.toUpperCase() === 'DS01');
          if (match) return match;
        }

        if (['CS', 'OPCO'].includes(utilityUpper) && defaultRateClass === '840') {
          const match = rateClasses.find(rc => rc === '840');
          if (match) return match;
        }

        if (utilityUpper === 'DPL' && defaultRateClass === '737') {
          const match = rateClasses.find(rc => rc === '737');
          if (match) return match;
        }
        break;
    }
    
    return rateClasses[0] || null;
    
  } catch (error) {
    //console.error('Error finding matching rate class:', error);
    return null;
  }
}

// **UPDATED: New endpoint to get default rate class for a utility (with display name support)**
// **UPDATED: Get default rate class endpoint (returns configured defaults directly)**
exports.getDefaultRateClass = async (req, res) => {
  try {
    const { utility } = req.params;
    const { supplier } = req.query;
    
    if (!utility) {
      return res.status(400).json({ message: 'Utility parameter is required' });
    }

    let defaultRateClasses = [];
    let supplierDefaults = {}; // NEW: Track defaults by supplier

    if (supplier) {
      const config = getSupplierConfig(supplier);
      if (config) {
        const utilityCode = getSupplierCodeForUtility(utility, config.name);
        const predefinedDefaults = getDefaultRateClasses(supplier, utilityCode);
        defaultRateClasses = predefinedDefaults;
        supplierDefaults[config.displayName] = predefinedDefaults;
      }
    } else {
      // Get defaults from all suppliers and combine
      for (const supplierKey of getAvailableSuppliers()) {
        const config = getSupplierConfig(supplierKey);
        const utilityCode = getSupplierCodeForUtility(utility, config.name);
        const predefinedDefaults = getDefaultRateClasses(supplierKey, utilityCode);
        
        if (predefinedDefaults.length > 0) {
          supplierDefaults[config.displayName] = predefinedDefaults;
          defaultRateClasses.push(...predefinedDefaults);
        }
      }
      
      // Remove duplicates
      defaultRateClasses = [...new Set(defaultRateClasses)];
    }

    //console.log('=== DEFAULT RATE CLASS DEBUG ===');
   // console.log('Utility:', utility);
    //console.log('Supplier Defaults:', supplierDefaults);
    //console.log('Combined Defaults:', defaultRateClasses);

    res.status(200).json({ 
      utility: utility,
      defaultRateClasses: defaultRateClasses,
      supplierDefaults: supplierDefaults, // NEW: Show defaults by supplier
      defaultRateClass: defaultRateClasses[0] || null, // For backward compatibility
      supplier: supplier || 'all',
      count: defaultRateClasses.length
    });
  } catch (error) {
    //console.error('Error fetching default rate classes:', error);
    res.status(500).json({ message: 'Server error fetching default rate classes' });
  }
};

// **UPDATED: Get rate classes by utility (with display name support)**
exports.getRateClassesByUtility = async (req, res) => {
  try {
    const { utility } = req.params;
    const { supplier, includeDefault } = req.query;
    
    if (!utility) {
      return res.status(400).json({ message: 'Utility parameter is required' });
    }

    let rateClasses = [];
    let defaultRateClass = null;

    if (supplier) {
      const config = getSupplierConfig(supplier);
      if (config) {
        // Convert display name to supplier code
        const utilityCode = getSupplierCodeForUtility(utility, config.name);
        rateClasses = await getRateClassesFromSchema(config, utilityCode);
        
        if (includeDefault === 'true') {
          const predefinedDefault = getDefaultRateClass(supplier, utilityCode);
          defaultRateClass = await findMatchingRateClass(config, utility, predefinedDefault);
        }
      }
    } else {
      for (const supplierKey of getAvailableSuppliers()) {
        const config = getSupplierConfig(supplierKey);
        const utilityCode = getSupplierCodeForUtility(utility, config.name);
        const supplierRateClasses = await getRateClassesFromSchema(config, utilityCode);
        rateClasses = rateClasses.concat(supplierRateClasses);
        
        if (includeDefault === 'true' && !defaultRateClass) {
          const predefinedDefault = getDefaultRateClass(supplierKey, utilityCode);
          defaultRateClass = await findMatchingRateClass(config, utility, predefinedDefault);
        }
      }
      
      rateClasses = [...new Set(rateClasses)];
    }

    if (defaultRateClass && rateClasses.includes(defaultRateClass)) {
      rateClasses = [
        defaultRateClass,
        ...rateClasses.filter(rc => rc !== defaultRateClass)
      ];
    }

    const response = { rateClasses: rateClasses };
    if (includeDefault === 'true') {
      response.defaultRateClass = defaultRateClass;
    }

    res.status(200).json(response);
  } catch (error) {
    //console.error('Error fetching rate classes:', error);
    res.status(500).json({ message: 'Server error fetching rate classes' });
  }
};

// **UPDATED: Main data fetching function with normalization and display name support**
exports.getFilteredData = async (req, res) => {
  const { 
    state, 
    utility, 
    annualVolumeRange, 
    startMonth, 
    rateClass,
    supplier,
    useDefault,
    page = 1, 
    limit = 10
  } = req.query;

  try {
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = [10, 15].includes(parseInt(limit)) ? parseInt(limit) : 10;
    
    const skip = (pageNum - 1) * limitNum;
    const take = limitNum;

    let allData = [];
    let totalCount = 0;

    // **UPDATED: Convert utility display name to supplier codes**
    let effectiveRateClass = rateClass;
    
    if (!effectiveRateClass && useDefault === 'true' && utility) {
      if (supplier) {
        const config = getSupplierConfig(supplier);
        if (config) {
          const utilityCode = getSupplierCodeForUtility(utility, config.name);
          const predefinedDefault = getDefaultRateClass(supplier, utilityCode);
          effectiveRateClass = await findMatchingRateClass(config, utility, predefinedDefault);
        }
      } else {
        for (const supplierKey of getAvailableSuppliers()) {
          const config = getSupplierConfig(supplierKey);
          const utilityCode = getSupplierCodeForUtility(utility, config.name);
          const predefinedDefault = getDefaultRateClass(supplierKey, utilityCode);
          const match = await findMatchingRateClass(config, utility, predefinedDefault);
          
          if (match) {
            effectiveRateClass = match;
            break;
          }
        }
      }
    }

    if (supplier) {
      // Get data from specific supplier and normalize
      const config = getSupplierConfig(supplier);
      if (config) {
        // Convert display name to supplier code for database lookup
        const utilityCode = utility ? getSupplierCodeForUtility(utility, config.name) : null;
        
        const result = await getDataFromSchema(config, {
          state, 
          utility: utilityCode, // Use supplier code for database lookup
          annualVolumeRange, 
          startMonth, 
          rateClass: effectiveRateClass
        }, skip, take);
        
        // Normalize the data (this will add utilityDisplayName)
        allData = result.data.map(plan => normalizeEnergyPlan(plan, config.name));
        totalCount = result.count;
      }
    } else {
      // Get data from all suppliers, normalize, and combine
      const allResults = await Promise.all(
        getAvailableSuppliers().map(async (supplierKey) => {
          const config = getSupplierConfig(supplierKey);
          // Convert display name to supplier-specific code
          const utilityCode = utility ? getSupplierCodeForUtility(utility, config.name) : null;
          
          const result = await getDataFromSchema(config, {
            state, 
            utility: utilityCode, // Use supplier code for database lookup
            annualVolumeRange, 
            startMonth, 
            rateClass: effectiveRateClass
          });
          
          // Normalize the data for this supplier
          const normalizedData = result.data.map(plan => normalizeEnergyPlan(plan, config.name));
          
          return { data: normalizedData, count: result.count };
        })
      );

      // Combine all normalized data
      const combinedData = allResults.flatMap(result => result.data);
      totalCount = allResults.reduce((sum, result) => sum + result.count, 0);

      // Sort combined data
      combinedData.sort((a, b) => {
        if (a.price !== b.price) return Number(a.price) - Number(b.price);
        return a.term - b.term;
      });

      // Apply pagination to combined data
      allData = combinedData.slice(skip, skip + take);
    }

    const totalPages = Math.ceil(totalCount / limitNum);
    const hasNextPage = pageNum < totalPages;
    const hasPrevPage = pageNum > 1;

    return res.status(200).json({
      data: allData || [],
      appliedRateClass: effectiveRateClass,
      appliedUtilityDisplayName: utility, // The display name that was requested
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalCount,
        totalPages: totalPages || 1,
        hasNextPage,
        hasPrevPage,
        from: totalCount > 0 ? skip + 1 : 0,
        to: totalCount > 0 ? Math.min(skip + limitNum, totalCount) : 0
      }
    });
  } catch (error) {
    //console.error('Error fetching data:', error);
    return res.status(500).json({ 
      message: 'Server error fetching data',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// **NEW: Get all available states from mapping**
exports.getAvailableStates = async (req, res) => {
  try {
    const states = getAvailableStatesFromMapping();
    res.status(200).json({ states });
  } catch (error) {
   // console.error('Error fetching available states:', error);
    res.status(500).json({ message: 'Server error fetching available states' });
  }
};

// **NEW: Get utility mapping information**
exports.getUtilityMapping = async (req, res) => {
  try {
    const { state } = req.query;
    
    if (state) {
      const stateUtilities = Object.keys(UTILITY_NAME_MAPPING).filter(name => 
        UTILITY_NAME_MAPPING[name].state === state.toUpperCase()
      ).reduce((acc, name) => {
        acc[name] = UTILITY_NAME_MAPPING[name];
        return acc;
      }, {});
      
      res.status(200).json({ utilities: stateUtilities });
    } else {
      res.status(200).json({ mapping: UTILITY_NAME_MAPPING });
    }
  } catch (error) {
   // console.error('Error fetching utility mapping:', error);
    res.status(500).json({ message: 'Server error fetching utility mapping' });
  }
};

// **KEEP ALL EXISTING HELPER FUNCTIONS AND OTHER ENDPOINTS**
// (getPlansByIds, getFilterOptions, etc. remain the same)

// Helper function to get rate classes from specific supplier
async function getRateClassesFromSchema(supplierConfig, utility) {
  try {
    switch (supplierConfig.name) {
      case 'engie':
        const engieRateClasses = await prisma.engie.findMany({
          where: {
            utility: {
              equals: utility,
              mode: 'insensitive',
            }
          },
          select: {
            billCopy: true
          },
          distinct: ['billCopy']
        });
        return engieRateClasses.map(item => item.billCopy).filter(rc => rc);

      case 'directenergy':
        const deRateClasses = await prisma.directEnergy.findMany({
          where: {
            utility: {
              equals: utility,
              mode: 'insensitive',
            }
          },
          select: {
            rateClass: true
          },
          distinct: ['rateClass']
        });
        return deRateClasses.map(item => item.rateClass).filter(rc => rc);

      default:
        //console.warn(`No rate class fetcher for supplier: ${supplierConfig.name}`);
        return [];
    }
  } catch (error) {
   // console.error(`Error fetching rate classes from ${supplierConfig.name}:`, error);
    return [];
  }
}

// Helper function to get utilities from specific supplier (keep existing logic)
async function getUtilitiesFromSchema(supplierConfig, state) {
  try {
    switch (supplierConfig.name) {
      case 'engie':
        const engieUtilities = await prisma.engie.findMany({
          where: { state: state },
          select: { utility: true },
          distinct: ['utility']
        });
        return engieUtilities.map(item => item.utility);

      case 'directenergy':
        const deUtilities = await prisma.directEnergy.findMany({
          where: { state: state },
          select: { utility: true },
          distinct: ['utility']
        });
        return deUtilities.map(item => item.utility);

      default:
       // console.warn(`No utility fetcher for supplier: ${supplierConfig.name}`);
        return [];
    }
  } catch (error) {
    //console.error(`Error fetching utilities from ${supplierConfig.name}:`, error);
    return [];
  }
}

// Helper function to get data from specific supplier (keep existing)
async function getDataFromSchema(supplierConfig, filters, skip = 0, take = null) {
  const { state, utility, annualVolumeRange, startMonth, rateClass } = filters;
  
  const where = {};
  
  if (state) {
    where.state = {
      equals: state,
      mode: 'insensitive',
    };
  }

  if (utility) {
    where.utility = {
      equals: utility,
      mode: 'insensitive',
    };
  }

  if (startMonth) {
    where.startMonth = {
      contains: startMonth,
      mode: 'insensitive',
    };
  }

  if (annualVolumeRange) {
    const [inputMinStr, inputMaxStr] = annualVolumeRange.replace(/â€"/g, '-').split('-');
    const inputMin = parseInt(inputMinStr.replace(/,/g, '').trim());
    const inputMax = parseInt(inputMaxStr.replace(/,/g, '').trim());

    where.AND = [
      { annualVolume_high: { gte: inputMin } },
      { annualVolume_low: { lte: inputMax } }
    ];
  }

  try {
    switch (supplierConfig.name) {
      case 'engie':
        if (rateClass) {
          where.billCopy = {
            equals: rateClass,
            mode: 'insensitive',
          };
        }

        const engieQueryOptions = {
          where: Object.keys(where).length > 0 ? where : undefined,
          select: {
            id: true,
            state: true,
            utility: true,
            startMonth: true,
            billCopy: true,
            notes: true,
            term: true,
            price: true,
            annualVolume: true,
            annualVolume_low: true,
            annualVolume_high: true,
            fileId: true,
            supplier_name: true
          },
          orderBy: [
            { price: 'asc' },
            { term: 'asc' }
          ]
        };

        if (take !== null) {
          engieQueryOptions.skip = skip;
          engieQueryOptions.take = take;
        }

        const [engieData, engieCount] = await Promise.all([
          prisma.engie.findMany(engieQueryOptions),
          prisma.engie.count({ 
            where: Object.keys(where).length > 0 ? where : undefined 
          })
        ]);

        return { data: engieData, count: engieCount };

      case 'directenergy':
        if (rateClass) {
          where.rateClass = {
            equals: rateClass,
            mode: 'insensitive',
          };
        }

        const deQueryOptions = {
          where: Object.keys(where).length > 0 ? where : undefined,
          select: {
            id: true,
            state: true,
            utility: true,
            startMonth: true,
            rateClass: true,
            billingMethod: true,
            term: true,
            price: true,
            annualVolume: true,
            annualVolume_low: true,
            annualVolume_high: true,
            fileId: true,
            supplier_name: true,
            productType: true,
            whichZone: true
          },
          orderBy: [
            { price: 'asc' },
            { term: 'asc' }
          ]
        };

        if (take !== null) {
          deQueryOptions.skip = skip;
          deQueryOptions.take = take;
        }

        const [deData, deCount] = await Promise.all([
          prisma.directEnergy.findMany(deQueryOptions),
          prisma.directEnergy.count({ 
            where: Object.keys(where).length > 0 ? where : undefined 
          })
        ]);

        return { data: deData, count: deCount };

      default:
        //console.warn(`No data fetcher for supplier: ${supplierConfig.name}`);
        return { data: [], count: 0 };
    }
  } catch (error) {
    //console.error(`Error fetching data from ${supplierConfig.name}:`, error);
    return { data: [], count: 0 };
  }
}

// **NEW: Get plans by IDs with normalization**
exports.getPlansByIds = async (req, res) => {
  try {
    const { planIds } = req.body;
    
    if (!planIds || !Array.isArray(planIds)) {
      return res.status(400).json({ message: 'planIds array is required' });
    }

    const plans = [];
    
    // Search in all supplier tables
    for (const supplierKey of getAvailableSuppliers()) {
      const config = getSupplierConfig(supplierKey);
      const supplierPlans = await getPlansByIdsFromSchema(config, planIds);
      
      // Normalize each plan
      const normalizedPlans = supplierPlans.map(plan => 
        normalizeEnergyPlan(plan, config.name)
      );
      
      plans.push(...normalizedPlans);
    }

    // Sort by price
    plans.sort((a, b) => Number(a.price) - Number(b.price));

    res.status(200).json({ data: plans });
  } catch (error) {
    //console.error('Error fetching plans by IDs:', error);
    res.status(500).json({ message: 'Server error fetching plans' });
  }
};

// Helper function to get plans by IDs from specific supplier
async function getPlansByIdsFromSchema(supplierConfig, planIds) {
  const numericIds = planIds.map(id => parseInt(id)).filter(id => !isNaN(id));
  
  if (numericIds.length === 0) return [];

  try {
    switch (supplierConfig.name) {
      case 'engie':
        return await prisma.engie.findMany({
          where: { id: { in: numericIds } },
          select: {
            id: true, state: true, utility: true, startMonth: true,
            billCopy: true, notes: true, term: true, price: true,
            annualVolume: true, annualVolume_low: true, annualVolume_high: true,
            fileId: true, supplier_name: true
          }
        });

      case 'directenergy':
        return await prisma.directEnergy.findMany({
          where: { id: { in: numericIds } },
          select: {
            id: true, state: true, utility: true, startMonth: true,
            rateClass: true, billingMethod: true, term: true, price: true,
            annualVolume: true, annualVolume_low: true, annualVolume_high: true,
            fileId: true, supplier_name: true, productType: true, whichZone: true
          }
        });

      default:
        return [];
    }
  } catch (error) {
    //console.error(`Error fetching plans by IDs from ${supplierConfig.name}:`, error);
    return [];
  }
}

// Get filter options from all suppliers or specific supplier
exports.getFilterOptions = async (req, res) => {
  try {
    const { supplier } = req.query;
    
    let allUtilities = [];
    let allStartMonths = [];
    let allRateClasses = [];

    if (supplier) {
      const config = getSupplierConfig(supplier);
      if (config) {
        const options = await getFilterOptionsFromSchema(config);
        allUtilities = options.utilities;
        allStartMonths = options.startMonths;
        allRateClasses = options.rateClasses;
      }
    } else {
      for (const supplierKey of getAvailableSuppliers()) {
        const config = getSupplierConfig(supplierKey);
        const options = await getFilterOptionsFromSchema(config);
        allUtilities = allUtilities.concat(options.utilities);
        allStartMonths = allStartMonths.concat(options.startMonths);
        allRateClasses = allRateClasses.concat(options.rateClasses);
      }

      allUtilities = [...new Set(allUtilities)];
      allStartMonths = [...new Set(allStartMonths)];
      allRateClasses = [...new Set(allRateClasses)];
    }

    res.status(200).json({
      utilities: allUtilities,
      startMonths: allStartMonths,
      rateClasses: allRateClasses,
      suppliers: getAllSupplierConfigs().map(config => ({
        name: config.name,
        displayName: config.displayName
      }))
    });
  } catch (error) {
    //console.error('Error fetching filter options:', error);
    res.status(500).json({ message: 'Server error fetching filter options' });
  }
};

// Helper function to get filter options from specific supplier
async function getFilterOptionsFromSchema(supplierConfig) {
  try {
    switch (supplierConfig.name) {
      case 'engie':
        const [engieUtilities, engieStartMonths, engieRateClasses] = await Promise.all([
          prisma.engie.findMany({
            select: { utility: true },
            distinct: ['utility']
          }),
          prisma.engie.findMany({
            select: { startMonth: true },
            distinct: ['startMonth']
          }),
          prisma.engie.findMany({
            select: { billCopy: true },
            distinct: ['billCopy']
          })
        ]);

        return {
          utilities: engieUtilities.map(item => item.utility),
          startMonths: engieStartMonths.map(item => item.startMonth),
          rateClasses: engieRateClasses.map(item => item.billCopy).filter(rc => rc)
        };

      case 'directenergy':
        const [deUtilities, deStartMonths, deRateClasses] = await Promise.all([
          prisma.directEnergy.findMany({
            select: { utility: true },
            distinct: ['utility']
          }),
          prisma.directEnergy.findMany({
            select: { startMonth: true },
            distinct: ['startMonth']
          }),
          prisma.directEnergy.findMany({
            select: { rateClass: true },
            distinct: ['rateClass']
          })
        ]);

        return {
          utilities: deUtilities.map(item => item.utility),
          startMonths: deStartMonths.map(item => item.startMonth),
          rateClasses: deRateClasses.map(item => item.rateClass).filter(rc => rc)
        };

      default:
        return { utilities: [], startMonths: [], rateClasses: [] };
    }
  } catch (error) {
   // console.error(`Error fetching filter options from ${supplierConfig.name}:`, error);
    return { utilities: [], startMonths: [], rateClasses: [] };
  }
}

// **NEW: Test endpoint to verify utility mapping**
exports.testUtilityMapping = async (req, res) => {
  try {
    const { utility } = req.query;
    
    if (!utility) {
      return res.status(400).json({ message: 'Utility parameter is required for testing' });
    }
    
    const mappingInfo = {
      displayName: utility,
      mappingExists: !!UTILITY_NAME_MAPPING[utility],
      supplierMappings: {}
    };
    
    // Test mapping for each supplier
    for (const supplierKey of getAvailableSuppliers()) {
      const config = getSupplierConfig(supplierKey);
      const supplierCode = getSupplierCodeForUtility(utility, config.name);
      const backToDisplay = getDisplayNameForSupplierCode(supplierCode, config.name);
      
      mappingInfo.supplierMappings[supplierKey] = {
        supplierName: config.displayName,
        displayNameToCode: supplierCode,
        codeBackToDisplay: backToDisplay,
        roundTripSuccess: utility === backToDisplay
      };
    }
    
    // Test database lookup for each supplier
    const databaseResults = {};
    for (const supplierKey of getAvailableSuppliers()) {
      const config = getSupplierConfig(supplierKey);
      const supplierCode = getSupplierCodeForUtility(utility, config.name);
      
      try {
        const plans = await getDataFromSchema(config, { utility: supplierCode }, 0, 1);
        databaseResults[supplierKey] = {
          supplierName: config.displayName,
          searchedWithCode: supplierCode,
          plansFound: plans.count,
          hasData: plans.count > 0
        };
      } catch (error) {
        databaseResults[supplierKey] = {
          supplierName: config.displayName,
          searchedWithCode: supplierCode,
          error: error.message
        };
      }
    }
    
    res.status(200).json({
      ...mappingInfo,
      databaseResults,
      summary: {
        totalSuppliers: getAvailableSuppliers().length,
        suppliersWithData: Object.values(databaseResults).filter(r => r.hasData).length,
        allMappingsValid: Object.values(mappingInfo.supplierMappings).every(m => m.roundTripSuccess)
      }
    });
    
  } catch (error) {
   // console.error('Error testing utility mapping:', error);
    res.status(500).json({ message: 'Server error testing utility mapping' });
  }
};

// New endpoint to get available suppliers
exports.getAvailableSuppliers = async (req, res) => {
  try {
    const suppliers = getAllSupplierConfigs().map(config => ({
      name: config.name,
      displayName: config.displayName
    }));

    res.status(200).json({ suppliers });
  } catch (error) {
   // console.error('Error fetching suppliers:', error);
    res.status(500).json({ message: 'Server error fetching suppliers' });
  }
};


