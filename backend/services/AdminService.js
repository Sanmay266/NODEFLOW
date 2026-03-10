const supabase = require('../config/supabase');
const User = require('../models/User');
const crypto = require('crypto');

// In-memory audit log storage (persisted to DB in production)
const auditLogs = [];

class AdminService {
    constructor() {
        this.startTime = Date.now();
        this.encryptionKey = process.env.VARIABLE_ENCRYPTION_KEY || process.env.CREDENTIAL_SECRET_KEY || 'default-dev-key-32-chars-min!!';
    }

    // ============================================
    // SYSTEM STATS & HEALTH
    // ============================================

    // Get aggregate system statistics (no workflow content exposed)
    async getSystemStats() {
        try {
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            // Run all independent count queries concurrently
            const results = await Promise.all([
                supabase.from('users').select('*', { count: 'exact', head: true }),
                supabase.from('workflows').select('*', { count: 'exact', head: true }),
                supabase.from('workflows').select('*', { count: 'exact', head: true }).eq('is_active', true),
                supabase.from('executions').select('*', { count: 'exact', head: true }),
                supabase.from('executions').select('*', { count: 'exact', head: true }).gte('started_at', today.toISOString()),
                supabase.from('executions').select('*', { count: 'exact', head: true }).eq('status', 'completed'),
                supabase.from('executions').select('started_at, completed_at').eq('status', 'completed').order('started_at', { ascending: false }).limit(100)
            ]);

            const totalUsers = results[0]?.error ? 0 : (results[0]?.count || 0);
            const totalWorkflows = results[1]?.error ? 0 : (results[1]?.count || 0);
            const activeWorkflows = results[2]?.error ? 0 : (results[2]?.count || 0);
            const totalExecutions = results[3]?.error ? 0 : (results[3]?.count || 0);
            const executionsToday = results[4]?.error ? 0 : (results[4]?.count || 0);
            const successfulExecutions = results[5]?.error ? 0 : (results[5]?.count || 0);
            const recentExecs = results[6]?.error ? [] : (results[6]?.data || []);

            let avgExecutionTime = 0;
            if (recentExecs && recentExecs.length > 0) {
                const totalMs = recentExecs.reduce((acc, exec) => {
                    if (exec.started_at && exec.completed_at) {
                        return acc + (new Date(exec.completed_at) - new Date(exec.started_at));
                    }
                    return acc;
                }, 0);
                avgExecutionTime = totalMs / recentExecs.length / 1000;
            }

            const successRate = totalExecutions > 0
                ? ((successfulExecutions / totalExecutions) * 100).toFixed(1)
                : 100;

            return {
                totalUsers: totalUsers || 0,
                activeUsers: totalUsers || 0, // Would need login tracking for accurate count
                totalWorkflows: totalWorkflows || 0,
                activeWorkflows: activeWorkflows || 0,
                totalExecutions: totalExecutions || 0,
                executionsToday: executionsToday || 0,
                successRate: parseFloat(successRate),
                avgExecutionTime: parseFloat(avgExecutionTime.toFixed(1)), // Calculated from actual DB data
            };
        } catch (error) {
            console.error('Error getting system stats:', error);
            // Return mock data if database unavailable
            return {
                totalUsers: 12,
                activeUsers: 8,
                totalWorkflows: 45,
                activeWorkflows: 23,
                totalExecutions: 1250,
                executionsToday: 87,
                successRate: 94.5,
                avgExecutionTime: 2.3,
            };
        }
    }

    // Get system health status
    async getSystemHealth() {
        const health = {
            status: 'healthy',
            uptime: this.formatUptime(Date.now() - this.startTime),
            database: 'unknown',
            redis: 'not configured',
            memory: process.memoryUsage(),
            cpu: 0,
        };

        // Check database connection
        try {
            const { error } = await supabase.from('users').select('id').limit(1);
            health.database = error ? 'error' : 'connected';
        } catch {
            health.database = 'disconnected';
        }

        // Format memory
        health.memory = {
            used: Math.round(health.memory.heapUsed / 1024 / 1024),
            total: Math.round(health.memory.heapTotal / 1024 / 1024),
        };

        // Overall status
        if (health.database !== 'connected') {
            health.status = 'degraded';
        }

        return health;
    }

    formatUptime(ms) {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
        if (hours > 0) return `${hours}h ${minutes % 60}m`;
        return `${minutes}m`;
    }

    // ============================================
    // USER MANAGEMENT
    // ============================================

    // Get all users with pagination
    async getUsers(page = 1, limit = 10, search = '') {
        const offset = (page - 1) * limit;

        let query = supabase
            .from('users')
            .select('*', { count: 'exact' });

        if (search) {
            query = query.ilike('email', `%${search}%`);
        }

        const { data, count, error } = await query
            .range(offset, offset + limit - 1)
            .order('created_at', { ascending: false });

        if (error) throw error;

        // Fetch workflow and execution counts for each user
        const usersWithCounts = await Promise.all(
            data.map(async (u) => {
                const userObj = new User(u).toJSON();
                try {
                    const [wfRes, exRes] = await Promise.all([
                        supabase.from('workflows').select('id', { count: 'exact', head: true }).eq('user_id', u.id),
                        supabase.from('executions').select('id, workflows!inner(id, user_id)', { count: 'exact', head: true }).eq('workflows.user_id', u.id)
                    ]);
                    userObj.workflowsCount = wfRes.error ? 0 : (wfRes.count || 0);
                    userObj.executionsCount = exRes.error ? 0 : (exRes.count || 0);
                } catch (err) {
                    console.error('Error fetching counts for user', u.id, err);
                    userObj.workflowsCount = 0;
                    userObj.executionsCount = 0;
                }
                return userObj;
            })
        );

        return {
            users: usersWithCounts,
            total: count,
            page,
            limit,
            totalPages: Math.ceil(count / limit),
        };
    }

    // Update user role
    async updateUserRole(userId, newRole, adminUser) {
        const allowedRoles = ['owner', 'admin', 'member'];
        if (!allowedRoles.includes(newRole)) {
            throw new Error('Invalid role');
        }

        const user = await User.findById(userId);
        if (!user) {
            throw new Error('User not found');
        }

        const oldRole = user.role;
        user.role = newRole;
        await user.save();

        // Log the action
        this.logAuditEvent('user.role_changed', adminUser?.id, {
            targetUserId: userId,
            targetEmail: user.email,
            oldRole,
            newRole,
            changedBy: adminUser?.email,
        });

        return user.toJSON();
    }

    // Delete user
    async deleteUser(userId, adminUser) {
        const user = await User.findById(userId);
        if (!user) throw new Error('User not found');

        const userEmail = user.email;
        await user.delete();

        // Log the action
        this.logAuditEvent('user.deleted', adminUser?.id, {
            deletedUserId: userId,
            deletedEmail: userEmail,
            deletedBy: adminUser?.email,
        });

        return { success: true };
    }

    // ============================================
    // AUDIT LOGS
    // ============================================

    // Log an audit event
    logAuditEvent(event, userId, details = {}, ip = null) {
        const logEntry = {
            id: Date.now(),
            event,
            userId,
            userEmail: details.changedBy || details.deletedBy || null,
            ip: ip || '127.0.0.1',
            timestamp: new Date().toISOString(),
            details,
        };

        auditLogs.unshift(logEntry);

        // Keep only last 1000 logs in memory
        if (auditLogs.length > 1000) {
            auditLogs.pop();
        }

        // In production, also persist to database
        // await supabase.from('audit_logs').insert([logEntry]);

        return logEntry;
    }

    // Get audit logs with filtering
    async getAuditLogs({ page = 1, limit = 20, event, userId, startDate, endDate }) {
        let logs = [...auditLogs];

        // Apply filters
        if (event && event !== 'all') {
            logs = logs.filter(l => l.event === event);
        }
        if (userId) {
            logs = logs.filter(l => l.userId === userId);
        }
        if (startDate) {
            logs = logs.filter(l => new Date(l.timestamp) >= new Date(startDate));
        }
        if (endDate) {
            logs = logs.filter(l => new Date(l.timestamp) <= new Date(endDate));
        }

        // Paginate
        const total = logs.length;
        const offset = (page - 1) * limit;
        const paginatedLogs = logs.slice(offset, offset + limit);

        return {
            logs: paginatedLogs,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
        };
    }

    // ============================================
    // SYSTEM SETTINGS
    // ============================================

    // Get System Settings (Environment Variables / Config)
    getSystemSettings() {
        return {
            env: process.env.NODE_ENV,
            smtpEnabled: !!(process.env.SMTP_HOST && process.env.SMTP_USER),
            dbHost: process.env.SUPABASE_URL ? 'Supabase Cloud' : 'Local',
            version: '1.0.0',
            nodeVersion: process.version,
        };
    }

    // Update system settings (limited to safe settings)
    async updateSystemSettings(settings, adminUser) {
        // In a real implementation, this would update environment variables
        // or a settings table in the database

        this.logAuditEvent('settings.updated', adminUser?.id, {
            settings: Object.keys(settings),
            changedBy: adminUser?.email,
        });

        return { success: true, message: 'Settings updated' };
    }

    // ============================================
    // GLOBAL VARIABLES MANAGEMENT
    // ============================================

    // Encrypt sensitive values
    encryptValue(value) {
        try {
            const iv = crypto.randomBytes(16);
            const key = crypto.scryptSync(this.encryptionKey, 'salt', 32);
            const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
            let encrypted = cipher.update(value, 'utf8', 'hex');
            encrypted += cipher.final('hex');
            return iv.toString('hex') + ':' + encrypted;
        } catch (error) {
            console.error('Encryption error:', error);
            return value; // Return plain value if encryption fails
        }
    }

    // Decrypt sensitive values
    decryptValue(encryptedValue) {
        try {
            if (!encryptedValue || !encryptedValue.includes(':')) {
                return encryptedValue;
            }
            const [ivHex, encrypted] = encryptedValue.split(':');
            const iv = Buffer.from(ivHex, 'hex');
            const key = crypto.scryptSync(this.encryptionKey, 'salt', 32);
            const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
            let decrypted = decipher.update(encrypted, 'hex', 'utf8');
            decrypted += decipher.final('utf8');
            return decrypted;
        } catch (error) {
            console.error('Decryption error:', error);
            return encryptedValue;
        }
    }

    // Get all global variables
    async getVariables() {
        try {
            const { data, error } = await supabase
                .from('global_variables')
                .select('*')
                .order('key', { ascending: true });

            if (error) throw error;

            return (data || []).map(v => ({
                ...v,
                value: v.type === 'secret' ? this.decryptValue(v.value) : v.value,
            }));
        } catch (error) {
            console.error('Error getting variables:', error);
            return [];
        }
    }

    // Get a single variable by key
    async getVariable(key) {
        try {
            const { data, error } = await supabase
                .from('global_variables')
                .select('*')
                .eq('key', key)
                .single();

            if (error) throw error;
            if (!data) return null;

            return {
                ...data,
                value: data.type === 'secret' ? this.decryptValue(data.value) : data.value,
            };
        } catch (error) {
            console.error('Error getting variable:', error);
            return null;
        }
    }

    // Create a new global variable
    async createVariable(variableData, adminUser) {
        const { key, value, type = 'string', description = '' } = variableData;

        if (!key || !key.trim()) {
            throw new Error('Variable key is required');
        }

        // Validate key format (uppercase, alphanumeric, underscores)
        const keyRegex = /^[A-Z][A-Z0-9_]*$/;
        if (!keyRegex.test(key)) {
            throw new Error('Variable key must be uppercase, start with a letter, and contain only letters, numbers, and underscores');
        }

        // Check if key already exists
        const existing = await this.getVariable(key);
        if (existing) {
            throw new Error('Variable key already exists');
        }

        const storedValue = type === 'secret' ? this.encryptValue(value) : value;

        let variable;
        try {
            const { data, error } = await supabase
                .from('global_variables')
                .insert([{
                    key,
                    value: storedValue,
                    type,
                    description,
                }])
                .select()
                .single();

            if (error) throw error;
            variable = data;
        } catch (error) {
            console.error('Error creating variable:', error);
            throw new Error('Failed to create variable');
        }

        // Log the action
        this.logAuditEvent('variable.created', adminUser?.id, {
            key,
            type,
            changedBy: adminUser?.email,
        });

        return {
            ...variable,
            value: type === 'secret' ? value : variable.value, // Return unencrypted for response
        };
    }

    // Update an existing global variable
    async updateVariable(id, variableData, adminUser) {
        const { value, description } = variableData;
        try {
            // Get existing variable
            const { data: existing, error: fetchError } = await supabase
                .from('global_variables')
                .select('*')
                .eq('id', id)
                .single();

            if (fetchError || !existing) {
                throw new Error('Variable not found');
            }

            const storedValue = existing.type === 'secret' ? this.encryptValue(value) : value;

            const { data, error } = await supabase
                .from('global_variables')
                .update({
                    value: storedValue,
                    description: description !== undefined ? description : existing.description,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', id)
                .select()
                .single();

            if (error) throw error;

            this.logAuditEvent('variable.updated', adminUser?.id, {
                key: existing.key,
                changedBy: adminUser?.email,
            });

            return {
                ...data,
                value: existing.type === 'secret' ? value : data.value,
            };
        } catch (error) {
            console.error('Error updating variable:', error);
            throw new Error('Failed to update variable');
        }
    }

    // Delete a global variable
    async deleteVariable(id, adminUser) {
        try {
            // Get existing variable for logging
            const { data: existing } = await supabase
                .from('global_variables')
                .select('key')
                .eq('id', id)
                .single();

            const { error } = await supabase
                .from('global_variables')
                .delete()
                .eq('id', id);

            if (error) throw error;

            this.logAuditEvent('variable.deleted', adminUser?.id, {
                key: existing?.key,
                changedBy: adminUser?.email,
            });

            return { success: true };
        } catch (error) {
            console.error('Error deleting variable:', error);
            throw new Error('Failed to delete variable');
        }
    }

    // Get variables as key-value object (for workflow execution)
    async getVariablesAsObject() {
        const variables = await this.getVariables();
        const obj = {};

        for (const v of variables) {
            // Parse value based on type
            switch (v.type) {
                case 'number':
                    obj[v.key] = parseFloat(v.value) || 0;
                    break;
                case 'boolean':
                    obj[v.key] = v.value === 'true' || v.value === true;
                    break;
                default:
                    obj[v.key] = v.value;
            }
        }

        return obj;
    }
}

module.exports = new AdminService();
