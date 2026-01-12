/**
 * Custom Hook for API Error Handling
 * Provides consistent error handling across all pages
 */

import { useCallback } from 'react'
import { getErrorMessage, getValidationErrors, isValidationError } from '../utils/errorHandler'

export const useApiError = (showToast) => {
  /**
   * Handle API error and show appropriate toast message
   * @param {Error} error - Axios error object
   * @param {string} defaultMessage - Default message if no error found
   * @param {Function} onValidationError - Optional callback for validation errors
   * @returns {string} - The error message
   */
  const handleError = useCallback((error, defaultMessage = 'An error occurred', onValidationError = null) => {
    const errorMessage = getErrorMessage(error, defaultMessage)
    
    // If validation error and callback provided, call it with validation details
    if (isValidationError(error) && onValidationError) {
      const validationErrors = getValidationErrors(error)
      onValidationError(validationErrors)
    }
    
    // Show toast with error message
    if (showToast) {
      showToast(errorMessage, 'error')
    }
    
    return errorMessage
  }, [showToast])

  /**
   * Handle API error for a specific action
   * @param {Error} error - Axios error object
   * @param {string} action - The action that failed
   * @returns {string} - The error message
   */
  const handleActionError = useCallback((error, action) => {
    return handleError(error, `Failed to ${action}`)
  }, [handleError])

  return { handleError, handleActionError }
}

export default useApiError
