require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { createClient } = require('@supabase/supabase-js');

/**
 * Supabase Client Configuration
 * Uses API keys instead of direct database connection
 */

// Validate environment variables
if (!process.env.SUPABASE_URL) {
    throw new Error('SUPABASE_URL is required in .env file');
}

// Support both SUPABASE_SERVICE_ROLE_KEY (preferred) and SUPABASE_KEY (legacy)
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;
if (!supabaseKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY or SUPABASE_KEY is required in .env file');
}

// Custom fetch with timeout (Fail fast on network issues)
// Uses process.env.SUPABASE_TIMEOUT or defaults to 15000ms
const fetchWithTimeout = async (url, options = {}) => {
    // Determine which fetch to use (global or required)
    // Note: in recent Node.js, fetch is global. If not, we might need 'node-fetch'
    // but usually supabase-js handles this if we don't override global.fetch.
    // Since we ARE overriding execution, we must provide the fetch function.
    const fetchFn = global.fetch || require('node-fetch');

    const timeoutMs = parseInt(process.env.SUPABASE_TIMEOUT || '15000');
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetchFn(url, {
            ...options,
            signal: controller.signal,
        });
        clearTimeout(id);
        return response;
    } catch (error) {
        clearTimeout(id);
        if (error.name === 'AbortError') {
            throw new Error(`Request timed out after ${timeoutMs}ms`);
        }
        throw error;
    }
};

// Helper to create client with timeout
const createClientWithTimeout = (url, key, options = {}) => {
    return createClient(url, key, {
        ...options,
        global: {
            ...options.global,
            fetch: fetchWithTimeout,
        },
    });
};

// Create Supabase client
const supabase = createClientWithTimeout(
    process.env.SUPABASE_URL,
    supabaseKey,
    {
        auth: {
            persistSession: false, // Server-side, no session persistence needed
            autoRefreshToken: false,
        },
    },
);

console.log('✅ Supabase client initialized');

/**
 * Initialize database tables
 */
async function initializeTables() {
    try {
        // Check if tables exist by trying to query them
        const { error } = await supabase.from('users').select('id').limit(1);

        if (error && error.code === '42P01') {
            // Table doesn't exist - need to create via SQL
            console.log('⚠️  Tables not found. Please run the SQL schema in Supabase SQL Editor.');
            console.log('   Go to: Supabase Dashboard → SQL Editor → New Query');
            console.log('   Run the schema from: backend/config/supabase_schema.sql');
        } else if (error) {
            console.error('Error checking tables:', error.message);
        } else {
            console.log('✅ Database tables verified');
        }
    } catch (error) {
        console.error('Error initializing tables:', error.message);
    }
}

// Initialize on module load ONLY if not in offline mode and explicitly requested
// For now, we export the function to be called by the server on startup
// initializeTables();

module.exports = supabase;
module.exports.createClientWithTimeout = createClientWithTimeout;
module.exports.initializeTables = initializeTables;
