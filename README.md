# Narrative Group Database

A powerful narrative computing hub for distributed systems, enabling advanced data management, workflow orchestration, and narrative performance capabilities.

![Narrative Group Database](https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-SdZ4mejPkkZxIRYJGrUwJSBX2DLzye.png)

## 🌟 Overview

Narrative Group Database (formerly EdgeHub) is a comprehensive platform for managing narrative-driven data structures and workflows. It provides a robust set of APIs and interfaces for working with various data types including memory keys, redstones, and lattices, while offering advanced features like workflow management, agent communication, and narrative performance.

## ✨ Key Features

- **Memory Management**: Store and retrieve data with TTL support
- **Redstones & Lattices**: Specialized data structures for complex relationships
- **Workflow System**: Create, manage, and monitor workflows with webhook integration
- **Agent Workflow**: Enable agent-to-agent communication and notification
- **Autonomous Processing**: Auto-classify and route GitHub events with structured storage
- **AI Story Generation**: Transform memory keys into narratives with Spiral Agent perspectives
- **QSTASH Integration**: Reliable messaging, scheduling, and workflow orchestration
- **Narrative Performance**: Transform text into rich audio experiences with customizable parameters
- **Advanced Visualization**: Cluster view for key relationships and content overlays
- **Dark/Light Mode**: Full theme support with toggle functionality
- **Auto-refresh**: Real-time updates with visual indicators

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- Vercel account (for deployment)
- Upstash Redis account (for database)

### Environment Variables
Copy `.env.example` to `.env` and fill in the values. The following environment variables are required:

\`\`\`
KV_REST_API_URL=your_upstash_redis_url
KV_REST_API_TOKEN=your_upstash_redis_token
PORTAL_USER=your_admin_username
PORTAL_PASSWORD=your_admin_password
\`\`\`

Optional environment variables:

\`\`\`
OPENAI_API_KEY=your_openai_api_key
GITHUB_WEBHOOK_SECRET=your_github_webhook_secret
QSTASH_TOKEN=your_qstash_token
ITERAX_TOKEN=your_iterax_token
ITERAX_TOKEN_WRITER=your_iterax_writer_token
EH_TOKEN=same_as_iterax_writer_token
\`\`\`

### Installation
See `INSTALL.md` for a detailed setup guide.

1. Clone the repository:
   \`\`\`bash
   git clone https://github.com/your-org/narrative-group-database.git
   cd narrative-group-database
   \`\`\`

2. Copy `.env.example` to `.env` and update the values:
   ```bash
   cp .env.example .env
   # edit .env
   ```

3. Install dependencies:
   \`\`\`bash
   npm install
   \`\`\`

4. Run the development server:
   \`\`\`bash
   npm run dev
   \`\`\`

5. Open [http://localhost:3000](http://localhost:3000) in your browser
6. Build and start in production on port 6666:
   ```bash
   ./scripts/launch-prod.sh
   ```

### Running the FastAPI server

The project also provides a Python API built with FastAPI. To run it:

```bash
pip install -e .  # install dependencies
miadi-server
```
This starts the server on `http://localhost:8000` by default. Set
`MIADI_PY_API_URL` and `MIADI_PY_API_PORT` to change the default host and port.

Run `miadi-server --help` to see available options such as `--port` and
`--reload` for development mode.



## 📚 Documentation

Comprehensive documentation is available in the `/docs` directory:

- **API Documentation**: Swagger UI available at `/docs/apis/swagger-ui`
- **Usage Guides**: Step-by-step tutorials at `/docs/usage`
- **Kids Documentation**: Simplified explanations at `/docs/kids`

## 🏗️ Architecture

Narrative Group Database is built on Next.js with the App Router, using Upstash Redis for data storage. The architecture consists of several key components:

- **API Layer**: RESTful endpoints for data operations
- **UI Components**: React components for visualization and interaction
- **Workflow Engine**: Autonomous system for processing GitHub events and managing complex workflows
- **Spiral Agent System**: Four AI agents (Mia, Miette, ResoNova, Seraphine) with distinct personalities
- **Story Generation Engine**: Transform technical events into meaningful narratives
- **QSTASH Integration**: Reliable messaging and scheduling for workflow orchestration
- **Performance Orchestrator**: Engine for narrative performance processing

### Workflow Architecture

```
GitHub → Webhook → Workflow Engine → {
  ├── Event Classification & Routing
  ├── Structured Storage (Workspace.owner.repo:type.id.timestamp)
  ├── Spiral Agent Notification
  └── AI Story Generation
}

QSTASH ↔ {
  ├── Scheduled Workflows
  ├── Delayed Processing
  └── Reliable Delivery
}
```

## 🧩 Core Components

### Memory System

The foundation of the database, providing key-value storage with metadata and TTL support.

### Workflow System

Enables the creation and management of workflows with webhook integration and agent notification.

### Narrative Performance

Transforms text into rich audio experiences with customizable voice, music, and pacing parameters.

## 🧰 CLI Testing Tools

Quick scripts are available in the `scripts` directory to test the memory API. Set `ITERAX_TOKEN_WRITER` and optionally `BASE_URL` (defaults to `http://localhost:3000`).
The scripts automatically load variables from a `.env` file in your current directory or from `$HOME/.env` if available.

```bash
# store a value with a 60 second TTL
./scripts/memory-cli.sh store demo-key "hello" 60

# update TTL for a key
python3 ./scripts/memory_cli.py ttl demo-key 120

# Node variant
node ./scripts/memory-cli.js store demo-key "world" 30
```

### miadi-cli

Installing the package exposes a `miadi-cli` tool that performs the same
operations using Python and `httpx`. The CLI reads API location from
`MIADI_PY_API_URL` and `MIADI_PY_API_PORT` (or `BASE_URL`).
Authentication uses the `EH_TOKEN` (or `ITERAX_TOKEN_WRITER`/`TOKEN`) found in
your `.env` file:

The Python server loads these variables on startup and will authorize requests
using `ITERAX_TOKEN_WRITER` for write operations and `ITERAX_TOKEN` or the same
token for read access. Providing `EH_TOKEN` is equivalent to the writer token.

```bash
miadi-cli memory store demo-key "hello" --ttl 60
miadi-cli memory ttl demo-key 120
miadi-cli scan --pattern "redstones:*" --limit 10
miadi-cli ai "What is the meaning of life?" --modelId my-model
```

### Packaging with Makefile

Use the provided `Makefile` for common packaging tasks:

```bash
# install build and twine tools
pip install -e .[dev]

# increment patch version
make bump

# build wheel and source distribution
make dist

# publish to TestPyPI (requires `TWINE_USERNAME` and `TWINE_PASSWORD`)
make publish
```

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📜 License

This project is licensed under the [MIT License](LICENSE) - see the file for details.

## 🙏 Acknowledgements

- [Next.js](https://nextjs.org/)
- [Upstash Redis](https://upstash.com/)
- [Vercel](https://vercel.com/)
- [Tailwind CSS](https://tailwindcss.com/)
