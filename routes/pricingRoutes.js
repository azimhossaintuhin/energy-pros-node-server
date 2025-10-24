const express = require('express');
const router = express.Router();
const pricingController = require('../controllers/pricingController');

// Get utilities by state (with optional supplier filter)
router.get('/utilities/:state', pricingController.getUtilities);

// Get rate classes by utility (with optional supplier filter)
router.get('/rate-classes/:utility', pricingController.getRateClassesByUtility);

// NEW: Get default rate class by utility (with optional supplier filter)
router.get('/default-rate-class/:utility', pricingController.getDefaultRateClass);

// Get filtered energy data (with optional supplier filter and default rate class support)
router.get('/pricing/data', pricingController.getFilteredData);

// Get filter options (with optional supplier filter)
router.get('/pricing/filter-options', pricingController.getFilterOptions);



module.exports = router;