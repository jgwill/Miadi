# RISE: GitHub App Installation Webhook Handler

## Reverse Engineering

### Current Reality
- The Miadi webhook system (`/api/workflow/webhook`) handles GitHub events via `.github-hooks/` scripts
- Existing hooks: `ping`, `push`, `issues`, `issue_comment`, `label`, `sub_issues`, `newsessionuuid`, `stc*`
- The GitHub App `copiworkspace` is configured but has **no Webhook URL set** (empty field)
- No `installation` event handler exists — app install/uninstall events are silently dropped
- No registry tracks which accounts/orgs have the app installed or which repos it has access to

### Structural Patterns Observed
- Each webhook event type → executable script in `.github-hooks/{event_type}`
- Hook receives ETL-transformed payload via stdin + env vars (`WEBHOOK_*`)
- Redis stores raw events (`github:webhook:{timestamp}`) and structured keys
- Ping hook already clones repos on webhook registration — installation hook follows same pattern

## Intent

### Desired State
A **persistent installation registry** that:
1. Records every GitHub App installation lifecycle event (`created`, `deleted`, `suspend`, `unsuspend`, `new_permissions_accepted`)
2. Maintains a live index of active installations with their granted repositories
3. Provides a queryable API to answer: "Who has our app installed? On which repos? Since when?"
4. Enables future automation: auto-onboarding, repo cloning, STC workspace provisioning

### Tension to Resolve
Without an installation registry, the system has no awareness of its own deployment surface. It cannot know which organizations trust it, which repos it can act on, or when access was revoked. This is foundational infrastructure for any GitHub App that processes webhooks per-installation.

## Specifications

### 1. Webhook Configuration

**Webhook URL** (set in GitHub App settings):
\`\`\`
https://{DEPLOYMENT_HOST}/api/workflow/webhook
\`\`\`

**Events to subscribe to:**
- `installation` — App installed/uninstalled/suspended
- `installation_repositories` — Repos added/removed from existing installation
- All existing events (`push`, `issues`, `issue_comment`, etc.)

**Secret:** Use existing `GITHUB_WEBHOOK_SECRET` env var.

### 2. Hook Script: `.github-hooks/installation`

| Field | Value |
|-------|-------|
| **Trigger** | `x-github-event: installation` |
| **Actions** | `created`, `deleted`, `suspend`, `unsuspend`, `new_permissions_accepted` |
| **Input** | ETL-transformed payload via stdin |
| **Output** | Structured log to `/a/src/logs.miadi.log` |

**Payload fields extracted:**
- `installation.id` — Unique installation identifier
- `installation.account.login` — Org or user who installed
- `installation.account.type` — `Organization` or `User`
- `repositories[].full_name` — Repos granted access on install
- `action` — Lifecycle event
- `sender.login` — Who performed the action

### 3. Redis Installation Registry Schema

\`\`\`
# Per-installation record (hash)
installations:registry:{installation_id}
  → account_login: string
  → account_type: "Organization" | "User"
  → status: "active" | "suspended" | "deleted"
  → installed_at: ISO timestamp
  → installed_by: string (sender)
  → updated_at: ISO timestamp
  → deleted_at: ISO timestamp | null

# Active installations index (set)
installations:active
  → members: installation_id[]

# Repos per installation (set)
installations:repos:{installation_id}
  → members: "owner/repo"[]

# Reverse lookup: repo → installation
installations:by_repo:{owner}/{repo}
  → installation_id

# Event log (list, capped)
installations:events
  → [{action, installation_id, account, timestamp, sender}, ...]
\`\`\`

### 4. API Route (Future)

**`GET /api/installations`** — List active installations
\`\`\`json
{
  "installations": [
    {
      "id": 12345,
      "account": "jgwill",
      "type": "User",
      "status": "active",
      "repos": ["jgwill/Miadi", "jgwill/workspace"],
      "installed_at": "2026-03-15T18:30:00Z"
    }
  ]
}
\`\`\`

**`GET /api/installations/:id`** — Detail for one installation

### 5. Future: `installation_repositories` Hook

When repos are added/removed from an existing installation:
- `x-github-event: installation_repositories`
- Actions: `added`, `removed`
- Updates `installations:repos:{id}` set accordingly

## Exportation

### Files Created
| File | Purpose |
|------|---------|
| `.github-hooks/installation` | Bash hook — logs + clones repos on `created` |
| `rispecs/github-app-installation/github-app-installation.spec.md` | This spec |

### Files to Create (Future Iterations)
| File | Purpose |
|------|---------|
| `.github-hooks/installation_repositories` | Handle repo add/remove from existing installs |
| `app/api/installations/route.ts` | Query installation registry |
| `lib/installation-registry.ts` | Redis read/write helpers for registry |

### Configuration Required
1. Set **Webhook URL** in GitHub App settings → `https://{HOST}/api/workflow/webhook`
2. Set **Webhook Secret** → same value as `GITHUB_WEBHOOK_SECRET` env var
3. Subscribe to `installation` and `installation_repositories` events in App permissions

### Implementation Phases

**Phase 1 (Current):** Hook script receives & logs installation events, clones repos on `created`
**Phase 2:** Add Redis registry writes to the hook (or lift into route.ts like labels)
**Phase 3:** API route to query registry + `installation_repositories` hook
**Phase 4:** Auto-provision STC workspaces on install, cleanup on uninstall
