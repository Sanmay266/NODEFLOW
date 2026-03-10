# Optional Dependencies Guide

NodeFlow has several optional dependencies that enable specific node functionality. These are not required for the core system to run, but are needed if you want to use certain integration nodes.

## Installation

Optional dependencies are listed in `backend/package.json` under `optionalDependencies`. They can be installed individually as needed:

```bash
# Install all optional dependencies
cd backend
npm install

# Or install specific ones as needed
npm install qrcode        # For QR Code node
npm install aws-sdk       # For S3 node
npm install mongodb       # For MongoDB node
npm install ioredis bull  # For Redis queue support
npm install imapflow      # For Email Trigger node
npm install jimp jsqr     # For QR Code reading
```

## Optional Dependencies by Node

### QR Code Node
**Dependencies:** `qrcode`, `jimp`, `jsqr`
**Purpose:** Generate and read QR codes
**Install:**
```bash
npm install qrcode jimp jsqr
```

### S3 Node
**Dependencies:** `aws-sdk`
**Purpose:** AWS S3 file storage operations
**Install:**
```bash
npm install aws-sdk
```

### MongoDB Node
**Dependencies:** `mongodb`
**Purpose:** MongoDB database operations
**Install:**
```bash
npm install mongodb
```

### PostgreSQL Node
**Dependencies:** `pg`
**Purpose:** PostgreSQL database operations
**Note:** Already included in main dependencies

### MySQL Node
**Dependencies:** `mysql2`
**Purpose:** MySQL database operations
**Note:** Already included in main dependencies

### Email Trigger Node
**Dependencies:** `imapflow`
**Purpose:** Monitor email inbox for new messages
**Install:**
```bash
npm install imapflow
```

### Redis Queue Support
**Dependencies:** `ioredis`, `bull`
**Purpose:** Production-grade job queue with Redis backend
**Install:**
```bash
npm install ioredis bull
```
**Note:** Without Redis, the system uses an in-memory queue adapter

## Checking Missing Dependencies

The system will gracefully handle missing optional dependencies:

1. **At Runtime:** Nodes will throw clear error messages if their dependencies are missing
2. **Error Messages:** Include the exact npm install command needed
3. **Fallback Behavior:** Core system continues to work; only affected nodes fail

## Health Check

You can check which optional dependencies are available:

```bash
# Start the server
npm start

# Check health endpoint
curl http://localhost:4000/api/health
```

The health check will report the status of optional integrations.

## Production Recommendations

For production deployments, install all optional dependencies you plan to use:

```bash
cd backend
npm install --production
npm install qrcode aws-sdk mongodb ioredis bull imapflow jimp jsqr
```

Or use Docker, which includes all dependencies:

```bash
docker-compose up -d
```

## Troubleshooting

### "Module not found" errors
If you see errors like `Cannot find module 'qrcode'`:
1. Navigate to the backend directory: `cd backend`
2. Install the missing dependency: `npm install qrcode`
3. Restart the server

### Native module compilation issues
Some dependencies (like `isolated-vm`, `jimp`) require native compilation:
- **Windows:** Install Visual Studio Build Tools
- **Linux:** Install `build-essential` and `python3`
- **macOS:** Install Xcode Command Line Tools

### Redis connection issues
If Redis is not available:
- The system automatically falls back to in-memory queue
- Check `REDIS_URL` in your `.env` file
- Ensure Redis is running: `redis-cli ping`

## Environment Variables

Some optional features require environment variables:

```bash
# AWS S3
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
AWS_REGION=us-east-1

# Redis (optional)
REDIS_URL=redis://localhost:6379

# Email Trigger
EMAIL_IMAP_HOST=imap.gmail.com
EMAIL_IMAP_PORT=993
```

See `.env.example` for complete configuration options.
