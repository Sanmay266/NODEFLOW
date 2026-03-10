#!/usr/bin/env node

/**
 * Apply Supabase Security Fixes
 * 
 * This script applies all security fixes to your Supabase database:
 * - Enables Row Level Security (RLS) on all tables
 * - Creates RLS policies for data isolation
 * - Fixes function search_path warnings
 * 
 * Usage: node backend/scripts/apply-supabase-security-fixes.js
 */

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

// Validate environment variables
if (!process.env.SUPABASE_URL) {
  log('❌ Error: SUPABASE_URL is required in .env file', 'red');
  process.exit(1);
}

if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
  log('❌ Error: SUPABASE_SERVICE_ROLE_KEY is required in .env file', 'red');
  log('   Note: You need the SERVICE ROLE key, not the anon key!', 'yellow');
  log('   Find it in: Supabase Dashboard → Settings → API → service_role key', 'yellow');
  process.exit(1);
}

// Create Supabase client with service role key (bypasses RLS)
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  },
);

log('\n🔧 Supabase Security Fixes Installer\n', 'cyan');

// Read the SQL file
const sqlFilePath = path.join(__dirname, '../config/supabase_security_fixes.sql');

if (!fs.existsSync(sqlFilePath)) {
  log(`❌ Error: SQL file not found at ${sqlFilePath}`, 'red');
  process.exit(1);
}

const sqlContent = fs.readFileSync(sqlFilePath, 'utf8');

// Split SQL into individual statements
const statements = sqlContent
  .split(';')
  .map(s => s.trim())
  .filter(s => s.length > 0 && !s.startsWith('--') && !s.match(/^\/\*/));

log(`📄 Found ${statements.length} SQL statements to execute\n`, 'blue');

async function applySQLStatement(sql, index) {
  try {
    // Use rpc to execute SQL (requires execute_sql function to exist)
    const { error } = await supabase.rpc('execute_sql', {
      sql_query: sql + ';',
    });

    if (error) {
      // Some errors are expected (like "policy already exists")
      if (error.message.includes('already exists') || 
          error.message.includes('duplicate')) {
        log(`⚠️  Statement ${index + 1}: Already exists (skipping)`, 'yellow');
        return { success: true, skipped: true };
      }
      throw error;
    }

    log(`✅ Statement ${index + 1}: Success`, 'green');
    return { success: true, skipped: false };
  } catch (error) {
    log(`❌ Statement ${index + 1}: Failed - ${error.message}`, 'red');
    return { success: false, error: error.message };
  }
}

async function applyFixes() {
  log('Starting to apply security fixes...\n', 'cyan');

  let successCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  for (let i = 0; i < statements.length; i++) {
    const statement = statements[i];
    
    // Skip comments and empty statements
    if (statement.startsWith('--') || statement.trim().length === 0) {
      continue;
    }

    const result = await applySQLStatement(statement, i);
    
    if (result.success) {
      if (result.skipped) {
        skippedCount++;
      } else {
        successCount++;
      }
    } else {
      failedCount++;
    }

    // Small delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  log('\n' + '='.repeat(50), 'cyan');
  log('📊 Summary:', 'cyan');
  log(`   ✅ Successful: ${successCount}`, 'green');
  log(`   ⚠️  Skipped: ${skippedCount}`, 'yellow');
  log(`   ❌ Failed: ${failedCount}`, failedCount > 0 ? 'red' : 'green');
  log('='.repeat(50) + '\n', 'cyan');

  if (failedCount === 0) {
    log('🎉 All security fixes applied successfully!', 'green');
    log('\n📋 Next Steps:', 'cyan');
    log('   1. Enable Leaked Password Protection in Supabase Dashboard:', 'blue');
    log('      Authentication → Settings → Password Protection → Toggle ON', 'blue');
    log('   2. Verify RLS is enabled: Check Supabase Dashboard → Database → Tables', 'blue');
    log('   3. Test your application to ensure everything works', 'blue');
  } else {
    log('⚠️  Some fixes failed. Please check the errors above.', 'yellow');
    log('   You may need to apply some fixes manually in the SQL Editor.', 'yellow');
  }
}

// Run the fixes
applyFixes().catch(error => {
  log(`\n❌ Fatal error: ${error.message}`, 'red');
  process.exit(1);
});
