const {body, validationResult} = require('express-validator');

const validateRegister = [
  body('name').notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Please enter a valid email'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters').matches(/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,20}$/).withMessage('Password must contain at least one numeric digit, one uppercase and one lowercase letter'),
    (req, res, next) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
        }
        next();
    }
  
];

const validateLogin = [
  body('email').isEmail().withMessage('Please enter a valid email'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters').matches(/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,20}$/).withMessage('Password must contain at least one numeric digit, one uppercase and one lowercase letter'),
    (req, res, next) => {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
        }
        next();
    }
  
];



/*const { body, validationResult } = require('express-validator')

const validateRegistration = [
  body('email')
    .isEmail()
    .withMessage('Invalid email address')
    .normalizeEmail(), // Sanitize email

  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/)
    .withMessage('Password must include uppercase, lowercase, number, and special character'),

  body('name')
    .notEmpty()
    .withMessage('Name is required')
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage('Name must be between 2 and 50 characters')
]

const validateLogin = [
  body('email')
    .isEmail()
    .withMessage('Invalid email address')
    .normalizeEmail(), // Sanitize email

  body('password')
    .notEmpty()
    .withMessage('Password is required')
]

// Validation error handler middleware
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req)
  
  if (!errors.isEmpty()) {
    // Format errors for a more readable response
    const formattedErrors = errors.array().map(err => ({
      field: err.path,
      message: err.msg
    }))

    return res.status(400).json({
      message: 'Validation failed',
      errors: formattedErrors
    })
  }
  
  next()
}
*/

// middleware/validationMiddleware.js
const validateFileUpload = (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Please upload an Excel file' });
  }

  if (!req.body.companyName) {
    return res.status(400).json({ message: 'Company name is required' });
  }

  next();
};


module.exports = {
  validateRegister,
  validateLogin,
  validateFileUpload
  //handleValidationErrors

}