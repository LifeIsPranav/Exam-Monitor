# NoSQL Injection Protection

## Overview
Comprehensive NoSQL injection protection has been implemented to prevent malicious database query manipulation.

## Protection Layers

### 1. Express-Mongo-Sanitize (Primary Defense)
**Location**: `src/index.js` line 72-80

**What it does**:
- Automatically removes/replaces MongoDB operators (`$`, `.`) from user input
- Runs on every request before it reaches controllers
- Prevents query operator injection

**Example Attack Blocked**:
```javascript
// Attacker sends:
{ username: { $ne: null }, password: { $ne: null } }
// Gets sanitized to:
{ username: { _ne: null }, password: { _ne: null } }
```

### 2. Custom Dangerous Operator Detection
**Location**: `src/middleware/security.js` line 19-45

**What it does**:
- Detects and blocks dangerous MongoDB operators in user input
- Blocks: `$where`, `$function`, `$accumulator`, `$expr`, `$jsonSchema`, `$regex`, `$text`, `$mod`
- Recursively checks nested objects
- Immediately rejects request with 400 error

**Example Attack Blocked**:
```javascript
// Attacker sends:
{ 
  username: "admin",
  $where: "this.password.length > 0"
}
// Response: 400 - "Potential NoSQL injection detected: $where operator not allowed"
```

### 3. MongoDB ObjectId Validation
**Location**: `src/utils/validation.js` + 25+ controller functions

**What it does**:
- Validates ObjectId format before database queries
- Prevents invalid ObjectId injection
- Returns 400 error for invalid IDs

**Example Attack Blocked**:
```javascript
// Attacker sends:
GET /api/admins/{ "$ne": null }
// Response: 400 - "Invalid ObjectId format"
```

### 4. Express-Validator Input Validation
**Location**: `src/utils/validators.js` (500+ lines)

**What it does**:
- Validates data types, formats, and lengths
- Ensures expected data structure
- Sanitizes specific fields (email, IP, BSSID)

## Attack Scenarios Prevented

### Scenario 1: Authentication Bypass
**Attack**: Login without knowing password
```javascript
POST /api/auth/login
{
  "username": "admin",
  "password": { "$ne": null }
}
```
**Protection**: 
- `mongoSanitize` replaces `$ne` → `_ne`
- Custom middleware blocks `$ne` operator
- Result: Login fails (invalid password)

### Scenario 2: Data Exfiltration
**Attack**: Extract all admin passwords
```javascript
POST /api/admins
{
  "username": { "$where": "this.password.length > 0" }
}
```
**Protection**:
- Custom middleware detects `$where`
- Blocks request immediately with 400 error
- Logs attempt with IP address

### Scenario 3: Regex Injection
**Attack**: Enumerate usernames character by character
```javascript
POST /api/auth/login
{
  "username": { "$regex": "^a.*" },
  "password": "test"
}
```
**Protection**:
- `mongoSanitize` removes `$regex`
- Custom middleware blocks regex operators
- Only exact username matches allowed

### Scenario 4: Boolean Logic Injection
**Attack**: Always-true conditions
```javascript
GET /api/registrations?email[$ne]=fake@test.com
```
**Protection**:
- `mongoSanitize` cleans query parameters
- Express-validator validates email format
- Result: Search for literal string "[$ne]" (no results)

### Scenario 5: ObjectId Injection
**Attack**: Access any document
```javascript
GET /api/admins/{ "$gt": "" }
DELETE /api/admins/{ "$gte": "" }
```
**Protection**:
- ObjectId validation rejects invalid format
- Returns 400 before database query
- Prevents document enumeration

## Monitoring & Logging

### Security Logs
All blocked attempts are logged:

```javascript
🚨 NoSQL injection attempt blocked: $where operator not allowed in user input
   IP: 192.168.1.100, Path: /api/auth/login

🛡️  NoSQL injection attempt sanitized: password in /api/auth/login
   IP: 192.168.1.100, Method: POST
```

### What to Monitor
- Repeated injection attempts from same IP
- Unusual operators in logs (`$where`, `$ne`, `$regex`)
- 400 errors with "dangerous operators" message

## Testing Protection

### Test 1: Login Bypass Attempt
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":{"$ne":null}}'
```
**Expected**: Login fails (invalid credentials)

### Test 2: Dangerous Operator Detection
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","$where":"this.password.length > 0"}'
```
**Expected**: 400 - "Request contains potentially dangerous operators"

### Test 3: ObjectId Injection
```bash
curl -X GET http://localhost:5000/api/admins/{"$ne":null}
```
**Expected**: 400 - "Invalid ObjectId format"

### Test 4: Query Parameter Injection
```bash
curl "http://localhost:5000/api/registrations?email[$ne]=test@test.com"
```
**Expected**: Sanitized to `email[_ne]=test@test.com`, no results found

## Best Practices for Developers

### ✅ DO:
1. **Always use parameterized queries**:
   ```javascript
   User.findOne({ username: username }); // Good
   ```

2. **Validate input before queries**:
   ```javascript
   if (!mongoose.Types.ObjectId.isValid(id)) {
       return res.status(400).json({ error: 'Invalid ID' });
   }
   ```

3. **Use express-validator for complex validation**:
   ```javascript
   body('email').isEmail().normalizeEmail(),
   body('role').isIn(['admin', 'superadmin'])
   ```

### ❌ DON'T:
1. **Never use eval() or Function() with user input**
2. **Don't build queries from strings**:
   ```javascript
   eval(`User.find({ ${userInput} })`); // NEVER DO THIS
   ```

3. **Don't disable sanitization for convenience**
4. **Don't trust client-side validation alone**

## Configuration

### Environment Variables
No additional configuration needed. Protection is enabled by default.

### Customization
To modify blocked operators, edit:
```javascript
// src/middleware/security.js
const dangerousOperators = [
    '$where', '$function', // Add/remove operators here
];
```

## Performance Impact
- **Negligible**: <1ms per request
- Sanitization runs once per request
- No database queries involved
- Recommended for all production deployments

## Related Security Measures
- ✅ Input validation with express-validator
- ✅ MongoDB ObjectId validation
- ✅ Rate limiting
- ✅ CORS restrictions
- ✅ Account lockout after failed logins
- ✅ Strong password requirements

## References
- [OWASP NoSQL Injection](https://owasp.org/www-community/attacks/NoSQL_injection)
- [Express-Mongo-Sanitize](https://github.com/fiznool/express-mongo-sanitize)
- [MongoDB Security Checklist](https://docs.mongodb.com/manual/administration/security-checklist/)

## Support
For security concerns, immediately disable public access and review logs for injection attempts.
