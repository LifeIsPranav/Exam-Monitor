/**
 * Frontend Security Utilities
 * Input validation and sanitization
 */

// Input sanitization to prevent XSS
export const sanitizeInput = (input) => {
  if (typeof input !== 'string') return input;
  
  return input
    .replace(/[<>"']/g, '') // Remove potential HTML/script chars
    .trim()
    .substring(0, 1000); // Limit length
};

// Validate email format
export const isValidEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email) && email.length <= 255;
};

// Validate roll number format (alphanumeric, max 20 chars)
export const isValidRollNumber = (rollNumber) => {
  const rollRegex = /^[a-zA-Z0-9]+$/;
  return rollRegex.test(rollNumber) && rollNumber.length <= 20;
};

// Prevent console access to sensitive functions (basic obfuscation)
if (typeof window !== 'undefined' && process.env.NODE_ENV === 'production') {
  // Clear console in production
  const noop = () => {};
  ['log', 'warn', 'error', 'info', 'debug'].forEach(method => {
    console[method] = noop;
  });
  
  // Disable right-click context menu
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  
  // Disable F12, Ctrl+Shift+I, Ctrl+U
  document.addEventListener('keydown', (e) => {
    if (e.key === 'F12' || 
        (e.ctrlKey && e.shiftKey && e.key === 'I') ||
        (e.ctrlKey && e.key === 'u')) {
      e.preventDefault();
      return false;
    }
  });
  
  // Detect DevTools opening (basic detection)
  let devtools = { open: false, orientation: null };
  setInterval(() => {
    if (window.outerHeight - window.innerHeight > 200) {
      if (!devtools.open) {
        devtools.open = true;
        // Optionally redirect or clear sensitive data
        window.location.reload();
      }
    } else {
      devtools.open = false;
    }
  }, 1000);
}

// Secure token storage (use sessionStorage in production for auto-logout on browser close)
export const secureStorage = {
  setItem: (key, value) => {
    try {
      if (process.env.NODE_ENV === 'production') {
        sessionStorage.setItem(key, value);
      } else {
        localStorage.setItem(key, value);
      }
    } catch (e) {
      console.warn('Storage not available');
    }
  },
  
  getItem: (key) => {
    try {
      return process.env.NODE_ENV === 'production' 
        ? sessionStorage.getItem(key)
        : localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  },
  
  removeItem: (key) => {
    try {
      if (process.env.NODE_ENV === 'production') {
        sessionStorage.removeItem(key);
      }
      localStorage.removeItem(key);
    } catch (e) {
      // Silent fail
    }
  }
};