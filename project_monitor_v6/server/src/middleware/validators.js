/**
 * Input Validation Middleware
 * Using express-validator for comprehensive input validation
 */

const { body, param, query, validationResult } = require('express-validator');
const { isValidObjectId } = require('../utils/validation');

/**
 * Middleware to handle validation errors
 */
const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ 
            error: 'Validation failed',
            details: errors.array().map(err => ({
                field: err.path || err.param,
                message: err.msg,
                value: err.value
            }))
        });
    }
    next();
};

/**
 * Custom validator for MongoDB ObjectId
 */
const isMongoId = (value) => {
    if (!isValidObjectId(value)) {
        throw new Error('Invalid ID format');
    }
    return true;
};

/**
 * Custom validator for IP address
 */
const isValidIP = (value) => {
    const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
    if (!ipRegex.test(value)) {
        throw new Error('Invalid IP address format');
    }
    
    const parts = value.split('.');
    for (const part of parts) {
        const num = parseInt(part);
        if (num < 0 || num > 255) {
            throw new Error('Invalid IP address - octets must be 0-255');
        }
    }
    return true;
};

/**
 * Custom validator for BSSID (MAC address)
 */
const isValidBSSID = (value) => {
    const bssidRegex = /^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/;
    if (!bssidRegex.test(value)) {
        throw new Error('Invalid BSSID format. Use XX:XX:XX:XX:XX:XX or XX-XX-XX-XX-XX-XX');
    }
    return true;
};

/**
 * Custom validator for email
 */
const isValidEmail = (value) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(value)) {
        throw new Error('Invalid email format');
    }
    return true;
};

// ============= AUTH VALIDATORS =============

const validateLogin = [
    body('username')
        .trim()
        .notEmpty().withMessage('Username is required')
        .isLength({ min: 3, max: 50 }).withMessage('Username must be 3-50 characters'),
    body('password')
        .notEmpty().withMessage('Password is required')
        .isLength({ min: 4 }).withMessage('Password must be at least 4 characters'),
    handleValidationErrors
];

// ============= ADMIN VALIDATORS =============

const validateCreateAdmin = [
    body('username')
        .trim()
        .notEmpty().withMessage('Username is required')
        .isLength({ min: 3, max: 50 }).withMessage('Username must be 3-50 characters')
        .matches(/^[a-zA-Z0-9_]+$/).withMessage('Username can only contain letters, numbers, and underscores'),
    body('password')
        .notEmpty().withMessage('Password is required')
        .isLength({ min: 4 }).withMessage('Password must be at least 4 characters'),
    body('role')
        .optional()
        .isIn(['admin', 'platform_admin']).withMessage('Role must be admin or platform_admin'),
    body('contact')
        .optional()
        .trim()
        .isLength({ max: 100 }).withMessage('Contact must be max 100 characters'),
    body('authority')
        .optional()
        .trim()
        .isLength({ max: 100 }).withMessage('Authority must be max 100 characters'),
    handleValidationErrors
];

const validateUpdateAdmin = [
    param('id').custom(isMongoId),
    body('password')
        .optional()
        .isLength({ min: 4 }).withMessage('Password must be at least 4 characters'),
    body('isActive')
        .optional()
        .isBoolean().withMessage('isActive must be a boolean'),
    body('role')
        .optional()
        .isIn(['admin', 'platform_admin']).withMessage('Role must be admin or platform_admin'),
    body('contact')
        .optional()
        .trim()
        .isLength({ max: 100 }).withMessage('Contact must be max 100 characters'),
    body('authority')
        .optional()
        .trim()
        .isLength({ max: 100 }).withMessage('Authority must be max 100 characters'),
    body('permissions')
        .optional()
        .isObject().withMessage('Permissions must be an object'),
    body('permissions.ipWhitelist')
        .optional()
        .isBoolean().withMessage('ipWhitelist must be a boolean'),
    body('permissions.registrations')
        .optional()
        .isBoolean().withMessage('registrations must be a boolean'),
    body('permissions.bssidPool')
        .optional()
        .isBoolean().withMessage('bssidPool must be a boolean'),
    handleValidationErrors
];

const validateAdminId = [
    param('id').custom(isMongoId),
    handleValidationErrors
];

// ============= IP WHITELIST/BLACKLIST VALIDATORS =============

const validateIPEntry = [
    body('type')
        .notEmpty().withMessage('Type is required')
        .isIn(['single', 'range']).withMessage('Type must be single or range'),
    body('ip')
        .if(body('type').equals('single'))
        .notEmpty().withMessage('IP is required for single type')
        .custom(isValidIP),
    body('startIP')
        .if(body('type').equals('range'))
        .notEmpty().withMessage('Start IP is required for range type')
        .custom(isValidIP),
    body('endIP')
        .if(body('type').equals('range'))
        .notEmpty().withMessage('End IP is required for range type')
        .custom(isValidIP),
    body('platform')
        .optional()
        .isIn(['windows', 'mac', 'both']).withMessage('Platform must be windows, mac, or both'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 500 }).withMessage('Description must be max 500 characters'),
    body('enabled')
        .optional()
        .isBoolean().withMessage('Enabled must be a boolean'),
    handleValidationErrors
];

const validateUpdateIPEntry = [
    param('id').custom(isMongoId),
    body('type')
        .optional()
        .isIn(['single', 'range']).withMessage('Type must be single or range'),
    body('ip')
        .optional()
        .custom(isValidIP),
    body('startIP')
        .optional()
        .custom(isValidIP),
    body('endIP')
        .optional()
        .custom(isValidIP),
    body('platform')
        .optional()
        .isIn(['windows', 'mac', 'both']).withMessage('Platform must be windows, mac, or both'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 500 }).withMessage('Description must be max 500 characters'),
    body('enabled')
        .optional()
        .isBoolean().withMessage('Enabled must be a boolean'),
    handleValidationErrors
];

// ============= BSSID POOL VALIDATORS =============

const validateCreatePool = [
    body('name')
        .trim()
        .notEmpty().withMessage('Pool name is required')
        .isLength({ min: 3, max: 100 }).withMessage('Pool name must be 3-100 characters'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 500 }).withMessage('Description must be max 500 characters'),
    body('enabled')
        .optional()
        .isBoolean().withMessage('Enabled must be a boolean'),
    handleValidationErrors
];

const validateUpdatePool = [
    param('poolId').custom(isMongoId),
    body('name')
        .optional()
        .trim()
        .isLength({ min: 3, max: 100 }).withMessage('Pool name must be 3-100 characters'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 500 }).withMessage('Description must be max 500 characters'),
    body('enabled')
        .optional()
        .isBoolean().withMessage('Enabled must be a boolean'),
    handleValidationErrors
];

const validatePoolId = [
    param('poolId').custom(isMongoId),
    handleValidationErrors
];

// ============= BSSID ENTRY VALIDATORS =============

const validateCreateBSSIDEntry = [
    param('poolId').custom(isMongoId),
    body('bssid')
        .trim()
        .notEmpty().withMessage('BSSID is required')
        .custom(isValidBSSID),
    body('name')
        .optional()
        .trim()
        .isLength({ max: 100 }).withMessage('Name must be max 100 characters'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 500 }).withMessage('Description must be max 500 characters'),
    body('enabled')
        .optional()
        .isBoolean().withMessage('Enabled must be a boolean'),
    handleValidationErrors
];

const validateUpdateBSSIDEntry = [
    param('entryId').custom(isMongoId),
    body('bssid')
        .optional()
        .trim()
        .custom(isValidBSSID),
    body('name')
        .optional()
        .trim()
        .isLength({ max: 100 }).withMessage('Name must be max 100 characters'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 500 }).withMessage('Description must be max 500 characters'),
    body('enabled')
        .optional()
        .isBoolean().withMessage('Enabled must be a boolean'),
    handleValidationErrors
];

const validateEntryId = [
    param('entryId').custom(isMongoId),
    handleValidationErrors
];

// ============= REGISTRATION VALIDATORS =============

const validateCreateRegistration = [
    body('name')
        .trim()
        .notEmpty().withMessage('Name is required')
        .isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters'),
    body('rollNumber')
        .trim()
        .notEmpty().withMessage('Roll number is required')
        .isLength({ min: 1, max: 50 }).withMessage('Roll number must be 1-50 characters'),
    body('email')
        .trim()
        .notEmpty().withMessage('Email is required')
        .custom(isValidEmail)
        .normalizeEmail(),
    handleValidationErrors
];

const validateUpdateRegistration = [
    param('id').custom(isMongoId),
    body('name')
        .optional()
        .trim()
        .isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters'),
    body('rollNumber')
        .optional()
        .trim()
        .isLength({ min: 1, max: 50 }).withMessage('Roll number must be 1-50 characters'),
    body('email')
        .optional()
        .trim()
        .custom(isValidEmail)
        .normalizeEmail(),
    handleValidationErrors
];

const validateBulkRegistrations = [
    body('students')
        .isArray({ min: 1 }).withMessage('Students must be a non-empty array'),
    body('students.*.name')
        .trim()
        .notEmpty().withMessage('Each student must have a name')
        .isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters'),
    body('students.*.rollNumber')
        .trim()
        .notEmpty().withMessage('Each student must have a roll number')
        .isLength({ min: 1, max: 50 }).withMessage('Roll number must be 1-50 characters'),
    body('students.*.email')
        .trim()
        .notEmpty().withMessage('Each student must have an email')
        .custom(isValidEmail)
        .normalizeEmail(),
    handleValidationErrors
];

// ============= BUILD VALIDATORS =============

const validateCreateBuild = [
    body('buildHash')
        .trim()
        .notEmpty().withMessage('Build hash is required')
        .isLength({ min: 8, max: 128 }).withMessage('Build hash must be 8-128 characters')
        .matches(/^[a-fA-F0-9]+$/).withMessage('Build hash must be a valid hexadecimal string'),
    body('version')
        .trim()
        .notEmpty().withMessage('Version is required')
        .isLength({ min: 1, max: 50 }).withMessage('Version must be 1-50 characters'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 500 }).withMessage('Description must be max 500 characters'),
    handleValidationErrors
];

const validateBuildId = [
    param('id').custom(isMongoId),
    handleValidationErrors
];

// ============= PERMISSION REQUEST VALIDATORS =============

const validatePermissionRequest = [
    body('permissionType')
        .notEmpty().withMessage('Permission type is required')
        .isIn(['ip_whitelist', 'registrations', 'bssid_pool']).withMessage('Invalid permission type'),
    body('actionType')
        .notEmpty().withMessage('Action type is required')
        .isIn(['full_access', 'add_entry']).withMessage('Action type must be full_access or add_entry'),
    body('reason')
        .optional()
        .trim()
        .isLength({ max: 1000 }).withMessage('Reason must be max 1000 characters'),
    handleValidationErrors
];

const validateUpdatePermissionRequest = [
    param('id').custom(isMongoId),
    body('status')
        .notEmpty().withMessage('Status is required')
        .isIn(['approved', 'denied']).withMessage('Status must be approved or denied'),
    body('reviewNotes')
        .optional()
        .trim()
        .isLength({ max: 1000 }).withMessage('Review notes must be max 1000 characters'),
    handleValidationErrors
];

const validateRevokePermission = [
    param('adminId').custom(isMongoId),
    body('permissionType')
        .notEmpty().withMessage('Permission type is required')
        .isIn(['ip_whitelist', 'registrations', 'bssid_pool']).withMessage('Invalid permission type'),
    body('requestId')
        .optional()
        .custom(isMongoId),
    handleValidationErrors
];

// ============= SUBMISSION VALIDATORS =============

const validateSubmissionId = [
    param('id').custom(isMongoId),
    handleValidationErrors
];

const validateUpdateSubmission = [
    param('id').custom(isMongoId),
    body('email')
        .optional()
        .trim()
        .custom(isValidEmail)
        .normalizeEmail(),
    body('processes')
        .optional()
        .isArray().withMessage('Processes must be an array'),
    body('software')
        .optional()
        .isArray().withMessage('Software must be an array'),
    handleValidationErrors
];

// ============= FLAGLIST VALIDATORS =============

const validateFlaglistItem = [
    body('item')
        .trim()
        .notEmpty().withMessage('Item is required')
        .isLength({ min: 1, max: 200 }).withMessage('Item must be 1-200 characters'),
    handleValidationErrors
];

const validateFlaglistItemParam = [
    param('item')
        .trim()
        .notEmpty().withMessage('Item is required'),
    handleValidationErrors
];

// ============= SETTINGS VALIDATORS =============

const validateUpdateSettings = [
    body('allowAllBuilds')
        .optional()
        .isBoolean().withMessage('allowAllBuilds must be a boolean'),
    body('bssidWhitelisting')
        .optional()
        .isBoolean().withMessage('bssidWhitelisting must be a boolean'),
    body('ipWhitelisting')
        .optional()
        .isBoolean().withMessage('ipWhitelisting must be a boolean'),
    body('studentRegistration')
        .optional()
        .isBoolean().withMessage('studentRegistration must be a boolean'),
    handleValidationErrors
];

// ============= QUERY VALIDATORS =============

const validatePaginationQuery = [
    query('page')
        .optional()
        .isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit')
        .optional()
        .isInt({ min: 1, max: 1000 }).withMessage('Limit must be between 1 and 1000'),
    handleValidationErrors
];

module.exports = {
    // Auth
    validateLogin,
    
    // Admins
    validateCreateAdmin,
    validateUpdateAdmin,
    validateAdminId,
    
    // IP Whitelist/Blacklist
    validateIPEntry,
    validateUpdateIPEntry,
    
    // BSSID Pools
    validateCreatePool,
    validateUpdatePool,
    validatePoolId,
    
    // BSSID Entries
    validateCreateBSSIDEntry,
    validateUpdateBSSIDEntry,
    validateEntryId,
    
    // Registrations
    validateCreateRegistration,
    validateUpdateRegistration,
    validateBulkRegistrations,
    
    // Builds
    validateCreateBuild,
    validateBuildId,
    
    // Permission Requests
    validatePermissionRequest,
    validateUpdatePermissionRequest,
    validateRevokePermission,
    
    // Submissions
    validateSubmissionId,
    validateUpdateSubmission,
    
    // Flaglist
    validateFlaglistItem,
    validateFlaglistItemParam,
    
    // Settings
    validateUpdateSettings,
    
    // Query params
    validatePaginationQuery,
    
    // Utility
    handleValidationErrors
};
