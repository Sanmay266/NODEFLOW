const jwt = require('jsonwebtoken');
const { JWT_CONFIG } = require('../config');

// Generate JWT token
const generateToken = (payload) => {
  return jwt.sign(payload, JWT_CONFIG.secret, { expiresIn: JWT_CONFIG.expiresIn });
};

// Verify JWT token
const verifyToken = (token) => {
  return new Promise((resolve, reject) => {
    jwt.verify(token, JWT_CONFIG.secret, (err, decoded) => {
      if (err) {
        reject(err);
      } else {
        resolve(decoded);
      }
    });
  });
};

// Extract token from request headers
const extractToken = (req) => {
  const authHeader = req.headers['authorization'];
  return authHeader && authHeader.split(' ')[1];
};

module.exports = {
  generateToken,
  verifyToken,
  extractToken,
};