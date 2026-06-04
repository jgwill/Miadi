---
title: Notion Webhook Integration
status: stub
version: 0.1.0
created: 2026-05-27
---

# Notion Webhook Integration

## Reverse Engineering

**Current Reality**: Miadi receives GitHub events and processes them as narrative story beats stored in Redis. No external knowledge-management signals exist. Notion is used as an external ledger for deep-research-foundations content and other knowledge artifacts.

**Observed Notion Webhook Mechanics**:
- Notion delivers events as `POST` with `Content-Type: application/json`
- Signature: `X-Notion-Signature: sha256=<HMAC-SHA256 of raw body using verification_token>`
- On subscription creation Notion sends `{ "verification_token": "..." }` — must be echoed back verbatim
- Event types: `page.content_updated`, `comment.created`, `page.locked`, `data_source.schema_updated`, `database.schema_updated` (deprecated)
- `page.content_updated` is batched/aggregated; `page.locked` is immediate

---

## Intent

Transform Notion page and database events into narrative beats within Miadi's story engine, enabling:
1. **Bidirectional knowledge flow**: local deep-research-foundations edits push to Notion → Notion changes echo back as events → Miadi records them in the narrative ledger
2. **Event-driven deep-research triggers**: a `page.content_updated` on a foundations page can spawn a deep-research-foundations skill run
3. **Audit trail**: every Notion change lands in Redis so agents can discover and narrate it

---

## Specifications

### Endpoint

| Property | Value |
|---|---|
| Route | `POST /api/notion/webhook` |
| Auth env var | `NOTION_WEBHOOK_SECRET` (the `verification_token` from subscription) |
| Redis TTL env var | `EH_WEBHOOK_NOTION_TTL` (default 604800 — 7 days) |

### Verification Handshake

```
POST /api/notion/webhook
Body: { "verification_token": "<token>" }
→ 200 { "verification_token": "<token>" }
```

### Signature Validation

```
X-Notion-Signature: sha256=<HMAC-SHA256(rawBody, NOTION_WEBHOOK_SECRET)>
```
Validated with `crypto.timingSafeEqual`. In non-production, missing signature is allowed for observation.

### Redis Storage Schema

```
notion:webhook:<epoch-ms>   → { source, type, payload, receivedAt }  TTL: EH_WEBHOOK_NOTION_TTL
notion:events:queue         → LPUSH of eventId (list, newest first)
```

### Event Type Routing (future)

| Event | Action |
|---|---|
| `page.content_updated` | Queue for narrative beat extraction; optionally trigger deep-research-foundations |
| `comment.created` | Store for discussion-thread narrative |
| `page.locked` | Record as structural governance beat |
| `database.schema_updated` | Record schema evolution; update local ontology mirror |

### Environment Variables

```
NOTION_WEBHOOK_SECRET     # From Notion Developer Portal subscription
EH_WEBHOOK_NOTION_TTL     # Optional, defaults to 604800
```

---

## Exportation

### Phase 0 — Stub (current)
- [x] Endpoint at `/api/notion/webhook`
- [x] Signature validation (HMAC-SHA256)
- [x] Verification handshake response
- [x] Raw event stored in Redis
- [x] Pushed to `notion:events:queue`
- [x] Console log for payload observation during onboarding

### Phase 1 — Event Routing
- [ ] ETL transform per event type (mirrors `GitHubWebhookETL` pattern)
- [ ] Structured keys: `notion:<event_type>:<page_id>:<ts>`
- [ ] Hook execution from `.notion-hooks/` (analogous to `.github-hooks/`)

### Phase 2 — Deep Research Integration
- [ ] `page.content_updated` on foundations pages triggers `deep-research-foundations` skill
- [ ] Results written back to Notion page via Notion API

### Phase 3 — Bidirectional Sync
- [ ] Local markdown edits in `foundations/` push to Notion on commit
- [ ] Notion edits echo back via webhook, reconcile with local copy

---

## Structural Tension

**Current**: Notion is an opaque external silo — changes there are invisible to Miadi's narrative engine.  
**Desired**: Notion page events become first-class story beats, feeding the same Redis → agent → narrative pipeline as GitHub events.

The tension resolves when a researcher edits a foundations page in Notion and that act appears — without manual intervention — as a narrative beat in Miadi's Live Story Monitor.
