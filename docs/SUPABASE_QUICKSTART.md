# Quick Start: Connect to Supabase

## 🚀 3-Minute Setup

### 1. Create Supabase Project
- Go to https://supabase.com
- Click "New Project"
- Name: `nodeflow`
- Save your database password!

### 2. Get Connection String
- Dashboard → Project Settings → Database
- Copy **URI** connection string
- Format: `postgresql://postgres:[PASSWORD]@db.xxxxx.supabase.co:5432/postgres`

### 3. Update .env
```bash
# Copy example
cp .env.example .env

# Edit .env and paste your connection string
DATABASE_URL=postgresql://postgres:your-password@db.xxxxx.supabase.co:5432/postgres
```

### 4. Start Server
```bash
npm start
```

You should see:
```
✅ PostgreSQL connection pool created
✅ Database tables and indexes initialized successfully
```

## ✅ Done!

Your NodeFlow is now connected to Supabase PostgreSQL.

Check Supabase Dashboard → Table Editor to see your tables.

---

## 📝 What Changed

- ✅ Installed `pg` library
- ✅ Updated `database.js` for PostgreSQL
- ✅ Auto-creates tables on startup
- ✅ Connection pooling enabled
- ✅ Proper indexes for performance

## 🎯 For Your Final Year Project

**Free Tier Limits**:
- 500 MB database (you'll use < 50 MB)
- 2 GB bandwidth/month (plenty for 10 users)
- Unlimited API requests

**You're all set!** The free tier is MORE than enough for your demo and project submission.
