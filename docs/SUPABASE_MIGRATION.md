# Migration Guide: SQLite to Supabase PostgreSQL

## Step 1: Create Supabase Project

1. Go to https://supabase.com
2. Click "New Project"
3. Fill in:
   - Name: `nodeflow`
   - Database Password: (save this!)
   - Region: Choose closest to you
4. Wait for project to be created (~2 minutes)

## Step 2: Get Connection String

1. In Supabase Dashboard, go to **Project Settings** (gear icon)
2. Click **Database** in left sidebar
3. Scroll to **Connection String** section
4. Copy the **URI** format (not the other formats)
5. It looks like: `postgresql://postgres:[YOUR-PASSWORD]@db.xxxxx.supabase.co:5432/postgres`

## Step 3: Update Your .env File

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

2. Edit `.env` and replace `DATABASE_URL` with your Supabase connection string:
   ```
   DATABASE_URL=postgresql://postgres:your-actual-password@db.xxxxx.supabase.co:5432/postgres
   ```

3. Update other secrets (JWT_SECRET, CREDENTIAL_SECRET_KEY)

## Step 4: Test Connection

```bash
npm start
```

You should see:
```
✅ PostgreSQL connection pool created
✅ Database tables and indexes initialized successfully
```

## Step 5: Verify in Supabase Dashboard

1. Go to **Table Editor** in Supabase Dashboard
2. You should see tables:
   - users
   - workflows
   - executions
   - workflow_schedules
   - credentials

## Troubleshooting

### Error: "password authentication failed"
- Check your password in the connection string
- Make sure you copied the password correctly when creating the project

### Error: "connection timeout"
- Check your internet connection
- Verify the connection string is correct
- Check if Supabase is having issues: https://status.supabase.com

### Error: "SSL required"
- Make sure your connection string uses `postgresql://` (not `postgres://`)
- The code automatically handles SSL for production

## Key Differences from SQLite

| Feature | SQLite | PostgreSQL |
|---------|--------|------------|
| ID Type | TEXT | UUID |
| JSON | TEXT | JSONB (queryable) |
| Timestamps | DATETIME | TIMESTAMPTZ |
| Boolean | INTEGER (0/1) | BOOLEAN |

## Query Examples

### SQLite (old):
```javascript
db.all('SELECT * FROM workflows WHERE user_id = ?', [userId], callback);
```

### PostgreSQL (new):
```javascript
const result = await db.query('SELECT * FROM workflows WHERE user_id = $1', [userId]);
const workflows = result.rows;
```

**Note**: PostgreSQL uses `$1, $2, $3` instead of `?` for parameters.

## Free Tier Limits

- ✅ 500 MB database (plenty for your project)
- ✅ 2 GB bandwidth/month
- ✅ Unlimited API requests
- ✅ Unlimited realtime connections

For 10 users and demo purposes, you'll use < 10% of free tier limits.
