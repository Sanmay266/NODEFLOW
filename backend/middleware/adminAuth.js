const User = require('../models/User');

const requireAdmin = async (req, res, next) => {
    try {
        const userId = req.user.id;
        const user = await User.findById(userId);

        if (!user) {
            return res.status(401).json({ error: 'User not found' });
        }

        // Check if role is admin or owner
        if (user.role !== 'admin' && user.role !== 'owner') {
            return res.status(403).json({ error: 'Access denied: Admin privileges required' });
        }

        // Attach full user object to request for convenience
        req.currentUser = user;
        next();
    } catch (error) {
        console.error('Admin auth error:', error);
        res.status(500).json({ error: 'Internal server error during authorization' });
    }
};

module.exports = { requireAdmin };
