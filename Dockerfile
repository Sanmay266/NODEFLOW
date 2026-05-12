# NodeFlow Production Dockerfile
# Multi-stage build for optimized image size

# ============================================
# Stage 1: Build Frontend
# ============================================
FROM node:18-alpine AS frontend-builder

WORKDIR /app/frontend

# Copy frontend package files
COPY frontend/package*.json ./

# Install dependencies
RUN npm ci

# Copy frontend source
COPY frontend/ ./

# Build frontend for production
ENV REACT_APP_API_URL=/api
RUN npm run build

# ============================================
# Stage 2: Build Backend Dependencies
# ============================================
FROM node:18-alpine AS backend-builder

WORKDIR /app

# Install build dependencies for native modules (kept minimal)
RUN apk add --no-cache python3 make g++ \
  && mkdir -p /app/backend

# Install backend production dependencies using backend/package.json
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci --only=production

# ============================================
# Stage 3: Production Image
# ============================================
FROM node:18-alpine AS production

WORKDIR /app

# Install runtime dependencies
RUN apk add --no-cache sqlite tini curl

# Copy node_modules from builder (installed under /app/backend)
COPY --from=backend-builder /app/backend/node_modules ./node_modules

# Copy package.json for npm scripts
COPY package*.json ./

# Copy backend source
COPY backend/ ./backend/
COPY shared/ ./shared/
COPY scripts/ ./scripts/

# Copy built frontend
COPY --from=frontend-builder /app/frontend/build ./frontend/build

# Create necessary directories
RUN mkdir -p logs data

# Set environment variables
ENV NODE_ENV=production
ENV PORT=4000
ENV DATABASE_PATH=/app/data/workflows.db
ENV LOG_FILE=/app/logs/nodeflow.log

# Expose port
EXPOSE 4000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD curl -f http://localhost:4000/api/health/live || exit 1

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodeflow -u 1001 -G nodejs && \
    chown -R nodeflow:nodejs /app

USER nodeflow

# Use tini as init system for proper signal handling
ENTRYPOINT ["/sbin/tini", "--"]

# Start the application
CMD ["node", "backend/server.js"]
