# Miadi Profile Deployment — Master Specification

**Document ID**: miadi-profile-deployment-master-spec-v0.3  
**Status**: Draft  
**Phase**: Mighty Eagle

---

## Core Creative Intent

Create a simple way to describe any Miadi runtime through a **deployment profile**.

A deployment profile should make explicit:
- where Miadi runs
- what environment it serves
- what responsibilities it owns
- what responsibilities it does not own

---

## Desired Outcome

Miadi can run across multiple places without hidden assumptions.

A contributor should be able to say:
- this deployment is `vercel-production`
- this deployment is `host-lab`
- this deployment is `host-production`

and know what each one is responsible for.

---

## Current Reality

- Miadi already spans more than one runtime context.
- Older assumptions still appear in paths like `/a/src/Miadi-18` and `/src/Miadi`.
- A newer host uses `/workspace/repos/jgwill/Miadi`.
- Vercel and self-hosted roles both exist, but their boundaries are still implicit.

---

## RISE Framework

### R — Reverse-engineer
What already exists:
- public web deployment
- self-hosted runtime behavior
- webhook processing
- local operational scripts
- repo-oriented local workspace structure

### I — Intent-extract
What wants to emerge:
- Miadi should support more than one valid deployment shape
- Vercel should have a clear edge role
- self-hosted machines should have a clear runtime role
- deployment identity should be explicit instead of accidental

### S — Specify
A deployment profile is defined by:
- **host** — where it runs
- **environment** — `lab`, `staging`, `production`, `dev`
- **runtime kind** — `edge` or `host`
- **owned responsibilities**
- **excluded responsibilities**

### E — Export
This specification should later guide:
- Gaia installer/runtime configuration
- Miadi environment and webhook configuration
- repo-sync behavior on host runtimes
- documentation for future deployments

---

## Core Definitions

### Host
The machine or runtime substrate where Miadi runs.

Examples:
- Vercel
- gaia.jgwill.com
- another workstation or VPS

### Environment
The role of the deployment.

Examples:
- `lab`
- `staging`
- `production`
- `dev`

### Runtime Kind
The class of runtime.

Values:
- `edge`
- `host`

### Deployment Profile
A named contract combining host, environment, runtime kind, and responsibility boundaries.

Examples:
- `vercel-production`
- `host-lab`
- `host-production`

---

## Profile Contract

Minimum fields:

```env
MIADI_PROFILE_NAME=host-lab
MIADI_HOST_NAME=lab-01
MIADI_ENVIRONMENT=lab
MIADI_RUNTIME_KIND=host
MIADI_PROJECT_DIR=/workspace/repos/jgwill/Miadi
MIADI_CLONE_ROOT=/workspace/repos
MIADI_PUBLIC_BASE_URL=https://example.ngrok-free.app
MIADI_WEBHOOK_BASE_URL=https://example.ngrok-free.app/api/workflow/webhook
MIADI_PORT=3335
```

Optional fields:

```env
MIADI_SYSTEMD_SERVICE_NAME=miadi-server
MIADI_NGROK_TUNNEL_NAME=...
GITHUB_WEBHOOK_SECRET=...
MIADI_REPO_SYNC_ENABLED=1
MIADI_REPO_SYNC_MODE=allowlist
MIADI_ALLOWED_REPOS=jgwill/Miadi,jgwill/gaia
```

---

## Canonical Profiles

### Edge Profile
Example:
- `vercel-production`

Owns:
- public UI
- docs
- public API surface
- webhook ingress
- event normalization

Does not own:
- local git clone/update
- `/workspace/repos` management
- systemd
- privileged host actions

### Host Runtime Profile
Examples:
- `host-lab`
- `host-production`

Owns:
- local repo sync
- `/workspace/repos/<owner>/<repo>`
- service supervision
- hook execution
- local agents/workers

---

## Responsibility Rule

> If it needs local disk, local git checkout, or systemd, it belongs to a host runtime profile.

---

## Simple Example Profiles

### `vercel-production`
```yaml
runtimeKind: edge
environment: production
owns:
  - public-ui
  - docs
  - webhook-ingress
  - api-surface
```

### `host-lab`
```yaml
runtimeKind: host
environment: lab
projectDir: /workspace/repos/jgwill/Miadi
cloneRoot: /workspace/repos
owns:
  - repo-sync
  - hook-execution
  - local-agents
  - service-runtime
```

---

## Export Direction

### Gaia side
Gaia should install and configure host runtime profiles.

### Miadi side
Miadi should understand deployment-profile values and act accordingly.

### Vercel side
Vercel should be treated as a valid edge profile, not as the owner of local runtime behavior.

---

## Closing

This specification creates a simple language for plurality:
Miadi is not one setup repeated forever, but one system capable of multiple valid deployment profiles.
