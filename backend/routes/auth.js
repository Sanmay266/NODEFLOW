const express = require('express');
const supabase = require('../config/supabase');
const User = require('../models/User');
const { authValidation } = require('../middleware/validation');
const { authLimiter } = require('../middleware/rateLimiter');
const logger = require('../utils/logger');
const auditService = require('../services/AuditService');

const router = express.Router();

// Register new user
router.post('/register', authLimiter, authValidation.register, async (req, res) => {
  try {
    logger.info('Registration attempt', { email: req.body.email });
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Sign up with Supabase Auth
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) {
      logger.error('Supabase registration error', { error: error.message, email });
      return res.status(400).json({ error: error.message });
    }

    if (data.user) {
      // Sync with public.users table
      try {
        // Check if user already exists in public.users
        const existingUser = await User.findById(data.user.id);
        
        let userRole = 'member';

        if (!existingUser) {
          const newUser = await User.create({
            id: data.user.id,
            email: data.user.email,
            password: 'managed_by_supabase_auth', // Placeholder, do not store actual password
            role: 'member'
          });
          userRole = newUser.role;
          logger.info('Synced user to public.users table', { userId: data.user.id });
        } else {
          userRole = existingUser.role;
        }
      } catch (syncError) {
        logger.error('Failed to sync user to public table', { error: syncError.message });
        // Continue, as auth account was created
      }
    }

    logger.info('Registration successful', { email, userId: data.user?.id });

    // Audit log registration
    await auditService.log({
      eventType: 'auth.register',
      userId: data.user?.id,
      userEmail: email,
      resource: 'user',
      resourceId: data.user?.id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });

    // If Supabase returns a session immediately
    if (data.session) {
      let role = 'member';
      try {
        const dbUser = await User.findById(data.user.id);
        if (dbUser) role = dbUser.role;
      } catch (err) {}

      return res.status(201).json({
        message: 'User registered successfully',
        token: data.session.access_token,
        user: { id: data.user.id, email: data.user.email, role },
      });
    }

    // If email confirmation is required
    res.status(201).json({
      message: 'Registration successful. Please check your email for confirmation link.',
      user: { id: data.user.id, email: data.user.email, role: 'member' },
    });

  } catch (error) {
    logger.error('Registration error', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Login user
router.post('/login', authLimiter, authValidation.login, async (req, res) => {
  try {
    logger.info('Login attempt', { email: req.body.email });
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Sign in with Supabase
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      logger.error('Supabase login error', { error: error.message, email });
      return res.status(401).json({ error: error.message });
    }

    let userRole = 'member';

    if (data.user) {
      // Sync with public.users table
      try {
        // Check if user already exists in public.users
        const existingUser = await User.findById(data.user.id);

        if (!existingUser) {
          const newUser = await User.create({
            id: data.user.id,
            email: data.user.email,
            password: 'managed_by_supabase_auth',
            role: 'member'
          });
          userRole = newUser.role;
          logger.info('Synced user to public.users table on login', { userId: data.user.id });
        } else {
          userRole = existingUser.role;
        }
      } catch (syncError) {
        logger.error('Failed to sync user to public table on login', { error: syncError.message });
        // Continue, as auth account login succeeded
      }
    }

    logger.info('Login successful', { email, userId: data.user.id, role: userRole });

    // Audit log successful login
    await auditService.log({
      eventType: 'auth.login',
      userId: data.user.id,
      userEmail: email,
      resource: 'session',
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.json({
      message: 'Login successful',
      token: data.session.access_token,
      user: { id: data.user.id, email: data.user.email, role: userRole },
    });

  } catch (error) {
    logger.error('Login error', { error: error.message });

    // Audit log failed login
    await auditService.log({
      eventType: 'auth.failed',
      userEmail: req.body.email,
      resource: 'session',
      ip: req.ip,
      userAgent: req.get('user-agent'),
      success: false,
      errorMessage: error.message,
    });

    res.status(500).json({ error: 'Internal server error' });
  }
});

// Logout user
router.post('/logout', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];

    if (token) {
      await supabase.auth.signOut();

      // Audit log logout
      await auditService.log({
        eventType: 'auth.logout',
        resource: 'session',
        ip: req.ip,
        userAgent: req.get('user-agent'),
      });
    }

    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    logger.error('Logout error', { error: error.message });
    res.status(500).json({ error: 'Logout failed' });
  }
});

module.exports = router;