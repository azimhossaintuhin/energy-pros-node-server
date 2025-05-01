const nodemailer = require('nodemailer')


const transporter = nodemailer.createTransport({
  service: 'gmail', // or your email service
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
})

const sendPasswordResetEmail = async (email, otp, token) => {
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: email,
    subject: 'Password Reset OTP',
    html: `
      <p>Your password reset OTP is: <strong>${otp}</strong></p>
      <p>This OTP will expire in 1 minute.</p>
    `
  }

  try {
    await transporter.sendMail(mailOptions)
    return true
  } catch (error) {
    console.error('Error sending password reset email:', error)
    return false
  }
}

module.exports = { sendPasswordResetEmail }