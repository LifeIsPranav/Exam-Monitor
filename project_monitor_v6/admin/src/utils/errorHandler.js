/**
 * Error Handling Utilities
 * Helper functions to process and display API errors including validation errors
 */

/**
 * Extract error message from API response
 * Handles both simple error messages and validation error arrays
 * @param {Object} error - Axios error object
 * @param {string} fallbackMessage - Default message if no error found
 * @returns {string} - Formatted error message
 */
export const getErrorMessage = (error, fallbackMessage = 'An error occurred') => {
  if (!error.response?.data) {
    return fallbackMessage
  }

  const data = error.response.data

  // Handle validation errors with details array
  if (data.error === 'Validation failed' && Array.isArray(data.details)) {
    // Return first validation error or all errors concatenated
    const validationErrors = data.details
      .map(detail => `${detail.field}: ${detail.message}`)
      .join('; ')
    return validationErrors || fallbackMessage
  }

  // Handle account lockout errors
  if (data.locked && data.error) {
    return data.error
  }

  // Handle remaining attempts warning
  if (data.remainingAttempts !== undefined && data.error) {
    return data.error
  }

  // Handle simple error message
  if (data.error) {
    return data.error
  }

  // Handle message field (some APIs use this)
  if (data.message) {
    return data.message
  }

  return fallbackMessage
}

/**
 * Get all validation errors as an array of objects
 * @param {Object} error - Axios error object
 * @returns {Array} - Array of validation error objects [{field, message, value}]
 */
export const getValidationErrors = (error) => {
  if (!error.response?.data) {
    return []
  }

  const data = error.response.data

  if (data.error === 'Validation failed' && Array.isArray(data.details)) {
    return data.details
  }

  return []
}

/**
 * Check if error is a validation error
 * @param {Object} error - Axios error object
 * @returns {boolean} - True if validation error
 */
export const isValidationError = (error) => {
  return error.response?.data?.error === 'Validation failed' && 
         Array.isArray(error.response?.data?.details)
}

/**
 * Check if error is an account lockout error
 * @param {Object} error - Axios error object
 * @returns {boolean} - True if account locked
 */
export const isAccountLockedError = (error) => {
  return error.response?.data?.locked === true
}

/**
 * Get remaining login attempts from error
 * @param {Object} error - Axios error object
 * @returns {number|null} - Number of remaining attempts or null
 */
export const getRemainingAttempts = (error) => {
  return error.response?.data?.remainingAttempts ?? null
}

/**
 * Format validation errors for display in forms
 * Returns an object with field names as keys and error messages as values
 * @param {Object} error - Axios error object
 * @returns {Object} - Object mapping field names to error messages
 */
export const getFieldErrors = (error) => {
  const validationErrors = getValidationErrors(error)
  const fieldErrors = {}
  
  validationErrors.forEach(detail => {
    if (detail.field && detail.message) {
      fieldErrors[detail.field] = detail.message
    }
  })
  
  return fieldErrors
}

/**
 * Create a user-friendly error message
 * @param {Object} error - Axios error object
 * @param {string} action - The action that failed (e.g., 'create user', 'update settings')
 * @returns {string} - Formatted error message
 */
export const formatErrorForAction = (error, action) => {
  const errorMessage = getErrorMessage(error)
  
  if (isValidationError(error)) {
    return `Failed to ${action}: ${errorMessage}`
  }
  
  if (isAccountLockedError(error)) {
    return errorMessage
  }
  
  return `Failed to ${action}: ${errorMessage}`
}
