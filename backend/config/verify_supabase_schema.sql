-- ============================================================================
-- Supabase Schema Verification Script
-- Run this in Supabase SQL Editor to verify your entire database setup
-- ============================================================================

-- ============================================================================
-- 1. LIST ALL TABLES
-- ============================================================================
SELECT 
    '=== ALL TABLES ===' as section,
    tablename as table_name,
    rowsecurity as rls_enabled,
    CASE 
        WHEN rowsecurity THEN '✅ Secured'
        ELSE '❌ NOT SECURED'
    END as security_status
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- ============================================================================
-- 2. TABLE COLUMNS AND DATA TYPES
-- ============================================================================
SELECT 
    '=== TABLE STRUCTURE ===' as section,
    table_name,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;

-- ============================================================================
-- 3. FOREIGN KEY RELATIONSHIPS
-- ============================================================================
SELECT 
    '=== FOREIGN KEY RELATIONSHIPS ===' as section,
    tc.table_name as from_table,
    kcu.column_name as from_column,
    ccu.table_name as to_table,
    ccu.column_name as to_column,
    rc.delete_rule as on_delete
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
JOIN information_schema.referential_constraints AS rc
    ON rc.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
    AND tc.table_schema = 'public'
ORDER BY tc.table_name, kcu.column_name;

-- ============================================================================
-- 4. INDEXES
-- ============================================================================
SELECT 
    '=== INDEXES ===' as section,
    tablename as table_name,
    indexname as index_name,
    indexdef as definition
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

-- ============================================================================
-- 5. ROW LEVEL SECURITY POLICIES
-- ============================================================================
SELECT 
    '=== RLS POLICIES ===' as section,
    schemaname,
    tablename as table_name,
    policyname as policy_name,
    permissive,
    roles,
    cmd as command,
    qual as using_expression,
    with_check as with_check_expression
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- ============================================================================
-- 6. FUNCTIONS
-- ============================================================================
SELECT 
    '=== FUNCTIONS ===' as section,
    routine_name as function_name,
    routine_type as type,
    data_type as return_type,
    security_type,
    CASE 
        WHEN routine_definition LIKE '%search_path%' THEN '✅ Secured'
        ELSE '⚠️ No search_path'
    END as search_path_status
FROM information_schema.routines
WHERE routine_schema = 'public'
ORDER BY routine_name;

-- ============================================================================
-- 7. TRIGGERS
-- ============================================================================
SELECT 
    '=== TRIGGERS ===' as section,
    event_object_table as table_name,
    trigger_name,
    event_manipulation as event,
    action_timing as timing,
    action_statement as action
FROM information_schema.triggers
WHERE trigger_schema = 'public'
ORDER BY event_object_table, trigger_name;

-- ============================================================================
-- 8. TABLE ROW COUNTS
-- ============================================================================
SELECT 
    '=== TABLE ROW COUNTS ===' as section,
    schemaname,
    relname as table_name,
    n_live_tup as row_count,
    n_dead_tup as dead_rows
FROM pg_stat_user_tables
WHERE schemaname = 'public'
ORDER BY n_live_tup DESC;

-- ============================================================================
-- 9. TABLE SIZES
-- ============================================================================
SELECT 
    '=== TABLE SIZES ===' as section,
    relname as table_name,
    pg_size_pretty(pg_total_relation_size(relid)) as total_size,
    pg_size_pretty(pg_relation_size(relid)) as table_size,
    pg_size_pretty(pg_total_relation_size(relid) - pg_relation_size(relid)) as indexes_size
FROM pg_catalog.pg_statio_user_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(relid) DESC;

-- ============================================================================
-- 10. UNIQUE CONSTRAINTS
-- ============================================================================
SELECT 
    '=== UNIQUE CONSTRAINTS ===' as section,
    tc.table_name,
    tc.constraint_name,
    kcu.column_name
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
WHERE tc.constraint_type = 'UNIQUE'
    AND tc.table_schema = 'public'
ORDER BY tc.table_name, tc.constraint_name;

-- ============================================================================
-- 11. PRIMARY KEYS
-- ============================================================================
SELECT 
    '=== PRIMARY KEYS ===' as section,
    tc.table_name,
    kcu.column_name as primary_key_column
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
WHERE tc.constraint_type = 'PRIMARY KEY'
    AND tc.table_schema = 'public'
ORDER BY tc.table_name;

-- ============================================================================
-- 12. EXPECTED TABLES CHECKLIST
-- ============================================================================
WITH expected_tables AS (
    SELECT unnest(ARRAY[
        'users',
        'workflows',
        'executions',
        'workflow_schedules',
        'credentials',
        'audit_logs',
        'user_settings',
        'api_keys',
        'user_sessions',
        'ip_allowlist',
        'connected_accounts',
        'workflow_templates',
        'user_quotas',
        'global_variables',
        'workflow_versions'
    ]) as table_name
),
actual_tables AS (
    SELECT tablename as table_name
    FROM pg_tables
    WHERE schemaname = 'public'
)
SELECT 
    '=== TABLE CHECKLIST ===' as section,
    e.table_name,
    CASE 
        WHEN a.table_name IS NOT NULL THEN '✅ EXISTS'
        ELSE '❌ MISSING'
    END as status,
    CASE 
        WHEN a.table_name IS NOT NULL THEN 
            (SELECT CASE WHEN rowsecurity THEN '✅ RLS ON' ELSE '❌ RLS OFF' END
             FROM pg_tables 
             WHERE schemaname = 'public' AND tablename = e.table_name)
        ELSE 'N/A'
    END as rls_status
FROM expected_tables e
LEFT JOIN actual_tables a ON e.table_name = a.table_name
ORDER BY e.table_name;

-- ============================================================================
-- 13. SECURITY SUMMARY
-- ============================================================================
WITH security_check AS (
    SELECT 
        COUNT(*) as total_tables,
        SUM(CASE WHEN rowsecurity THEN 1 ELSE 0 END) as secured_tables,
        SUM(CASE WHEN NOT rowsecurity THEN 1 ELSE 0 END) as unsecured_tables
    FROM pg_tables
    WHERE schemaname = 'public'
),
policy_check AS (
    SELECT COUNT(DISTINCT tablename) as tables_with_policies
    FROM pg_policies
    WHERE schemaname = 'public'
),
function_check AS (
    SELECT 
        COUNT(*) as total_functions,
        SUM(CASE WHEN routine_definition LIKE '%search_path%' THEN 1 ELSE 0 END) as secured_functions
    FROM information_schema.routines
    WHERE routine_schema = 'public'
)
SELECT 
    '=== SECURITY SUMMARY ===' as section,
    sc.total_tables,
    sc.secured_tables,
    sc.unsecured_tables,
    pc.tables_with_policies,
    fc.total_functions,
    fc.secured_functions,
    CASE 
        WHEN sc.unsecured_tables = 0 AND fc.secured_functions = fc.total_functions 
        THEN '✅ ALL SECURE'
        ELSE '⚠️ NEEDS ATTENTION'
    END as overall_status
FROM security_check sc, policy_check pc, function_check fc;

-- ============================================================================
-- 14. MISSING INDEXES CHECK
-- ============================================================================
SELECT 
    '=== POTENTIAL MISSING INDEXES ===' as section,
    schemaname,
    tablename as table_name,
    attname as column_name,
    n_distinct as distinct_values,
    correlation
FROM pg_stats
WHERE schemaname = 'public'
    AND n_distinct > 100
    AND attname LIKE '%_id'
    AND NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE schemaname = 'public' 
        AND tablename = pg_stats.tablename 
        AND indexdef LIKE '%' || pg_stats.attname || '%'
    )
ORDER BY n_distinct DESC;

-- ============================================================================
-- 15. WORKFLOW VERSIONS CHECK (if table exists)
-- ============================================================================
DO $$ 
BEGIN
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'workflow_versions') THEN
        RAISE NOTICE '=== WORKFLOW VERSIONS TABLE EXISTS ===';
    ELSE
        RAISE NOTICE '⚠️ workflow_versions table does not exist - migration 001 not run';
    END IF;
END $$;

-- ============================================================================
-- 16. QUICK HEALTH CHECK
-- ============================================================================
SELECT 
    '=== QUICK HEALTH CHECK ===' as section,
    'Tables' as check_type,
    COUNT(*)::text as count,
    '✅' as status
FROM pg_tables WHERE schemaname = 'public'
UNION ALL
SELECT 
    '=== QUICK HEALTH CHECK ===',
    'RLS Enabled Tables',
    COUNT(*)::text,
    CASE WHEN COUNT(*) >= 11 THEN '✅' ELSE '⚠️' END
FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = true
UNION ALL
SELECT 
    '=== QUICK HEALTH CHECK ===',
    'RLS Policies',
    COUNT(*)::text,
    CASE WHEN COUNT(*) >= 20 THEN '✅' ELSE '⚠️' END
FROM pg_policies WHERE schemaname = 'public'
UNION ALL
SELECT 
    '=== QUICK HEALTH CHECK ===',
    'Indexes',
    COUNT(*)::text,
    CASE WHEN COUNT(*) >= 15 THEN '✅' ELSE '⚠️' END
FROM pg_indexes WHERE schemaname = 'public'
UNION ALL
SELECT 
    '=== QUICK HEALTH CHECK ===',
    'Functions',
    COUNT(*)::text,
    '✅'
FROM information_schema.routines WHERE routine_schema = 'public'
UNION ALL
SELECT 
    '=== QUICK HEALTH CHECK ===',
    'Triggers',
    COUNT(*)::text,
    '✅'
FROM information_schema.triggers WHERE trigger_schema = 'public';
