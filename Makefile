# NodeFlow Makefile
# Usage: make [target]

.PHONY: help dev start stop restart logs status build clean shell backup health test

# Default target
help:
	@echo ""
	@echo "NodeFlow - Workflow Automation Platform"
	@echo "========================================"
	@echo ""
	@echo "Available commands:"
	@echo ""
	@echo "  Development:"
	@echo "    make dev          Start in development mode (hot reload)"
	@echo "    make install      Install dependencies locally"
	@echo "    make test         Run tests"
	@echo ""
	@echo "  Docker:"
	@echo "    make start        Start production containers"
	@echo "    make start-full   Start with all services"
	@echo "    make stop         Stop all containers"
	@echo "    make restart      Restart containers"
	@echo "    make logs         View logs"
	@echo "    make status       Show container status"
	@echo "    make build        Rebuild Docker images"
	@echo "    make clean        Remove containers and volumes"
	@echo "    make shell        Open shell in container"
	@echo ""
	@echo "  Database:"
	@echo "    make backup       Backup database"
	@echo "    make init-db      Initialize database"
	@echo ""
	@echo "  Utilities:"
	@echo "    make health       Check application health"
	@echo "    make env          Create .env from example"
	@echo ""

# ============================================
# Development
# ============================================

dev:
	docker-compose -f docker-compose.dev.yml up --build

dev-d:
	docker-compose -f docker-compose.dev.yml up --build -d

install:
	npm install
	cd frontend && npm install

test:
	npm test

# ============================================
# Docker Production
# ============================================

start:
	@if [ ! -f .env ]; then \
		echo "Creating .env from .env.example..."; \
		cp .env.example .env; \
		echo "Please edit .env with your configuration"; \
		exit 1; \
	fi
	docker-compose up --build -d
	@echo "NodeFlow is running at http://localhost:4000"

start-full:
	docker-compose --profile production --profile redis --profile monitoring up --build -d
	@echo "NodeFlow is running:"
	@echo "  - App: http://localhost:80"
	@echo "  - Grafana: http://localhost:3001"
	@echo "  - Prometheus: http://localhost:9090"

stop:
	docker-compose down
	docker-compose -f docker-compose.dev.yml down 2>/dev/null || true

restart:
	docker-compose restart

logs:
	docker-compose logs -f nodeflow

logs-all:
	docker-compose logs -f

status:
	docker-compose ps

build:
	docker-compose build --no-cache

clean:
	docker-compose down -v --remove-orphans
	docker-compose -f docker-compose.dev.yml down -v --remove-orphans 2>/dev/null || true
	docker system prune -f

shell:
	docker-compose exec nodeflow sh

# ============================================
# Database
# ============================================

backup:
	@mkdir -p backups
	@BACKUP_FILE="backups/backup_$$(date +%Y%m%d_%H%M%S).db"; \
	docker-compose exec nodeflow cp /app/data/workflows.db /app/data/backup.db; \
	docker cp $$(docker-compose ps -q nodeflow):/app/data/backup.db $$BACKUP_FILE; \
	echo "Backup saved to $$BACKUP_FILE"

init-db:
	npm run init-db

# ============================================
# Utilities
# ============================================

health:
	@curl -s http://localhost:4000/api/health | python3 -m json.tool 2>/dev/null || echo "Service not responding"

env:
	@if [ ! -f .env ]; then \
		cp .env.example .env; \
		echo ".env file created. Please edit with your configuration."; \
	else \
		echo ".env file already exists."; \
	fi

# Generate secrets
secrets:
	@echo "JWT_SECRET=$$(openssl rand -base64 64 | tr -d '\n')"
	@echo "CREDENTIAL_SECRET_KEY=$$(openssl rand -base64 32 | tr -d '\n')"
