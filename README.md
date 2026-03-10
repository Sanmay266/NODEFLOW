# NodeFlow

AI-powered workflow automation platform with visual designer and execution engine.

## Features

- **Visual Workflow Designer**: Drag-and-drop interface for creating complex workflows
- **Real-time Execution**: Monitor workflow execution with live logs and status updates
- **Workflow Compass**: AI-powered workflow analysis and suggestions
- **User Authentication**: Secure JWT-based authentication system
- **Performance Optimized**: Parallel node execution and efficient resource management
- **RESTful API**: Clean API design for integration and extensibility

## Tech Stack

### Backend
- **Node.js** with Express.js framework
- **Supabase** (PostgreSQL) for database and realtime features
- **JWT** for authentication
- **bcryptjs** for password hashing
- **CORS** enabled for cross-origin requests

### Frontend
- **React** with React Router for navigation
- **ReactFlow** for visual workflow design
- **Axios** for API communication
- **Lucide React** for icons

---

## 🐳 Docker Deployment (Recommended)

### Quick Start with Docker

```bash
# 1. Clone the repository
git clone <repository-url>
cd nodeflow

# 2. Create environment file
cp .env.example .env

# 3. Generate secure keys and update .env
openssl rand -base64 64  # For JWT_SECRET
openssl rand -base64 32  # For CREDENTIAL_SECRET_KEY

# 4. Start NodeFlow
make start
# Or: docker-compose up --build -d

# 5. Access the application
open http://localhost:4000
```

### Docker Commands

```bash
# Development (with hot reload)
make dev

# Production
make start              # Basic setup
make start-full         # With Redis, Nginx, Monitoring

# Management
make stop               # Stop containers
make restart            # Restart containers
make logs               # View logs
make status             # Container status
make shell              # Shell access
make backup             # Backup database
make clean              # Remove everything
```

### Docker Compose Profiles

```bash
# Basic (just NodeFlow)
docker-compose up -d

# With Redis (caching & queues)
docker-compose --profile redis up -d

# Production (with Nginx reverse proxy)
docker-compose --profile production up -d

# Full stack (all services)
docker-compose --profile production --profile redis --profile monitoring up -d
```

### Services & Ports

| Service | Port | Description |
|---------|------|-------------|
| NodeFlow | 4000 | Main application |
| Nginx | 80/443 | Reverse proxy (production profile) |
| Redis | 6379 | Cache & queues (redis profile) |
| Prometheus | 9090 | Metrics (monitoring profile) |
| Grafana | 3001 | Dashboards (monitoring profile) |

---

## 💻 Local Development (Without Docker)

### Prerequisites
- Node.js 16.0.0 or higher
- npm or yarn package manager

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd nodeflow
```

2. Install dependencies:
```bash
# Install backend dependencies
npm install

# Install frontend dependencies
cd frontend
npm install
cd ..
```

3. Set up environment variables:
```bash
cp .env.example .env
# Edit .env with your configuration (see SUPABASE_SETUP_COMPLETE.md for details)
```

4. (Optional) Install optional dependencies for specific nodes:
```bash
# See OPTIONAL_DEPENDENCIES.md for details
cd backend
npm install qrcode aws-sdk mongodb ioredis bull imapflow jimp jsqr
cd ..
```

5. Start the development servers:
```bash
# Start backend server (runs on port 4000)
npm run dev

# In another terminal, start frontend (runs on port 3000)
cd frontend
npm start
```

6. Open your browser and navigate to `http://localhost:3000`

> **Note:** Some nodes require optional dependencies. See [docs/OPTIONAL_DEPENDENCIES.md](docs/OPTIONAL_DEPENDENCIES.md) for details on which dependencies are needed for specific integrations (S3, MongoDB, QR codes, etc.).

## Project Structure

```
nodeflow/
├── backend/
│   ├── config/          # Configuration files
│   ├── middleware/      # Express middleware
│   ├── models/          # Data models
│   ├── routes/          # API routes
│   ├── services/        # Business logic services
│   └── utils/           # Utility functions
├── frontend/
│   ├── public/          # Static assets
│   └── src/
│       ├── components/  # React components
│       └── utils/       # Frontend utilities
└── docs/                # Documentation
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login

### Workflows
- `GET /api/workflows` - Get user workflows
- `POST /api/workflows` - Create new workflow
- `GET /api/workflows/:id` - Get specific workflow
- `PUT /api/workflows/:id` - Update workflow
- `DELETE /api/workflows/:id` - Delete workflow
- `POST /api/workflows/:id/execute` - Execute workflow

### Executions
- `GET /api/workflows/:id/executions` - Get workflow executions
- `GET /api/executions/:id` - Get specific execution

## Environment Variables

See `.env.example` for all available configuration options.

Key variables:
- `JWT_SECRET` - Secret key for JWT tokens (required in production)
- `SUPABASE_URL` - Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key
- `FRONTEND_URL` - Frontend URL for CORS configuration
- `PORT` - Server port (default: 4000)

## Development

### Running Tests
```bash
npm test
```

### Code Style
The project follows standard JavaScript/React conventions. Use ESLint and Prettier for code formatting.

## Security Features

- **Sandboxed Code Execution** - vm2 for safe user code execution
- **Input Validation** - Blocks dangerous code patterns (require, eval, process, etc.)
- **Secure Logging** - Automatic sanitization of sensitive data
- **Error Sanitization** - No stack traces or internal details exposed
- **Password Hashing** - bcrypt with 12 rounds
- **JWT Authentication** - Token-based authentication
- **SQL Injection Protection** - Parameterized queries
- **CORS Configuration** - Secure cross-origin requests
- **Circuit Breakers** - Prevents cascading failures

See [docs/SECURITY.md](docs/SECURITY.md) for complete security documentation.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions, please use the GitHub issue tracker.
