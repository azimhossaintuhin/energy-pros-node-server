class PasswordValidator {
    /**
     * Validates password based on specified criteria
     * @param {string} password - Password to validate
     * @returns {Object} - Validation result
     */
    static validate(password) {
      const errors = []
  
      // Check length
      if (password.length < 8) {
        errors.push('Password must be at least 8 characters long')
      }
  
      // Check for at least one uppercase letter
      if (!/[A-Z]/.test(password)) {
        errors.push('Password must contain at least one uppercase letter')
      }
  
      // Check for at least one lowercase letter
      if (!/[a-z]/.test(password)) {
        errors.push('Password must contain at least one lowercase letter')
      }
  
      // Check for at least one digit
      if (!/[0-9]/.test(password)) {
        errors.push('Password must contain at least one number')
      }
  
      return {
        isValid: errors.length === 0,
        errors
      }
    }
  
    /**
     * Checks if new password is different from the current password
     * @param {string} newPassword - New password
     * @param {string} currentPassword - Current hashed password
     * @returns {boolean}
     */
    static async isDifferentFromCurrent(newPassword, currentPassword) {
      const bcrypt = require('bcryptjs')
      return !(await bcrypt.compare(newPassword, currentPassword))
    }
  }
  
  module.exports = PasswordValidator