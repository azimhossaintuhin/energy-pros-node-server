const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const prisma = require('../config/db')
const nodemailer = require('nodemailer');
const {consultantModel,passwordResetModel} = require('../models/prisma')
const {sendPasswordResetEmail} = require('../utils/emailService')
const PasswordValidator = require('../utils/passwordValidator')
const crypto = require('crypto')

exports.register = async (req, res) => {
  try {
    const { email, password, name } = req.body

    // Check if user already exists (additional database-level validation)
    const existingConsultant = await prisma.consultant.findUnique({
      where: { email }
    })

    if (existingConsultant) {
      return res.status(400).json({ 
        message: 'Consultant with this email already exists' 
      })
    }

    // Hash password
    const salt = await bcrypt.genSalt(10)
    const hashedPassword = await bcrypt.hash(password, salt)

    // Create new consultant
    const newConsultant = await prisma.consultant.create({
      data: {
        email,
        password: hashedPassword,
        name
      },
      select: {
        id: true,
        email: true,
        name: true
      }
    })

    // Generate JWT token
    const token = jwt.sign(
      { 
        id: newConsultant.id, 
        email: newConsultant.email 
      },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    )

    res.status(201).json({
      consultant: newConsultant,
      token
    })
  } catch (error) {
    console.error('Registration Error:', error)
    res.status(500).json({ 
      message: 'Server error', 
      error: error.message 
    })
  }
}

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body

    // Find consultant
    const consultant = await prisma.consultant.findUnique({
      where: { email }
    })

    if (!consultant) {
      return res.status(400).json({ message: 'Invalid credentials' })
    }

    // Check password
    const isMatch = await bcrypt.compare(password, consultant.password)

    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' })
    }

    // Generate JWT token
    const token = jwt.sign(
      { 
        id: consultant.id, 
        email: consultant.email 
      },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    )

    res.json({
      token,
      consultant: {
        id: consultant.id,
        email: consultant.email,
        name: consultant.name
      }
    })
  } catch (error) {
    console.error('Login Error:', error)
    res.status(500).json({ 
      message: 'Server error', 
      error: error.message 
    })
  }
}


exports.requestPasswordReset = async (req, res) => {
  try {
    const { email } = req.body

    // Check if consultant exists
    const consultant = await consultantModel.findConsultantByEmail(email)
    if (!consultant) {
      return res.status(404).json({ message: 'Consultant not found' })
    }

    // Check if there's an existing active reset request
    const existingRequest = await passwordResetModel.findActiveResetRequest(email)
    
    // If an active request exists, use the existing OTP
    const resetRequest = existingRequest || 
      await passwordResetModel.createPasswordResetRequest(email)

    // Send email with OTP
    const emailSent = await sendPasswordResetEmail(
      email, 
      resetRequest.otp
    )

    if (!emailSent) {
      return res.status(500).json({ message: 'Failed to send reset email' })
    }

    res.status(200).json({ 
      message: 'Password reset OTP sent',
      email,
      expiresAt: resetRequest.expiresAt
    })
  } catch (error) {
    console.error('Password Reset Request Error:', error)
    res.status(500).json({ message: 'Internal server error' })
  }
};

exports.verifyPasswordResetOTP = async (req, res) => {
  try {
    const { email, otp } = req.body

    // Verify OTP
    const resetRequest = await passwordResetModel.verifyOTP(email, otp)

    if (resetRequest) {
      return res.status(200).json({ 
        message: 'OTP verified successfully',
        canResetPassword: true,
        email
        //resetRequestId: resetRequest.id // Pass reset request ID
      })
    }

    res.status(400).json({ 
      message: 'Invalid or expired OTP',
      canResetPassword: false 
    })
  } catch (error) {
    console.error('OTP Verification Error:', error)
    res.status(500).json({ message: 'Internal server error' })
  }
};


// Add this to your backend controller file
exports.resendOTP = async (req, res) => {
  try {
    const { email } = req.body;

    // Check if consultant exists
    const consultant = await consultantModel.findConsultantByEmail(email);
    if (!consultant) {
      return res.status(404).json({ message: 'Consultant not found' });
    }

    // Generate new OTP and update existing reset request
    const resetRequest = await passwordResetModel.createPasswordResetRequest(email);

    // Send email with new OTP
    const emailSent = await sendPasswordResetEmail(
      email, 
      resetRequest.otp
    );

    if (!emailSent) {
      return res.status(500).json({ message: 'Failed to send reset email' });
    }

    res.status(200).json({ 
      message: 'New OTP sent successfully',
      email,
      expiresAt: resetRequest.expiresAt
    });
  } catch (error) {
    console.error('Resend OTP Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { email, newPassword,otp } = req.body

    //validate password
    const validationResult = PasswordValidator.validate(newPassword)
      if (!validationResult.isValid) {
        return res.status(400).json({
          message: 'Invalid password',
          errors: validationResult.errors
        })
      }

    // Check if there's an active reset request
    const activeRequest = await prisma.passwordReset.findFirst({
      where: {
        //id: resetRequestId,
        email,
        expiresAt: { gt: new Date() },
        used: false
      }
    })

    if (!activeRequest) {
      return res.status(400).json({ 
        message: 'No active password reset request or request has expired' 
      })
    }

    // Hash the new password
   const saltRounds = 10
   const hashedPassword = await bcrypt.hash(newPassword, saltRounds)

    // Update password
    await consultantModel.resetPassword(email, hashedPassword)

    // Mark the reset request as used
    await passwordResetModel.markResetRequestAsUsed(email,otp)

    res.status(200).json({ message: 'Password reset successfully' })
  } catch (error) {
    console.error('Password Reset Error:', error)
    res.status(500).json({ message: 'Internal server error' })
  }

};

exports.getResetPasswordDetails = async (req, res) => {
  try {
    const { email } = req.query

    if (!email) {
      return res.status(400).json({ message: 'Email is required' })
    }

    // Find the most recent active reset request for the email
    const activeRequest = await prisma.passwordReset.findFirst({
      where: {
        email: email.toLowerCase().trim(),
        expiresAt: { gt: new Date() },
        used: false
      },
      orderBy: {
        createdAt: 'desc' // Get the most recent request
      }
    })

    if (!activeRequest) {
      return res.status(404).json({ 
        message: 'No active password reset request found' 
      })
    }

    // Return OTP and email (be careful not to expose sensitive data)
    res.status(200).json({ 
      email: activeRequest.email,
      otp: activeRequest.otp
    })
  } catch (error) {
    console.error('Get Reset Password Details Error:', error)
    res.status(500).json({ 
      message: 'Internal server error', 
      error: process.env.NODE_ENV === 'development' 
        ? error.message 
        : 'An unexpected error occurred'
    })
  }
}



/*const passwordResetController = {
  // Step 1: Request Password Reset
  requestPasswordReset: async (req, res) => {
    try {
      const { email } = req.body

      // Check if consultant exists
      const consultant = await consultantModel.findConsultantByEmail(email)
      if (!consultant) {
        return res.status(404).json({ message: 'Consultant not found' })
      }

      // Create password reset request
      const { token, otp } = await consultantModel.createPasswordResetRequest(email)

      // Send email with OTP and token
      const emailSent = await sendPasswordResetEmail(email, otp, token)

      if (!emailSent) {
        return res.status(500).json({ message: 'Failed to send reset email' })
      }

      res.status(200).json({ 
        message: 'Password reset OTP sent',
        token // Send token to frontend for verification
      })
    } catch (error) {
      console.error('Password Reset Request Error:', error)
      res.status(500).json({ message: 'Internal server error' })
    }
  },

  // Step 2: Verify OTP (Optional, as token is already verified)
  verifyPasswordResetOTP: async (req, res) => {
    try {
      const { email, token } = req.body

      const isValid = await consultantModel.verifyPasswordResetRequest(email, token)

      if (isValid) {
        return res.status(200).json({ 
          message: 'Reset request verified successfully',
          canResetPassword: true 
        })
      }

      res.status(400).json({ 
        message: 'Invalid or expired reset request',
        canResetPassword: false 
      })
    } catch (error) {
      console.error('Reset Request Verification Error:', error)
      res.status(500).json({ message: 'Internal server error' })
    }
  },

  // Step 3: Reset Password
  resetPassword: async (req, res) => {
    try {
      const { email, newPassword, token } = req.body

      // Validate token and email
      const isValidRequest = await consultantModel.verifyPasswordResetRequest(email, token)

      if (!isValidRequest) {
        return res.status(400).json({ message: 'Invalid reset request' })
      }

      // Hash the new password
      const saltRounds = 10
      const hashedPassword = await bcrypt.hash(newPassword, saltRounds)

      // Update password
      await consultantModel.resetPassword(email, hashedPassword)

      res.status(200).json({ message: 'Password reset successfully' })
    } catch (error) {
      console.error('Password Reset Error:', error)
      res.status(500).json({ message: 'Internal server error' })
    }
  }
}

module.exports = passwordResetController
*/
/*exports.requestPasswordReset = async (req, res) => {
  try {
    const { email } = req.body;

    // Find user by email
    //console.log(email);
    
    const user = await prisma.consultant.findUnique({
      where: { email }
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpiry = new Date(Date.now() + 3600000); // 1 hour from now

    // Save reset token to user
    await prisma.consultant.update({
      where: { email },
      data: {
        resetPasswordToken: resetToken,
        resetPasswordExpires: resetTokenExpiry
      }
    });

    // Create reset password link
    const resetLink = `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;

    // Setup nodemailer transporter
    const transporter = nodemailer.createTransport({
      service: 'email', // or your email service
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });

    // Send email
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Password Reset Request',
      html: `
        <p>You requested a password reset</p>
        <p>Click the link below to reset your password:</p>
        <a href="${resetLink}">${resetLink}</a>
        <p>This link will expire in 1 hour</p>
      `
    });

    res.status(200).json({ message: 'Password reset link sent' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Reset password
exports.resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    // Find user with valid reset token
    const user = await prisma.user.findFirst({
      where: {
        resetPasswordToken: token,
        resetPasswordExpires: {
          gt: new Date() // Token not expired
        }
      }
    });

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired token' });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update user password and clear reset token
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        resetPasswordToken: null,
        resetPasswordExpires: null
      }
    });

    res.status(200).json({ message: 'Password reset successful' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
};
*/
/*exports.register = async (req, res) => {
  const { name, email, password } = req.body;
  const hashedPassword = await bcrypt.hash(password, 10);
  try {
    const consultant = await prisma.consultant.create({
      data: 
      { name, 
        email,
        password: hashedPassword 
      },
    });
    res.status(201).json(consultant);
  } catch (error) {
    res.status(400).json({ error: 'Email already exists' });
  }
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  const consultant = await prisma.consultant.findUnique({ where: { email } });
  if (!consultant || !(await bcrypt.compare(password, consultant.password))) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = jwt.sign({ id: consultant.id }, 'your_jwt_secret', { expiresIn: '1h' });
  res.json({ token });
};*/


/*

// Register Consultant
exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body

    //validate fields
    if(!name || !email || !password) {
      return res.status(400).json({ message: 'Please enter all fields' })
    }
    
    // Validate password  
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' })
    }

    //password complexity
    var regex = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,20}$/;
    if(!regex.test(password)) {
      return res.status(400).json({ message: 'Password must contain at least one numeric digit, one uppercase and one lowercase letter' })
    }


    // Check if user already exists
    const existingConsultant = await prisma.consultant.findUnique({
      where: { email }
    })

    if (existingConsultant) {
      return res.status(400).json({ message: 'Consultant already exists' })
    }

    // Hash password
    const salt = await bcrypt.genSalt(10)
    const hashedPassword = await bcrypt.hash(password, salt)

    // Create new consultant
    const newConsultant = await prisma.consultant.create({
      data: {
        name,
        email,
        password: hashedPassword  
      },
      select: {
        name: true,
        id: true,
        email: true,
      }
    })

    // Generate JWT token
    const token = jwt.sign(
      { 
        id: newConsultant.id, 
        email: newConsultant.email 
      },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    )

    res.status(201).json({
      consultant: newConsultant,
      token
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Server error', error: error.message })
  }
}

// Login Consultant
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body

    // Find consultant
    const consultant = await prisma.consultant.findUnique({
      where: { email }
    })

    if (!consultant) {
      return res.status(400).json({ message: 'Invalid credentials' })
    }

    // Check password
    const isMatch = await bcrypt.compare(password, consultant.password)

    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' })
    }

    // Generate JWT token
    const token = jwt.sign(
      { 
        id: consultant.id, 
        email: consultant.email 
      },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    )

    res.json({
      token,
      consultant: {
        id: consultant.id,
        email: consultant.email,
        name: consultant.name
        }
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ message: 'Server error', error: error.message })
  }
}

*/