# Multi-Host Deployment Specification

## Overview

MiaDi supports multiple deployment environments controlled by the `MIADI_HOST_TYPE` environment variable. This specification documents behavioral differences and coordination patterns across host types.

## Host Types

### `cloud` (Production/Vercel)

\`\`\`
MIADI_HOST_TYPE=cloud
\`\`\`

**Characteristics:**
- Serverless execution model
- No persistent filesystem access
- Redis as primary state store
- Webhook payloads stored for replay/debugging
- No local .githook/ execution
- Automatic scaling via Vercel

**Behavioral Differences:**
- Verbose logging: disabled
- Filesystem logging: disabled
- Full webhook payload storage: enabled
- Githook execution: disabled (cloud receives events, doesn't execute local scripts)
- Base URL: derived from VERCEL_URL or BASE_URL env

### `local` (Developer Machine)

\`\`\`
MIADI_HOST_TYPE=local
\`\`\`

**Characteristics:**
- Persistent process model
- Full filesystem access
- Redis optional (can use local Redis or mock)
- .githook/ scripts execute directly
- Single instance

**Behavioral Differences:**
- Verbose logging: enabled
- Filesystem logging: enabled
- Full webhook payload storage: enabled
- Githook execution: enabled
- Base URL: localhost:3000 (default)

---

## Webhook Processing Differences

### Cloud Mode
1. Receive webhook at `/api/github-webhook`
2. Store full payload in Redis: `webhook:github:{delivery_id}`
3. Extract event data, process via workflow engine
4. Trigger QStash callbacks for async work
5. NO local script execution

### Local Mode
1. Receive webhook at `/api/github-webhook`
2. Store payload in Redis AND optionally to filesystem log
3. Extract event data, process via workflow engine
4. Execute relevant `.githook/{event}.sh` scripts
5. Local ngrok or similar for tunnel

---

## .githook/ Behavior

The `.githook/` directory contains shell scripts triggered by GitHub events.

| Script | Cloud | Local |
|--------|-------|-------|
| `push.sh` | Skipped | Executed |
| `pull_request.sh` | Skipped | Executed |
| `issues.sh` | Skipped | Executed |
| `issue_comment.sh` | Skipped | Executed |

**Cloud alternative:** QStash workflows handle async processing instead of shell scripts.

---

## Configuration Detection

\`\`\`typescript
import { getHostType, isCloud, isLocal, getHostDefaults } from '@/lib/host-config';

// Runtime detection
if (isCloud()) {
  // Use QStash for async work
}

if (isLocal()) {
  // Execute shell scripts directly
}

// Get all defaults
const defaults = getHostDefaults();
console.log(defaults.baseUrl);
\`\`\`

---

## Multi-Instance Coordination (Future)

### Regional Deployment Pattern

When scaling to multiple cloud instances:

\`\`\`
MIADI_HOST_TYPE=cloud
MIADI_REGION=us-east-1
MIADI_INSTANCE_ID=auto
\`\`\`

**Coordination mechanisms:**
- Redis pub/sub for cross-instance events
- Upstash QStash for reliable delivery
- Leader election via Redis SETNX for singleton tasks

### Cluster Pattern

\`\`\`
┌─────────────────────────────────────────────────────────┐
│                    Load Balancer                        │
└─────────────────────────────────────────────────────────┘
         │                    │                    │
         ▼                    ▼                    ▼
┌─────────────┐      ┌─────────────┐      ┌─────────────┐
│  Instance A │      │  Instance B │      │  Instance C │
│  (cloud)    │      │  (cloud)    │      │  (cloud)    │
└─────────────┘      └─────────────┘      └─────────────┘
         │                    │                    │
         └────────────────────┼────────────────────┘
                              ▼
                    ┌─────────────────┐
                    │   Upstash KV    │
                    │   (shared)      │
                    └─────────────────┘
\`\`\`

---

## Environment Variables

| Variable | Required | Cloud Default | Local Default |
|----------|----------|---------------|---------------|
| `MIADI_HOST_TYPE` | Yes | `cloud` | `local` |
| `BASE_URL` | No | Auto from VERCEL_URL | `http://localhost:3000` |
| `VERCEL_URL` | Auto | Set by Vercel | N/A |
| `KV_REST_API_URL` | Yes (cloud) | Integration | Optional |
| `KV_REST_API_TOKEN` | Yes (cloud) | Integration | Optional |

---

## Migration Checklist

When adding new features, consider:

- [ ] Does this feature depend on filesystem access? Guard with `isLocal()`
- [ ] Does this feature need async processing? Use QStash in cloud, direct call locally
- [ ] Does this store data? Ensure Redis works in both modes
- [ ] Does this execute scripts? Guard with `getHostDefaults().executeGithooks`
- [ ] Does this log extensively? Use `hostLog()` helper

---

## Status

- [x] Basic host detection
- [x] Host defaults configuration
- [x] Conditional execution helpers
- [ ] Regional deployment support
- [ ] Multi-instance coordination
- [ ] Leader election
