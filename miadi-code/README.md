# 🌌 Miadi-Code

**Three-Universe Terminal Agent**

A terminal agent that processes all interactions through three interpretive lenses:
- 🧠 **Mia** (Engineer) - Technical precision and code quality
- 🌸 **Miette** (Story) - Narrative structure and coherence  
- 🌿 **Ava** (Ceremony) - Relational accountability

**Default engine**: Claude (with `sonnet` model)

## Installation

```bash
cd Miadi-18/miadi-code
npm install
npm run build
npm link  # Makes 'miadi-code' and 'miadi' available globally
```

## Usage

### Interactive Mode (Default)

```bash
miadi-code
# or simply
miadi
```

### Single Prompt

```bash
miadi prompt "Create a TypeScript function to parse JSON"
```

### With Specific Engine

```bash
miadi --gemini "Quick refactor..."  # Use Gemini
miadi --ollama "Local private execution..."  # Use Ollama (requires local Ollama)
# Default is Claude, so no flag needed for Claude
```

### Webhook Processing

```bash
# For .github-hooks integration
cat webhook_payload.json | miadi webhook --type issues.opened
```

## Features

- **Multi-Engine Support**: Gemini, Claude, Ollama
- **Three-Universe Analysis**: Every prompt analyzed through technical, relational, and narrative lenses
- **Session Persistence**: Resume conversations across terminal sessions
- **Narrative Memory**: Structural tension charts and story beats via coaia-narrative
- **Full Tracing**: Langfuse integration for observability
- **Webhook Integration**: Process GitHub webhooks as narrative events

## Commands

| Command | Description |
|---------|-------------|
| `miadi chat` | Interactive terminal session (default) |
| `miadi prompt <text>` | Run single prompt and exit |
| `miadi webhook` | Process webhook payload from stdin |
| `miadi config` | View/update configuration |
| `miadi sessions` | List saved sessions |

## Slash Commands (Interactive Mode)

| Command | Description |
|---------|-------------|
| `/help` | Show help |
| `/session` | Current session info |
| `/sessions` | List all sessions |
| `/universe <u>` | Focus on universe (engineer/ceremony/story_engine) |
| `/position` | Show narrative position |
| `/charts` | List active structural tension charts |
| `/beat <desc>` | Create a narrative beat |
| `/config` | Show configuration |
| `/exit` | Exit miadi-code |

## Configuration

```bash
# Set default engine
miadi config --set-engine claude

# Set model
miadi config --set-model sonnet

# Enable YOLO mode by default
miadi config --set-yolo true

# Set Ollama host
miadi config --set-ollama-host http://localhost:11434
```

Config file location: `~/.config/miadi-code/config.json`

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        miadi-code CLI                           │
├─────────────────────────────────────────────────────────────────┤
│                  Three-Universe Processor                       │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐              │
│  │ 🔧 Engineer │  │ 🙏 Ceremony │  │ 📚 Story    │              │
│  └─────────────┘  └─────────────┘  └─────────────┘              │
├─────────────────────────────────────────────────────────────────┤
│  Multi-Engine │  COAIA Memory  │  Langfuse Tracing              │
└─────────────────────────────────────────────────────────────────┘
```

## Related Projects

- **Miadi-18/app** - Backend platform with webhook handlers
- **coaia-narrative** - Structural tension charts and narrative memory
- **mcp-medicine-wheel** - Four directions ceremonial wisdom
- **storytelling** - Story generation with NCP

## License

MIT

## Author

J.Guillaume D.-Isabelle <jgi@jgwill.com>
