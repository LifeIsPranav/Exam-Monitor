/**
 * Timing Attack Protection Utilities
 * Prevents information disclosure through response time analysis
 */

const crypto = require('crypto');
const bcrypt = require('bcryptjs');

/**
 * Add random jitter to prevent statistical timing analysis
 * @param {number} minMs - Minimum delay in milliseconds
 * @param {number} maxMs - Maximum delay in milliseconds
 * @returns {Promise<void>}
 */
const addRandomDelay = (minMs = 0, maxMs = 100) => {
    const delay = minMs + Math.random() * (maxMs - minMs);
    return new Promise(resolve => setTimeout(resolve, delay));
};

/**
 * Ensure operation takes at least a minimum amount of time
 * @param {Function} operation - Async operation to execute
 * @param {number} minTimeMs - Minimum time the operation should take
 * @returns {Promise<any>} - Result of the operation
 */
const ensureMinimumTime = async (operation, minTimeMs = 200) => {
    const startTime = Date.now();
    
    try {
        const result = await operation();
        const elapsed = Date.now() - startTime;
        
        if (elapsed < minTimeMs) {
            await addRandomDelay(minTimeMs - elapsed, minTimeMs - elapsed + 50);
        }
        
        return result;
    } catch (error) {
        const elapsed = Date.now() - startTime;
        
        if (elapsed < minTimeMs) {
            await addRandomDelay(minTimeMs - elapsed, minTimeMs - elapsed + 50);
        }
        
        throw error;
    }
};

/**
 * Perform a fake bcrypt comparison to normalize timing
 * Used when user doesn't exist to prevent timing-based username enumeration
 * @returns {Promise<boolean>}
 */
const fakeBcryptCompare = async () => {
    // Hash a dummy password with same cost as real passwords
    const dummyHash = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy'; // bcrypt hash of "dummy"
    await bcrypt.compare('dummy_password', dummyHash);
    return false;
};

/**
 * Timing-safe login operation
 * Ensures all login attempts take roughly the same time regardless of:
 * - Whether the user exists
 * - Whether the password is correct
 * - Database query time variations
 * 
 * @param {Function} userLookup - Async function to find user
 * @param {Function} passwordCheck - Async function to check password
 * @param {number} minTimeMs - Minimum response time (default: 200ms)
 * @returns {Promise<Object>} - { success: boolean, user?: Object, error?: string }
 */
const timingSafeLogin = async (userLookup, passwordCheck, minTimeMs = 200) => {
    const startTime = Date.now();
    
    let user = null;
    let passwordMatch = false;
    let error = null;
    
    try {
        // Step 1: Look up user
        user = await userLookup();
        
        // Step 2: Always perform password comparison (real or fake)
        if (user) {
            passwordMatch = await passwordCheck(user);
        } else {
            // User doesn't exist - perform fake bcrypt to normalize timing
            await fakeBcryptCompare();
            passwordMatch = false;
        }
        
        // Determine result
        if (!user || !passwordMatch) {
            error = 'Invalid credentials';
        }
        
    } catch (err) {
        error = 'Authentication failed';
        console.error('Login error:', err);
    }
    
    // Step 3: Ensure minimum time has elapsed
    const elapsed = Date.now() - startTime;
    if (elapsed < minTimeMs) {
        // Add delay with small random jitter
        const baseDelay = minTimeMs - elapsed;
        const jitter = Math.random() * 50; // 0-50ms random jitter
        await new Promise(resolve => setTimeout(resolve, baseDelay + jitter));
    }
    
    if (error) {
        return { success: false, error };
    }
    
    return { success: true, user };
};

/**
 * Timing-safe existence check
 * Normalizes the time taken to check if a resource exists
 * 
 * @param {Function} checkFunction - Async function that returns true/false
 * @param {number} minTimeMs - Minimum time (default: 50ms)
 * @returns {Promise<boolean>}
 */
const timingSafeExistenceCheck = async (checkFunction, minTimeMs = 50) => {
    return ensureMinimumTime(checkFunction, minTimeMs);
};

/**
 * Constant-time string comparison
 * Prevents timing attacks on string comparisons
 * 
 * @param {string} a - First string
 * @param {string} b - Second string
 * @returns {boolean} - True if strings are equal
 */
const constantTimeCompare = (a, b) => {
    if (typeof a !== 'string' || typeof b !== 'string') {
        return false;
    }
    
    // Ensure both strings are same length for comparison
    const bufferA = Buffer.from(a);
    const bufferB = Buffer.from(b);
    
    // If lengths differ, compare against dummy buffer to maintain constant time
    if (bufferA.length !== bufferB.length) {
        const dummy = Buffer.alloc(bufferA.length);
        crypto.timingSafeEqual(bufferA, dummy);
        return false;
    }
    
    try {
        return crypto.timingSafeEqual(bufferA, bufferB);
    } catch (error) {
        return false;
    }
};

/**
 * Middleware to add timing protection to routes
 * Ensures all responses take minimum time
 * 
 * @param {number} minTimeMs - Minimum response time
 * @returns {Function} Express middleware
 */
const timingProtectionMiddleware = (minTimeMs = 100) => {
    return (req, res, next) => {
        const startTime = Date.now();
        
        // Override res.json to add timing protection
        const originalJson = res.json.bind(res);
        res.json = async function(data) {
            const elapsed = Date.now() - startTime;
            
            if (elapsed < minTimeMs) {
                const delay = minTimeMs - elapsed + Math.random() * 30; // Add small jitter
                await new Promise(resolve => setTimeout(resolve, delay));
            }
            
            return originalJson(data);
        };
        
        next();
    };
};

module.exports = {
    addRandomDelay,
    ensureMinimumTime,
    fakeBcryptCompare,
    timingSafeLogin,
    timingSafeExistenceCheck,
    constantTimeCompare,
    timingProtectionMiddleware
};
