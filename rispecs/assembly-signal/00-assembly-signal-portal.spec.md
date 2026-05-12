# Assembly Signal Portal — RISE-Lite Specification

Related issue: <https://github.com/jgwill/Miadi/issues/321>

Pattern references:

- <https://github.com/jgwill/EchoThreads/issues/439>
- <https://github.com/jgwill/EchoThreads/issues/440>

## Creative Intent

Miadi needs a small local-first lane where any agent, script, or operator can publish a useful signal into one shared backlog. The signal should be visible in the browser, markable as handled, and speakable through the browser when audible review is useful.

## Structural Tension

| Pole | State |
| --- | --- |
| Current Reality | Agent work appears across logs, chat, Redis-backed workflows, and GitHub events. A lightweight shared handoff lane is not obvious. |
| Desired Outcome | Any process can append a message, and the operator can review one compact portal for status, risks, decisions, handoffs, and requests. |
| Natural Resolution | Manifest append -> API read -> portal refresh -> handled-state mutation. |

## Scope

Core implementation:

- File-backed manifest at `.miadi/assembly-signal/manifest.json` by default.
- `GET /api/assembly-signal` returns manifest state, personas, and unhandled count.
- `POST /api/assembly-signal` appends one signal.
- `PATCH /api/assembly-signal` marks one or all signals handled.
- `node scripts/assembly-signal-publish.mjs` appends one signal directly from shell.
- `/assembly-signal` presents the backlog and browser speech-synthesis review.

Deferred:

- WebSocket/SSE fan-out.
- Generated MP3/TTS assets.
- Notification permission flow.
- GitHub webhook routing into the manifest.

## Data Model

```ts
interface AssemblySignal {
  id: string
  timestamp: string
  persona: string
  kind: "status" | "handoff" | "decision" | "risk" | "request" | "note"
  text: string
  source?: string
  workingDirectory?: string
  handled: boolean
  handledAt?: string
}
```

## Usage

```bash
node scripts/assembly-signal-publish.mjs --persona mia --kind handoff --text "Review the PR once checks finish."
```

```bash
curl -X POST http://localhost:3335/api/assembly-signal \
  -H 'Content-Type: application/json' \
  -d '{"persona":"miette","kind":"request","text":"Capture the story of this release."}'
```
