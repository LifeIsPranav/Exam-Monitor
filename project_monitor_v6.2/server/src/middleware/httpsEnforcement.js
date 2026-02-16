/**
 * HTTPS Enforcement Middleware
 * 
 * Enforces HTTPS in production environment only.
 * Development on localhost remains unaffected.
 */

const helmet = require('helmet');

/**
 * Redirect HTTP to HTTPS in production
 */
const httpsRedirect = (req, res, next) => {
    // Only enforce in production
    if (process.env.NODE_ENV !== 'production') {
        return next();
    }

    // Check if request is already HTTPS
    if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
        return next();
    }

    // Redirect HTTP to HTTPS
    const httpsUrl = `https://${req.headers.host}${req.url}`;
    console.log(`Redirecting HTTP to HTTPS: ${httpsUrl}`);
    res.redirect(301, httpsUrl);
};

/**
 * Configure Helmet security headers
 * HSTS only enabled in production
 */
const configureHelmet = () => {
    const isProduction = process.env.NODE_ENV === 'production';

    return helmet({
        // HTTP Strict Transport Security (HSTS)
        hsts: isProduction ? {
            maxAge: 31536000, // 1 year in seconds
            includeSubDomains: true,
            preload: true
        } : false, // Disabled in development

        // Content Security Policy
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
                scriptSrc: ["'self'"],
                imgSrc: ["'self'", 'data:', 'https:'],
                connectSrc: ["'self'"],
                fontSrc: ["'self'", 'https://fonts.gstatic.com'],
                objectSrc: ["'none'"],
                mediaSrc: ["'self'"],
                frameSrc: ["'none'"],
            },
        },

        // X-Content-Type-Options: nosniff
        noSniff: true,

        // X-Frame-Options: DENY (prevent clickjacking)
        frameguard: {
            action: 'deny'
        },

        // X-XSS-Protection: 0 (modern browsers use CSP instead)
        xssFilter: false,

        // Referrer-Policy
        referrerPolicy: {
            policy: 'strict-origin-when-cross-origin'
        },

        // Remove X-Powered-By header
        hidePoweredBy: true,

        // X-DNS-Prefetch-Control
        dnsPrefetchControl: {
            allow: false
        },

        // X-Download-Options: noopen
        ieNoOpen: true,

        // Permissions-Policy (formerly Feature-Policy)
        permittedCrossDomainPolicies: {
            permittedPolicies: 'none'
        }
    });
};

/**
 * Log HTTPS enforcement status on startup
 */
const logHTTPSStatus = () => {
    const isProduction = process.env.NODE_ENV === 'production';
    
    if (isProduction) {
        console.log('✓ HTTPS enforcement enabled (production mode)');
        console.log('  - HTTP redirects to HTTPS');
        console.log('  - HSTS enabled (1 year)');
        console.log('  - Security headers active');
    } else {
        console.log('✓ HTTPS enforcement disabled (development mode)');
        console.log('  - HTTP allowed on localhost');
        console.log('  - HSTS disabled');
        console.log('  - Basic security headers active');
    }
};

module.exports = {
    httpsRedirect,
    configureHelmet,
    logHTTPSStatus
};
