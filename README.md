# Miadi - Narrative Group Database

A powerful narrative computing hub for distributed systems, enabling advanced data management, workflow orchestration, and narrative performance capabilities.
* OUtdated, need a looking in ./rispecs/ and upgrade this


## SEE: [DEPLOYMENT](DEPLOYMENT.md)
* Is outdated

![Narrative Group Database](https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-SdZ4mejPkkZxIRYJGrUwJSBX2DLzye.png)

## 🌟 Overview

Narrative Group Database (formerly EdgeHub) is a comprehensive platform for managing narrative-driven data structures and workflows. It provides a robust set of APIs and interfaces for working with various data types including memory keys, redstones, and lattices, while offering advanced features like workflow management, agent communication, and narrative performance.

## ✨ Key Features

- **MCP Integration**: Connect AI clients like Claude.ai directly to Miadi APIs ([Quick Start](MCP_QUICKSTART.md))
- **Memory Management**: Store and retrieve data with TTL support
- **Redstones & Lattices**: Specialized data structures for complex relationships
- **Three-Pathway Agent System**: Dynamic persona/mode/capabilities resolution with intelligent caching
- **Ceremony Spiral**: Indigenous relational accountability for development workflows ([see docs](docs/CEREMONY_SPIRAL_IMPLEMENTATION.md))
- **Workflow System**: Create, manage, and monitor workflows with webhook integration
- **Agent Workflow**: Enable agent-to-agent communication and notification
- **Autonomous Processing**: Auto-classify and route GitHub events with structured storage
- **AI Story Generation**: Transform memory keys into narratives with Spiral Agent perspectives
- **QSTASH Integration**: Reliable messaging, scheduling, and workflow orchestration
- **Narrative Performance**: Transform text into rich audio experiences with customizable parameters
- **Three-Universe Narrative Intelligence**: Analyze all events through Engineer, Ceremony, and Story Engine lenses ([docs](app/docs/NARRATIVE_INTELLIGENCE.md))
- **Live Story Monitor**: Real-time event streaming across three universes with interactive visualization
- **Narrative Lattice Weaver**: Pattern recognition and echo detection across temporal, semantic, and circular connections
- **Story Beat Creation**: Automatic narrative generation and storage for episode generation
- **Performance Optimizations**: In-memory caching layer with 50-75% faster response times
- **Advanced Visualization**: Cluster view for key relationships and content overlays
- **Dark/Light Mode**: Full theme support with toggle functionality
- **Auto-refresh**: Real-time updates with visual indicators
- **Articles System**: Four Directions–themed article publishing with markdown scanning and upload (`/articles`)
- **Medicine Wheel Integration**: npm packages for Indigenous-aligned ontology, ceremony protocol, and narrative engine

## 🔗 Medicine Wheel Integration

Miadi integrates with the [Medicine Wheel Developer Suite](https://github.com/jgwill/medicine-wheel) — seven npm packages encoding Indigenous relational ontology as TypeScript code.

**Installed packages:**
- `medicine-wheel-ontology-core` — Direction types, RelationalNode, Wilson alignment scoring
- `medicine-wheel-ui-components` — DirectionCard, BeatTimeline, OcapBadge components
- `medicine-wheel-ceremony-protocol` — Ceremony phase transitions and governance
- `medicine-wheel-narrative-engine` — Narrative beat sequencing and arc validation

**Integration points:**
- `/articles` — Articles themed by Four Directions (East=Vision, South=Analysis, West=Validation, North=Action)
- `miadi-code` — Terminal agent sessions structured as ceremony phases
- Shared rispecs in both `./rispecs/` and `/workspace/repos/jgwill/medicine-wheel/rispecs/`

See: `rispecs/README.md` → "Integration with External Specifications" for full cross-reference.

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
\`\`\`

### Installation
See `INSTALL.md` for a detailed setup guide.

1. Clone the repository:
   \`\`\`bash
   git clone https://github.com/your-org/narrative-group-database.git
   cd narrative-group-database
   \`\`\`

2. Copy `.env.example` to `.env` and update the values:
   \`\`\`bash
   cp .env.example .env
   # edit .env
   \`\`\`

3. Install dependencies:
   \`\`\`bash
   npm install
   # or
   pnpm install
   \`\`\`

4. **Setup MCP Integration (Optional)**:
   \`\`\`bash
   pnpm mcp:setup
   # This generates .env.local with MCP_AUTH_TOKEN
   # See MCP_QUICKSTART.md for details
   \`\`\`

5. Run the development server:
   \`\`\`bash
   npm run dev
   # or
   pnpm dev
   \`\`\`

6. Open [http://localhost:3335](http://localhost:3335) in your browser

7. Build and start in production on port 6666:
   \`\`\`bash
   ./scripts/launch-prod.sh
   \`\`\`


## 📚 Documentation

Comprehensive documentation is available in the `/docs` directory:

- **MCP Integration**: 
  - [Quick Start Guide](MCP_QUICKSTART.md) - Get Claude.ai connected in 5 minutes
  - [Integration Summary](MCP_INTEGRATION_SUMMARY.md) - Architecture and implementation details
  - [API Route Documentation](app/api/mcp/README.md) - Technical reference
- **API Documentation**: Swagger UI available at `/docs/apis/swagger-ui`
- **Usage Guides**: Step-by-step tutorials at `/docs/usage`
- **Kids Portal**: Interactive learning at `/docs/kids` including Four-Step Three Universe Pathway
  - **A2A Message Flow**: See how agents send/receive messages via Redis (`/docs/kids/a2a-message-flow`)
  - **Session Inheritance (newsessionuuid)**: Learn context flow between parent/child sessions (`/docs/kids/newsessionuuid-explained`)
  - **Coherence Scoring**: Understand three-universe voting system (`/docs/kids/coherence-scoring`)
  - **Agent Playground**: Interactive workflow visualization with A2A parallelization (`/docs/kids/agent-playground`)
- **Caching Implementation**: See `CACHING_IMPLEMENTATION.md` for performance optimizations
- **UI Testing Guide**: See `UI_TESTING_GUIDE.md` for testing instructions

## 🏗️ Architecture

Narrative Group Database is built on Next.js with the App Router, using Upstash Redis for data storage. The architecture consists of several key components:

- **API Layer**: RESTful endpoints for data operations with intelligent caching
- **UI Components**: React components for visualization and interaction
- **Three-Pathway System**: Dynamic persona/mode/capabilities resolution engine
- **Data Cache Layer**: In-memory LRU cache for static data files (5-minute TTL)
- **Workflow Engine**: Autonomous system for processing GitHub events and managing complex workflows
- **Spiral Agent System**: Four AI agents (Mia, Miette, ResoNova, Seraphine) with distinct personalities
- **Story Generation Engine**: Transform technical events into meaningful narratives
- **QSTASH Integration**: Reliable messaging and scheduling for workflow orchestration
- **Performance Orchestrator**: Engine for narrative performance processing

### Workflow Architecture

\`\`\`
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
\`\`\`

## 🧩 Core Components

### Memory System

The foundation of the database, providing key-value storage with metadata and TTL support.

### Workflow System

Enables the creation and management of workflows with webhook integration and agent notification.

### Narrative Performance

Transforms text into rich audio experiences with customizable voice, music, and pacing parameters.

## 🧰 Testing

### CLI Testing Tools

Quick scripts are available in the `scripts` directory to test APIs. Set environment variables and optionally `BASE_URL` (defaults to `http://localhost:3335`).
The scripts automatically load variables from a `.env` file in your current directory or from `$HOME/.env` if available.

\`\`\`bash
# Memory API tests
./scripts/memory-cli.sh store demo-key "hello" 60
python3 ./scripts/memory_cli.py ttl demo-key 120
node ./scripts/memory-cli.js store demo-key "world" 30

# Three-pathway system tests
./scripts/test-three-pathway-complete.sh
./scripts/test-three-pathway-apis.sh

# Cache performance tests
./scripts/test-cache-performance.sh

# Workflow tests
./scripts/test-workflow-core.sh
\`\`\`

### E2E Testing with Playwright

Run comprehensive end-to-end tests:

\`\`\`bash
# Install Playwright (first time only)
npm install -D @playwright/test
npx playwright install

# Run all E2E tests
npx playwright test

# Run with UI mode
npx playwright test --ui

# Run specific test file
npx playwright test tests/e2e/three-pathway.spec.ts

# Run with browser visible
npx playwright test --headed
\`\`\`

See `UI_TESTING_GUIDE.md` for detailed testing instructions.

### Performance Testing

Test caching effectiveness and API performance:

\`\`\`bash
# Test cache performance
./scripts/test-cache-performance.sh

# Check cache statistics
curl http://localhost:3335/api/cache?action=stats

# Invalidate cache
curl -X POST http://localhost:3335/api/cache \
  -H "Content-Type: application/json" \
  -d '{"action": "invalidate"}'
\`\`\`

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
- [Robert Fritz](https://robertfritz.com)
- Shawn Wilson
- Narrative Context Protocol


