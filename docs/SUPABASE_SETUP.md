# Supabase Setup Instructions

## Step 1: Get Your Supabase Credentials

1. Go to [Supabase Dashboard](https://supabase.com/dashboard)
2. Select your project (or create a new one)
3. Go to **Project Settings** (gear icon) → **API**
4. Copy the following:
   - **Project URL** (looks like `https://xxxxx.supabase.co`)
   - **service_role key** (under "Project API keys" → "service_role")

## Step 2: Update .env File

Open `c:/Users/HP/nodeflow/.env` and replace the placeholders:

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-service-role-key-here
```

## Step 3: Create Database Tables

1. Go to Supabase Dashboard → **SQL Editor**
2. Click **New Query**
3. Copy the contents of `backend/config/supabase_schema.sql`
4. Paste into the SQL editor
5. Click **Run** to create all tables and indexes

## Step 4: Test Connection

Run the test script:

```bash
node test_supabase_api.js
```

Expected output:
- ✅ SUPABASE_URL and SUPABASE_KEY loaded
- ✅ Supabase client created
- ✅ Connection successful
- ✅ Tables exist and are accessible

## Step 5: Start the Server

```bash
cd backend
npm start
```

Expected output:
- ✅ Supabase client initialized
- ✅ Database tables verified
- 🚀 Server running on port 4000

## Troubleshooting

### Error: "SUPABASE_URL is required"
- Make sure you've updated the `.env` file with your actual credentials

### Error: "relation does not exist"
- Run the SQL schema in Supabase SQL Editor (Step 3)

### Error: "Invalid API key"
- Make sure you're using the **service_role** key, not the **anon** key
- Double-check you copied the key correctly
