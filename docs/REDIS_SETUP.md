# Redis Setup Guide for NodeFlow

## Why Redis?

Your backend already supports Redis but falls back to in-memory storage. Without Redis:
- ❌ Can't scale to multiple servers
- ❌ Cache/queue lost on restart
- ❌ Duplicate webhook processing possible

With Redis:
- ✅ Scale to 10+ server instances
- ✅ Jobs persist across restarts
- ✅ Shared cache (80%+ hit rate)
- ✅ Idempotent webhooks

---

## Quick Setup (5 minutes)

### Option 1: Redis Cloud (Recommended for Production)

**Free tier: 30MB, 30 connections - enough for 1,000-10,000 users**

1. Go to https://redis.com/try-free/
2. Sign up with Google/GitHub
3. Create a new database:
   - Name: `nodeflow-prod`
   - Cloud: AWS
   - Region: Choose closest to your server
4. Copy the connection URL (looks like `redis://default:password@redis-12345.c1.us-east-1-2.ec2.cloud.redislabs.com:12345`)

5. Add to your `.env`:
```env
REDIS_URL=redis://default:YOUR_PASSWORD@redis-12345.c1.us-east-1-2.ec2.cloud.redislabs.com:12345
```

### Option 2: Docker (Local Development)

```bash
# Start Redis container
docker run -d --name nodeflow-redis -p 6379:6379 redis:alpine

# Add to .env
REDIS_URL=redis://localhost:6379
```

### Option 3: Upstash (Serverless Redis)

**Free tier: 10,000 commands/day**

1. Go to https://upstash.com/
2. Create a Redis database
3. Copy the connection URL
4. Add to `.env`:
```env
REDIS_URL=rediss://default:YOUR_PASSWORD@your-endpoint.upstash.io:6379
```

---

## Configuration

Add these to your `.env` file:

```env
# Redis Connection (REQUIRED for production scaling)
REDIS_URL=redis://localhost:6379

# OR use individual settings:
# REDIS_HOST=localhost
# REDIS_PORT=6379
# REDIS_PASSWORD=your-password

# Optional: Redis settings
REDIS_MAX_RETRIES=3
REDIS_CONNECT_TIMEOUT=5000
```

---

## Verify Connection

After adding Redis URL, restart your backend and check the logs:

```bash
npm run dev
```

You should see:
```
✅ Queue Service initialized. Mode: REDIS
```

If you see `Mode: MEMORY`, Redis isn't connected.

### Test Redis Connection Manually

```bash
node -e "
const Redis = require('ioredis');
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
redis.ping().then(() => {
  console.log('✅ Redis connected successfully!');
  redis.disconnect();
}).catch(e => {
  console.error('❌ Redis connection failed:', e.message);
  process.exit(1);
});
"
```

---

## What Uses Redis

| Component | Without Redis | With Redis |
|-----------|--------------|------------|
| **QueueService** | In-memory (lost on restart) | Persistent jobs |
| **CacheService** | In-memory Map | Distributed cache |
| **Webhook Idempotency** | In-memory Set | Shared across instances |
| **Rate Limiting** | Per-instance | Shared limits |
| **Session Store** | Memory | Shared sessions |

---

## Production Recommendations

### For 1-1,000 users
- Redis Cloud Free Tier (30MB)
- Single Redis instance
- No clustering needed

### For 1,000-10,000 users
- Redis Cloud Essentials ($5/mo)
- 250MB storage
- Automatic failover

### For 10,000+ users
- Redis Cloud Pro ($100+/mo)
- Clustering enabled
- Multi-region replication

---

## Troubleshooting

### "ECONNREFUSED" error
Redis isn't running. Start it:
```bash
docker start nodeflow-redis
# or
redis-server
```

### "NOAUTH" error
Password required. Check your REDIS_URL includes the password:
```
redis://default:PASSWORD@host:port
```

### "Connection timeout"
- Check firewall rules
- Verify Redis host/port
- Check if Redis Cloud allows your IP

### Still using MEMORY mode?
1. Check `.env` has `REDIS_URL`
2. Restart the backend completely
3. Check logs for Redis connection errors

---

## Cost Comparison

| Provider | Free Tier | Paid |
|----------|-----------|------|
| **Redis Cloud** | 30MB, 30 conn | $5/mo for 250MB |
| **Upstash** | 10K cmd/day | $0.2/100K commands |
| **AWS ElastiCache** | None | $15+/mo |
| **Self-hosted** | Free | Server costs |

**Recommendation:** Start with Redis Cloud free tier, upgrade when needed.

---

## Summary

1. Sign up for Redis Cloud (free)
2. Create database
3. Copy URL to `.env`
4. Restart backend
5. Verify logs show `Mode: REDIS`

**Total time: 5 minutes**
**Cost: $0**
**Benefit: 10x scalability**
