const express = require('express');
const router = express.Router();
const { register, login,requestPasswordReset,verifyPasswordResetOTP,resetPassword,getResetPasswordDetails,resendOTP} = require('../controllers/authController');
const authMiddleware = require('../middleware/authMiddleware')
const {validateRegister,validateLogin} = require('../middleware/validationMiddleware');



router.post('/register',validateRegister, register);
router.post('/login',validateLogin, login);

// Password reset routes
router.post('/forgot-password', requestPasswordReset)
router.post('/otp-verification', verifyPasswordResetOTP)
router.post('/reset-password', resetPassword)
//router.post('/resend-otp',resendPasswordResetOTP)
router.post('/resend-otp',resendOTP);
// Add route for fetching reset password details
router.get('/reset-password-details', getResetPasswordDetails)
router.get('/me', authMiddleware, (req, res) => {
  res.json(req.consultant);
})


module.exports = router;