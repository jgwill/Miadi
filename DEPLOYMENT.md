# Deployment Guide

This guide explains how to deploy both the Node.js and Python implementations of the Miadi project.

## Quick Start

```bash
# Install all dependencies
make install

# Run all tests
make test

# Start both development servers
make dev

# Build for production
make build

# Deploy to production
make prod-deploy
```

## Prerequisites

- Node.js 18+ with npm
- Python 3.8+ with pip
- Make (for unified commands)
- jq (for health checks)

## Installation

### 1. Clone and Setup
```bash
git clone <repository-url>
cd Miadi-18
make install
```

### 2. Environment Variables
Create a `.env` file with:
```bash
KV_REST_API_URL=your_upstash_redis_url
KV_REST_API_TOKEN=your_upstash_redis_token
PORTAL_USER=admin_username
PORTAL_PASSWORD=admin_password
QSTASH_TOKEN=your_qstash_token
ITERAX_TOKEN_WRITER=your_api_token
OPENAI_API_KEY=your_openai_key  # Optional
GITHUB_WEBHOOK_SECRET=your_webhook_secret  # Optional
```

## Commands Reference

### Development
```bash
make dev           # Start both servers
make dev-nodejs    # Node.js only (port 3333)
make dev-python    # Python only (port 8000)
```

### Testing
```bash
make test          # All tests + parity check
make test-nodejs   # Node.js tests only
make test-python   # Python tests only
make parity        # Parity check only
make health        # Health check both servers
```

### Production
```bash
make build         # Build both implementations
make start         # Start production servers
make stop          # Stop all servers
```

### Packaging
```bash
# Python package
pip install -e .                    # Development install
python -m build                     # Build distribution
miadi-server --help                 # CLI help

# Node.js package
npm run build                       # Build application
npm run start                       # Start production
```

### Maintenance
```bash
make clean         # Clean build artifacts
make format        # Format code
make lint          # Lint code
```

## Server Endpoints

Both implementations provide identical APIs:

### Core Endpoints
- `GET /` - API information
- `GET /api/health` - Health status
- `GET /api/agent-info` - Agent information
- `GET /api/mcp/capabilities` - MCP capabilities

### Memory API
- `GET/POST /api/memory` - Key-value storage
- `GET/PUT /api/memory/ttl` - TTL management
- `GET /api/memory/meta` - Metadata

### Advanced Features
- `GET /api/github-narrative/narrative-templates` - GitHub integration
- `GET /api/database-intelligence/three-ways-summary` - Database intelligence
- `GET /api/spiral-agents/agents/capabilities` - Spiral agents

## Deployment Options

### Option 1: Docker (Recommended)
```dockerfile
# Node.js
FROM node:18-alpine
COPY . /app
WORKDIR /app
RUN npm install && npm run build
EXPOSE 3333
CMD ["npm", "start"]

# Python
FROM python:3.10-slim
COPY . /app
WORKDIR /app
RUN pip install -e .
EXPOSE 8000
CMD ["miadi-server"]
```

### Option 2: Process Manager
```bash
# Using PM2 for Node.js
npm install -g pm2
pm2 start npm --name "miadi-node" -- start

# Using systemd for Python
sudo systemctl enable miadi-python.service
sudo systemctl start miadi-python.service
```

### Option 3: Load Balancer
Configure nginx to load balance between both implementations:
```nginx
upstream miadi_backend {
    server localhost:3333;  # Node.js
    server localhost:8000;  # Python
}

server {
    listen 80;
    location / {
        proxy_pass http://miadi_backend;
    }
}
```

## Monitoring

### Health Checks
```bash
# Automated monitoring
curl -f http://localhost:3333/api/health || exit 1
curl -f http://localhost:8000/api/health || exit 1

# Using make command
make health
```

### Logs
```bash
# Node.js logs
journalctl -u miadi-node -f

# Python logs
journalctl -u miadi-python -f
```

## Troubleshooting

### Common Issues

1. **Port conflicts**: Change ports in environment variables
2. **Missing dependencies**: Run `make install`
3. **Redis connection**: Check `KV_REST_API_URL` and `KV_REST_API_TOKEN`
4. **Parity issues**: Run `make parity` to diagnose

### Debug Mode
```bash
# Node.js debug
DEBUG=* npm run dev

# Python debug
miadi-server --reload --log-level debug
```

## Performance Tuning

### Node.js
- Use clustering for production
- Enable gzip compression
- Optimize Next.js build

### Python
- Use multiple workers: `miadi-server --workers 4`
- Enable uvloop: `pip install uvloop`
- Use async/await properly

## Backup and Recovery

### Database
```bash
# Export Redis data
redis-cli --rdb backup.rdb

# Memory API backup
curl http://localhost:3333/api/memory > backup.json
```

### Application State
```bash
# Configuration backup
tar -czf config-backup.tar.gz .env data/ scripts/
```

## Security Considerations

1. **Environment Variables**: Never commit `.env` files
2. **API Authentication**: Set strong `PORTAL_USER/PASSWORD`
3. **HTTPS**: Use reverse proxy with SSL certificates
4. **Firewall**: Restrict access to necessary ports only
5. **Updates**: Keep dependencies updated regularly

---

For detailed API documentation, visit `/docs` when servers are running. 