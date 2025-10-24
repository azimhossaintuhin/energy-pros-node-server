const express = require('express');
const multer = require('multer');
const router = express.Router();
const fileController = require('../controllers/fileController');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/');
  },
  filename: function (req, file, cb) {
    const timestamp = Date.now();
    const originalName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    cb(null, `${timestamp}-${originalName}`);
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: function (req, file, cb) {
    // Accept only Excel files
    if (file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
        file.mimetype === 'application/vnd.ms-excel') {
      cb(null, true);
    } else {
      cb(new Error('Only Excel files are allowed!'), false);
    }
  }
});

// File upload route - now requires supplier_name
router.post('/upload', upload.single('file'), fileController.uploadFile);

// New generic parse route
router.post('/parse/:fileId', fileController.parseFile);

// Keep old route for backward compatibility (deprecated)
//router.post('/parse-ohio/:fileId', fileController.parseOhioFile);

module.exports = router;
