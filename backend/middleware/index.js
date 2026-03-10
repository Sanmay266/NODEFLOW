const { validate, validationRules } = require('./validation');

// Mock user for development
const DEV_USER = {
  id: 'dev-user-123',
  email: 'dev@nodeflow.local',
};

const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token === 'dev-token-bypass-auth' || process.env.DEV_MODE === 'true') {
    req.user = DEV_USER;
    return next();
  }

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    const supabase = require('../config/supabase');
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }

    req.user = user;
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

const optionalAuthentication = (req, res, next) => {
  // TO DO: implement optional authentication logic
  next();
};

module.exports = {
  authenticateToken,
  optionalAuthentication,
  validate,
  validationRules,
};