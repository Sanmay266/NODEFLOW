#!/bin/bash

# NodeFlow Docker Management Script
# Usage: ./scripts/docker.sh [command]

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Print colored message
print_msg() {
    echo -e "${2}${1}${NC}"
}

# Check if .env exists
check_env() {
    if [ ! -f .env ]; then
        print_msg "⚠️  .env file not found. Creating from .env.example..." "$YELLOW"
        cp .env.example .env
        print_msg "📝 Please edit .env with your configuration before starting." "$YELLOW"
        exit 1
    fi
}

# Commands
case "$1" in
    # Development
    dev)
        print_msg "🚀 Starting NodeFlow in development mode..." "$GREEN"
        docker-compose -f docker-compose.dev.yml up --build
        ;;
    
    dev-d)
        print_msg "🚀 Starting NodeFlow in development mode (detached)..." "$GREEN"
        docker-compose -f docker-compose.dev.yml up --build -d
        ;;

    # Production
    start)
        check_env
        print_msg "🚀 Starting NodeFlow in production mode..." "$GREEN"
        docker-compose up --build -d
        print_msg "✅ NodeFlow is running at http://localhost:4000" "$GREEN"
        ;;

    start-full)
        check_env
        print_msg "🚀 Starting NodeFlow with all services (Redis, Nginx, Monitoring)..." "$GREEN"
        docker-compose --profile production --profile redis --profile monitoring up --build -d
        print_msg "✅ NodeFlow is running:" "$GREEN"
        print_msg "   - App: http://localhost:80" "$BLUE"
        print_msg "   - Grafana: http://localhost:3001" "$BLUE"
        print_msg "   - Prometheus: http://localhost:9090" "$BLUE"
        ;;

    # Stop
    stop)
        print_msg "🛑 Stopping NodeFlow..." "$YELLOW"
        docker-compose down
        docker-compose -f docker-compose.dev.yml down 2>/dev/null || true
        print_msg "✅ NodeFlow stopped" "$GREEN"
        ;;

    # Restart
    restart)
        print_msg "🔄 Restarting NodeFlow..." "$YELLOW"
        docker-compose restart
        print_msg "✅ NodeFlow restarted" "$GREEN"
        ;;

    # Logs
    logs)
        docker-compose logs -f ${2:-nodeflow}
        ;;

    # Status
    status)
        print_msg "📊 NodeFlow Status:" "$BLUE"
        docker-compose ps
        ;;

    # Build
    build)
        print_msg "🔨 Building NodeFlow images..." "$YELLOW"
        docker-compose build --no-cache
        print_msg "✅ Build complete" "$GREEN"
        ;;

    # Clean
    clean)
        print_msg "🧹 Cleaning up Docker resources..." "$YELLOW"
        docker-compose down -v --remove-orphans
        docker-compose -f docker-compose.dev.yml down -v --remove-orphans 2>/dev/null || true
        docker system prune -f
        print_msg "✅ Cleanup complete" "$GREEN"
        ;;

    # Shell access
    shell)
        print_msg "🐚 Opening shell in NodeFlow container..." "$BLUE"
        docker-compose exec nodeflow sh
        ;;

    # Database backup
    backup)
        BACKUP_FILE="backup_$(date +%Y%m%d_%H%M%S).db"
        print_msg "💾 Creating database backup: $BACKUP_FILE" "$YELLOW"
        docker-compose exec nodeflow cp /app/data/workflows.db /app/data/$BACKUP_FILE
        docker cp $(docker-compose ps -q nodeflow):/app/data/$BACKUP_FILE ./backups/
        print_msg "✅ Backup saved to ./backups/$BACKUP_FILE" "$GREEN"
        ;;

    # Health check
    health)
        print_msg "🏥 Checking NodeFlow health..." "$BLUE"
        curl -s http://localhost:4000/api/health | jq . || echo "Service not responding"
        ;;

    # Help
    *)
        echo ""
        print_msg "NodeFlow Docker Management" "$BLUE"
        echo "================================"
        echo ""
        echo "Usage: ./scripts/docker.sh [command]"
        echo ""
        echo "Commands:"
        echo "  dev         Start in development mode with hot reload"
        echo "  dev-d       Start in development mode (detached)"
        echo "  start       Start in production mode"
        echo "  start-full  Start with all services (Redis, Nginx, Monitoring)"
        echo "  stop        Stop all containers"
        echo "  restart     Restart containers"
        echo "  logs [svc]  View logs (optionally specify service)"
        echo "  status      Show container status"
        echo "  build       Rebuild images"
        echo "  clean       Remove containers, volumes, and prune"
        echo "  shell       Open shell in main container"
        echo "  backup      Backup database"
        echo "  health      Check application health"
        echo ""
        ;;
esac
