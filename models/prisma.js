const prisma = require('../config/db')
const crypto = require('crypto')
const PasswordValidator = require('../utils/passwordValidator')

const consultantModel = {

  resetPassword: async (email, newPassword) => {
    // Validate password
    const validationResult = PasswordValidator.validate(newPassword)
    if (!validationResult.isValid) {
      throw new Error(validationResult.errors.join(', '))
    }

    // Find current consultant to check existing password
    const consultant = await prisma.consultant.findUnique({
      where: { email }
    })

    if (!consultant) {
      throw new Error('Consultant not found')
    }

    // Check if new password is different from current password
    const isPasswordDifferent = await PasswordValidator.isDifferentFromCurrent(
      newPassword, 
      consultant.password
    )

    if (!isPasswordDifferent) {
      throw new Error('New password must be different from the current password')
    }

    // Hash the new password
    const saltRounds = 10
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds)

    // Update password with additional metadata
    return await prisma.consultant.update({
      where: { email },
      data: {
        password: hashedPassword,
        lastPasswordUpdatedAt: new Date(),
        resetPasswordToken: null,
        resetPasswordExpires: null
      }
    })
  },
  

  findConsultantByEmail: async (email) => {
    return await prisma.consultant.findUnique({
      where: { email }
    })
  },

  createPasswordResetRequest: async (email) => {
    // Generate a unique token and OTP
    const token = crypto.randomBytes(32).toString('hex')
    const otp = crypto.randomInt(100000, 999999).toString()

    // Optional: You can store reset token directly in Consultant model if preferred
    await prisma.consultant.update({
      where: { email },
      data: {
        resetPasswordToken: token,
        resetPasswordExpires: new Date(Date.now() + 15 * 60 * 1000)
      }
    })

    return {
      token,
      otp
    }
  },

  verifyPasswordResetRequest: async (email, token) => {
    const consultant = await prisma.consultant.findFirst({
      where: {
        email,
        resetPasswordToken: token,
        resetPasswordExpires: { gt: new Date() }
      }
    })

    return !!consultant
  },

  resetPassword: async (email, hashedPassword) => {
    return await prisma.consultant.update({
      where: { email },
      data: { 
        password: hashedPassword,
        resetPasswordToken: null,
        resetPasswordExpires: null
      }
    })
  }
}

const passwordResetModel = {
  createPasswordResetRequest: async (email) => {
    // Generate 6-digit OTP
    const otp = crypto.randomInt(100000, 999999).toString()

    await prisma.passwordReset.deleteMany({
      where: { email }
    })
    // Create reset request with 1-hour expiration
    return await prisma.passwordReset.create({
      data: {
        email,
        otp,
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 1 * 60 * 1000), // 10 mins expiry
        used: false,
        attempts: 0
      }
    })
  },

  verifyOTP: async (email, otp) => {
    const resetRequest = await prisma.passwordReset.findFirst({
      where: {
        email,
        otp,
        expiresAt: { gt: new Date() },
        used: false
      }
    })

    if (!resetRequest) {
      // If no matching request found, check if there's an expired request
      const expiredRequest = await prisma.passwordReset.findFirst({
        where: {
          email,
          expiresAt: { lt: new Date() }
        }
      })

      /*if (!resetRequest) {
        // If no matching request found, check if there's an expired request
        const expiredRequest = await prisma.passwordReset.findFirst({
          where: {
            email,
            expiresAt: { lt: new Date() }
          }
        })
      }*/
   
    if (expiredRequest) {
        throw new Error('OTP has expired. Please request a new OTP.')
      }

      throw new Error('Invalid OTP')
    }
    await prisma.passwordReset.update({
      where: { id: resetRequest.id },
      data: { 
        attempts: { increment: 1 }
      }
    })
    return resetRequest
  },

  findActiveResetRequest: async (email) => {
    return await prisma.passwordReset.findFirst({
      where: {
        email,
        expiresAt: { gt: new Date() }
      }
    })
  },

  /*markResetRequestAsUsed: async (id) => {
    return await prisma.passwordReset.update({
      where: { id },
      data: { used: true }
    })
  },*/
    markResetRequestAsUsed: async (email, otp) => {
      return await prisma.passwordReset.updateMany({
        where: { email, otp },
        data: { 
          used: true,
          expiresAt: new Date() // Immediately expire the request
        }
      })
    }
}

module.exports = {consultantModel,passwordResetModel}