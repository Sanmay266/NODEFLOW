-- User Settings System Migration (CLEAN VERSION - No duplicate errors)
-- Run this AFTER the security fixes

-- Add settings columns to existing users table
DO $$ 
BEGIN
    ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name VARCHAR(255);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS timezone VARCHAR(100) DEFAULT 'UTC';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS language VARCHAR(10) DEFAULT 'en';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
EXCEPTION
    WHEN duplicate_column THEN NULL;
END $$;

-- User Settings Table
CREATE TABLE IF NOT EXISTS user_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    workspace_name VARCHAR(255) DEFAULT 'My Workspace',
    workspace_description TEXT,
    default_timeout INTEGER DEFAULT 30000,
    default_retry_count INTEGER DEFAULT 3,
    default_retry_delay INTEGER DEFAULT 1000,
    max_concurrent_executions INTEGER DEFAULT 5,
    data_retention_days INTEGER DEFAULT 30,
    editor_preferences JSONB DEFAULT '{"gridSnap":true,"gridSize":20,"autoLayout":false,"defaultZoom":1.0,"minimap":true,"autoSave":true,"autoSaveInterval":30,"codeEditorTheme":"vs-dark","showNodeIds":false,"animateConnections":true}'::jsonb,
    notification_preferences JSONB DEFAULT '{"emailEnabled":true,"inAppEnabled":true,"executionFailures":true,"executionSuccess":false,"weeklyDigest":false,"slackWebhook":"","discordWebhook":""}'::jsonb,
    two_factor_enabled BOOLEAN DEFAULT false,
    two_factor_secret TEXT,
    session_timeout INTEGER DEFAULT 60,
    share_analytics BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id)
);

-- API Keys Table
CREATE TABLE IF NOT EXISTS api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    key_hash TEXT NOT NULL,
    key_prefix VARCHAR(20) NOT NULL,
    last_used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT true,
    UNIQUE(key_hash)
);

-- User Sessions Table
CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL,
    device_info JSONB,
    ip_address INET,
    location VARCHAR(255),
    user_agent TEXT,
    last_activity TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN DEFAULT true,
    UNIQUE(token_hash)
);

-- IP Allowlist Table
CREATE TABLE IF NOT EXISTS ip_allowlist (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ip_address INET NOT NULL,
    description VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, ip_address)
);

-- Connected Accounts Table
CREATE TABLE IF NOT EXISTS connected_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider VARCHAR(50) NOT NULL,
    provider_account_id VARCHAR(255) NOT NULL,
    provider_email VARCHAR(255),
    provider_username VARCHAR(255),
    access_token TEXT,
    refresh_token TEXT,
    token_expires_at TIMESTAMPTZ,
    scopes TEXT[],
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, provider)
);

-- Indexes (only create if they don't exist)
DO $$ 
BEGIN
    CREATE INDEX idx_user_settings_user_id ON user_settings(user_id);
EXCEPTION
    WHEN duplicate_table THEN NULL;
END $$;

DO $$ 
BEGIN
    CREATE INDEX idx_api_keys_user_id ON api_keys(user_id);
    CREATE INDEX idx_api_keys_key_hash ON api_keys(key_hash);
EXCEPTION
    WHEN duplicate_table THEN NULL;
END $$;

DO $$ 
BEGIN
    CREATE INDEX idx_user_sessions_user_id ON user_sessions(user_id);
    CREATE INDEX idx_user_sessions_token_hash ON user_sessions(token_hash);
    CREATE INDEX idx_user_sessions_expires_at ON user_sessions(expires_at);
EXCEPTION
    WHEN duplicate_table THEN NULL;
END $$;

DO $$ 
BEGIN
    CREATE INDEX idx_ip_allowlist_user_id ON ip_allowlist(user_id);
EXCEPTION
    WHEN duplicate_table THEN NULL;
END $$;

DO $$ 
BEGIN
    CREATE INDEX idx_connected_accounts_user_id ON connected_accounts(user_id);
EXCEPTION
    WHEN duplicate_table THEN NULL;
END $$;

-- Triggers (reuse existing update_updated_at_column function)
DROP TRIGGER IF EXISTS update_user_settings_updated_at ON user_settings;
CREATE TRIGGER update_user_settings_updated_at 
    BEFORE UPDATE ON user_settings
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_connected_accounts_updated_at ON connected_accounts;
CREATE TRIGGER update_connected_accounts_updated_at 
    BEFORE UPDATE ON connected_accounts
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Function to create default settings for new users
DROP FUNCTION IF EXISTS create_default_user_settings() CASCADE;

CREATE FUNCTION create_default_user_settings()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO user_settings (user_id, display_name)
    VALUES (NEW.id, COALESCE(SPLIT_PART(NEW.email, '@', 1), 'User'))
    ON CONFLICT (user_id) DO NOTHING;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS create_user_settings_on_user_creation ON users;
CREATE TRIGGER create_user_settings_on_user_creation
    AFTER INSERT ON users
    FOR EACH ROW 
    EXECUTE FUNCTION create_default_user_settings();

-- Function to clean up expired sessions
DROP FUNCTION IF EXISTS cleanup_expired_sessions();

CREATE FUNCTION cleanup_expired_sessions()
RETURNS void 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    UPDATE user_sessions 
    SET is_active = false 
    WHERE expires_at < NOW() AND is_active = true;
END;
$$;

-- Enable RLS
ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ip_allowlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE connected_accounts ENABLE ROW LEVEL SECURITY;

-- RLS Policies (drop first to avoid "already exists" errors)
DROP POLICY IF EXISTS "Users can view own settings" ON user_settings;
CREATE POLICY "Users can view own settings"
    ON user_settings FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own settings" ON user_settings;
CREATE POLICY "Users can update own settings"
    ON user_settings FOR UPDATE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own settings" ON user_settings;
CREATE POLICY "Users can insert own settings"
    ON user_settings FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view own API keys" ON api_keys;
CREATE POLICY "Users can view own API keys"
    ON api_keys FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own API keys" ON api_keys;
CREATE POLICY "Users can create own API keys"
    ON api_keys FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own API keys" ON api_keys;
CREATE POLICY "Users can update own API keys"
    ON api_keys FOR UPDATE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own API keys" ON api_keys;
CREATE POLICY "Users can delete own API keys"
    ON api_keys FOR DELETE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view own sessions" ON user_sessions;
CREATE POLICY "Users can view own sessions"
    ON user_sessions FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own sessions" ON user_sessions;
CREATE POLICY "Users can delete own sessions"
    ON user_sessions FOR DELETE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view own IP allowlist" ON ip_allowlist;
CREATE POLICY "Users can view own IP allowlist"
    ON ip_allowlist FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can manage own IP allowlist" ON ip_allowlist;
CREATE POLICY "Users can manage own IP allowlist"
    ON ip_allowlist FOR ALL
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view own connected accounts" ON connected_accounts;
CREATE POLICY "Users can view own connected accounts"
    ON connected_accounts FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can manage own connected accounts" ON connected_accounts;
CREATE POLICY "Users can manage own connected accounts"
    ON connected_accounts FOR ALL
    USING (auth.uid() = user_id);
