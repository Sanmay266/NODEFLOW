# NodeFlow Deployment Guide — Zero Cost

## Architecture
```
┌─────────────────────┐     ┌──────────────────────┐     ┌──────────────┐
│   Vercel (FREE)     │     │   Render.com (FREE)  │     │   Supabase   │
│                     │     │                      │     │   (FREE)     │
│  React Frontend     │────▶│  Node.js Backend     │────▶│  PostgreSQL  │
│  CDN / Edge         │     │  Docker Container    │     │  Auth / DB   │
│  Instant load       │     │  WebSockets          │     │              │
│  Never sleeps       │     │  Workflow Engine      │     │              │
└─────────────────────┘     └──────────────────────┘     └──────────────┘
  nodeflow.vercel.app       nodeflow-api.onrender.com    *.supabase.co
```

## Cost: $0/month
| Service  | Free Tier                                    |
|----------|----------------------------------------------|
| Vercel   | 100GB bandwidth, unlimited deploys, HTTPS    |
| Render   | 750 hrs/month, Docker, HTTPS, auto-deploy    |
| Supabase | 500MB DB, 50K rows, 1GB file storage         |

## Prerequisites
- GitHub account with NodeFlow repo pushed
- Supabase project already configured (you have this)

---

## Step 1: Deploy Backend to Render

1. Go to **https://dashboard.render.com** → Sign up with GitHub
2. Click **New → Blueprint** → Select your `nodeflow` repo
3. Render detects `render.yaml` automatically → Click **Apply**
4. Set the manual environment variables:

   | Variable                   | Value                                      |
   |----------------------------|--------------------------------------------|
   | `SUPABASE_URL`             | `https://your-project.supabase.co`         |
   | `SUPABASE_SERVICE_ROLE_KEY`| From Supabase → Settings → API             |
   | `SUPABASE_ANON_KEY`        | From Supabase → Settings → API             |
   | `FRONTEND_URL`             | (set after Step 2, e.g. `https://nodeflow.vercel.app`) |
   | `API_BASE_URL`             | Your Render URL, e.g. `https://nodeflow-api.onrender.com` |

5. Click **Create Web Service** → Wait for build (~5-8 min first time)
6. Note your backend URL: `https://nodeflow-api-XXXX.onrender.com`

---

## Step 2: Deploy Frontend to Vercel

1. Go to **https://vercel.com** → Sign up with GitHub
2. Click **Add New → Project** → Import your `nodeflow` repo
3. **IMPORTANT** — Configure these settings:
   - **Root Directory**: `frontend` (click Edit, type `frontend`)
   - **Framework Preset**: Create React App (auto-detected)
   - **Build Command**: `npm run build` (default)
   - **Output Directory**: `build` (default)

4. Add Environment Variables:

   | Variable              | Value                                          |
   |-----------------------|------------------------------------------------|
   | `REACT_APP_API_URL`   | `https://nodeflow-api-XXXX.onrender.com` (your Render URL) |
   | `REACT_APP_WS_URL`    | `wss://nodeflow-api-XXXX.onrender.com/ws`      |

5. Click **Deploy** → Wait ~2-3 min
6. Note your frontend URL: `https://nodeflow-XXXX.vercel.app`

---

## Step 3: Connect Frontend ↔ Backend

Go back to Render Dashboard → Environment and set:

| Variable       | Value                                   |
|----------------|-----------------------------------------|
| `FRONTEND_URL` | `https://nodeflow-XXXX.vercel.app`      |

This enables CORS so the Vercel frontend can call the Render backend.

---

## Step 4: Update Supabase Redirect URI (if using Google OAuth)

If you use Google Sign-in or Google node integrations:
1. Go to **Google Cloud Console → Credentials**
2. Add your Render URL as an authorized redirect URI:
   `https://nodeflow-api-XXXX.onrender.com/api/oauth/google/callback`

---

## Verify Deployment

1. **Frontend**: Visit `https://nodeflow-XXXX.vercel.app` → should load instantly
2. **Backend**: Visit `https://nodeflow-api-XXXX.onrender.com/api/health/live` → should return `{ "status": "ok" }`
3. **Login**: Register or login → create a workflow → execute it

---

## Step 5: Enable 24/7 Uptime (Keep-Alive)

Render free tier sleeps after 15 min of inactivity. Two methods to prevent this:

### Method A: GitHub Actions (already included in repo)

A cron workflow at `.github/workflows/keep-alive.yml` pings your backend every 14 minutes.

1. Go to your GitHub repo → **Settings → Secrets and variables → Actions**
2. Click **New repository secret**
3. Name: `BACKEND_URL`, Value: `https://nodeflow-api-XXXX.onrender.com`
4. Push the repo — the cron starts automatically
5. Verify: Go to **Actions** tab → you should see "Keep Alive" runs every ~14 min

> Note: GitHub Actions cron can have up to 15 min delay. For guaranteed uptime, add Method B as a backup.

### Method B: UptimeRobot (free backup, recommended)

1. Go to **https://uptimerobot.com** → Sign up (free)
2. Click **Add New Monitor**:
   - Monitor Type: **HTTP(s)**
   - Friendly Name: `NodeFlow Backend`
   - URL: `https://nodeflow-api-XXXX.onrender.com/api/health/live`
   - Monitoring Interval: **5 minutes**
3. Click **Create Monitor**

This gives you:
- ✅ 24/7 uptime (pings every 5 min)
- ✅ Email alerts if backend goes down
- ✅ Uptime badge you can add to your README/portfolio

---

## Free Tier Limits

| Service | Limit | Impact |
|---------|-------|--------|
| Render | 750 hrs/month | 24/7 = 720 hrs → fits within limit |
| Vercel | 100GB bandwidth | Never sleeps, CDN edge |
| Supabase | 500MB, 50K rows | Pauses after 7 days idle — visit dashboard to unpause |
| UptimeRobot | 50 monitors, 5-min interval | More than enough |
| GitHub Actions | 2,000 min/month (free) | ~103 runs/day × 1 min = ~3,100 min/month — within limit for public repos (unlimited) |

---

## Redeployment

- **Push to `main` branch** → both Vercel and Render auto-deploy
- **Frontend only**: Push changes to `frontend/` → Vercel rebuilds
- **Backend only**: Push changes to `backend/` → Render rebuilds Docker image

---

## Files Created for Deployment

| File                              | Purpose                                         |
|-----------------------------------|---------------------------------------------------|
| `frontend/vercel.json`            | Vercel config: SPA routing, caching, headers      |
| `Dockerfile.render`               | Backend-only Docker image (no frontend stage)     |
| `render.yaml`                     | Render blueprint: auto-configures the service     |
| `.github/workflows/keep-alive.yml`| Cron ping every 14 min to prevent Render sleep    |
| `backend/server.js`               | Serves frontend in production + WebSocket CSP     |
| `backend/config/index.js`         | CORS updated to allow Vercel origins              |
