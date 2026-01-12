/**
 * Validation Utilities
 * Input validation and security checks
 */

const mongoose = require('mongoose');

/**
 * Validate MongoDB ObjectId
 * @param {string} id - The ID to validate
 * @returns {boolean} - True if valid ObjectId
 */
const isValidObjectId = (id) => {
    return mongoose.Types.ObjectId.isValid(id);
};

/**
 * Validate and sanitize ObjectId from request parameter
 * Throws error if invalid
 * @param {string} id - The ID to validate
 * @param {string} fieldName - Name of the field for error message
 * @returns {string} - The validated ID
 */
const validateObjectId = (id, fieldName = 'ID') => {
    if (!id) {
        const error = new Error(`${fieldName} is required`);
        error.status = 400;
        throw error;
    }
    
    if (!isValidObjectId(id)) {
        const error = new Error(`Invalid ${fieldName} format`);
        error.status = 400;
        throw error;
    }
    
    return id;
};

/**
 * Middleware to validate ObjectId in req.params.id
 */
const validateParamId = (paramName = 'id', fieldName = 'ID') => {
    return (req, res, next) => {
        try {
            const id = req.params[paramName];
            validateObjectId(id, fieldName);
            next();
        } catch (error) {
            res.status(error.status || 400).json({ error: error.message });
        }
    };
};

/**
 * Validate environment variable exists and meets requirements
 * @param {string} envVar - Environment variable name
 * @param {string} value - Environment variable value
 * @param {object} options - Validation options
 */
const validateEnvVar = (envVar, value, options = {}) => {
    const { minLength, pattern, required = true } = options;
    
    if (required && !value) {
        throw new Error(`${envVar} environment variable is not set`);
    }
    
    if (value && minLength && value.length < minLength) {
        throw new Error(
            `${envVar} must be at least ${minLength} characters long. ` +
            `Current length: ${value.length}. ` +
            `Please use a strong, random string for security.`
        );
    }
    
    if (value && pattern && !pattern.test(value)) {
        throw new Error(`${envVar} does not meet security requirements`);
    }
};

/**
 * Validate all critical environment variables on startup
 */
const validateEnvironment = () => {
    console.log('Validating environment variables...');
    
    try {
        // Validate JWT_SECRET - minimum 32 characters
        validateEnvVar('JWT_SECRET', process.env.JWT_SECRET, {
            minLength: 32,
            required: true
        });
        
        // Validate COOKIE_SECRET - minimum 32 characters
        validateEnvVar('COOKIE_SECRET', process.env.COOKIE_SECRET, {
            minLength: 32,
            required: true
        });
        
        // Validate SUPERADMIN_PASSWORD - minimum 4 characters
        validateEnvVar('SUPERADMIN_PASSWORD', process.env.SUPERADMIN_PASSWORD, {
            minLength: 4,
            required: true
        });
        
        // Validate ADMIN_PASSWORD - minimum 4 characters
        validateEnvVar('ADMIN_PASSWORD', process.env.ADMIN_PASSWORD, {
            minLength: 4,
            required: true
        });
        
        // Validate MongoDB URI
        validateEnvVar('MONGODB_URI', process.env.MONGODB_URI, {
            required: true
        });
        
        console.log('✓ Environment variables validated successfully');
    } catch (error) {
        console.error('❌ Environment validation failed:', error.message);
        console.error('\nPlease update your .env file with secure values:');
        console.error('- JWT_SECRET: minimum 32 characters');
        console.error('- COOKIE_SECRET: minimum 32 characters');
        console.error('- SUPERADMIN_PASSWORD: minimum 4 characters');
        console.error('- ADMIN_PASSWORD: minimum 4 characters');
        console.error('\nExample strong values:');
        console.error('JWT_SECRET=your-secure-random-string-here-at-least-32-chars-long-12345678');
        console.error('SUPERADMIN_PASSWORD=StrongP@ssw0rd2026!Secure');
        process.exit(1);
    }
};

module.exports = {
    isValidObjectId,
    validateObjectId,
    validateParamId,
    validateEnvVar,
    validateEnvironment
};
