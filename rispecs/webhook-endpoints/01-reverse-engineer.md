# 01 — Reverse-engineer: the doors the factory has today

**Observed:** 2026-11-27, on hu, branch `feature/1108-claude-platform-webhooks` of jgwill/Miadi, by reading each `route.ts` header and its authentication code. Tracking: jgwill/Miadi#1111.

A *door* here is a route that an outside sender calls to push something that happened on its side. The survey read every `app/api/**/route.ts` whose path or body names a webhook, a callback, a notification or a signature check.

## Doors that receive a sender's deliveries

| # | Route today | Sender | Authenticated by | Records into | Registered at the sender |
|---|---|---|---|---|---|
| W1 | `/api/webhooks/anthropic/claude-platform` | Anthropic, platform.claude.com (Managed Agents) | Standard Webhooks headers, checked by `@anthropic-ai/sdk` `beta.webhooks.unwrap`, `ANTHROPIC_WEBHOOK_SIGNING_KEY` | factory event ledger, `anthropic.claude-platform.<type>` | not yet (jgwill/Miadi#1108) |
| W2 | `/api/workflow/webhook` | GitHub, repository webhooks ("the ONE endpoint GitHub calls for ALL events") | `X-Hub-Signature-256`, `lib/github-signature` | Redis (Upstash) | each repository's webhook settings |
| W3 | `/api/workflow/webhook/org/[org]` | GitHub, organization webhooks | per-org secret `GITHUB_ORG_WEBHOOK_SECRET_<ORG>` | `/srv/miadi/org-events/<org>/`, once per delivery id | each organization's webhook settings (jgwill/Miadi#689) |
| W4 | `/api/ceremony/webhook/github` | GitHub, a second registration | `X-Hub-Signature-256`, `lib/github-signature` | `.mw/store` `ceremony-events.jsonl`, through `@medicine-wheel/github-ceremony` | the repositories it witnesses |
| W5 | `/api/notion/webhook` | Notion, integration webhooks | HMAC-SHA256 of the raw body, `NOTION_WEBHOOK_SECRET` | Redis | the integration's Webhooks tab |
| W6 | `/api/media-generation/elevenlabs/webhook` | ElevenLabs | `ElevenLabs-Signature: t=…,v0=…`, `MIADI_ELEVENLABS_WEBHOOK_SECRET` | the job's take, and the factory event ledger as `elevenlabs.<type>` | ElevenLabs' developer dashboard (jgwill/Miadi#1036) |
| W7 | `/api/workflow/langfuse/webhook` | Langfuse, Web Callouts | the Miadi writer bearer token, set in the callout | Redis | each callout's configuration (jgwill/Miadi#637) |
| W8 | `/api/workflow/smswebhook` | VoIP.ms, SMS by JSON POST | a secret in the URL, `lib/sms-intake` | Redis | the DID's SMS settings |
| W9 | `/api/workflow/smscallback` | VoIP.ms, SMS URL callback by GET | a secret in the URL, `lib/sms-intake` | Redis | the DID's SMS settings |
| W10 | `/api/factory/review-events` | the review service (first-party, a v0 project) | `x-miadi-signature: sha256=…`, `MIADI_FACTORY_WEBHOOK_SECRET` | factory event ledger (`review.created`) | the review service's code (jgwill/Miadi#995) |
| W11 | `/api/factory/review-ready` | the review service | same as W10 | Deep Diver readiness (jgwill/Miadi#775) | same as W10 |
| W12 | `/api/factory/review-workflow` (POST; its GET is a catalog the service reads) | the review service | same as W10 | workflow routing (jgwill/Miadi#818) | same as W10 |

## Routes that look like doors and are calls from Miadi's own side

| # | Route today | Caller | Authenticated by |
|---|---|---|---|
| C1 | `/api/pde/webhook` | `mcp-miadi-code-pde`, Miadi's own tool | Miadi writer bearer token |
| C2 | `/api/workflow/agent-notify` | Miadi agents | Miadi writer bearer token |
| C3 | `/api/workflow/notify` | Miadi agents, through Upstash Workflow | Miadi writer bearer token |

## What the survey shows

- The first segment after `/api` names the **sender** in W5, the **consumer** in W2, W3, W4, W6, W7 and W10 to W12 (`workflow`, `ceremony`, `media-generation`, `factory`), and the **kind of route** in W1 (`webhooks`).
- The word `webhook` sits before the provider (W4), after it (W5, W6, W7), alone (W2), glued to another word (W8) or is absent (W9 to W12).
- One GitHub source reaches two doors (W2 and W4), each verifying and storing on its own.
- One sender reaches three doors (W10 to W12), and VoIP.ms reaches two for the same SMS (W8 by POST, W9 by GET).
- Four stores receive deliveries: Redis, `/srv/miadi/org-events`, `.mw/store` and the factory event ledger (`MIADI_EVENTS_DIR`, `lib/factory-events.ts`). Only W1 and W6 record into the ledger, each with its own prefix rule.
- Secrets are named `<PROVIDER>_WEBHOOK_SECRET` (W5), `MIADI_<PROVIDER>_WEBHOOK_SECRET` (W6), `<PROVIDER>_ORG_WEBHOOK_SECRET_<ORG>` (W3), `MIADI_FACTORY_WEBHOOK_SECRET` (W10 to W12) and the SDK's `ANTHROPIC_WEBHOOK_SIGNING_KEY` (W1).
- The doors that came last (W6, W10, W1) share a shape: refuse with 503 when no secret is configured, verify the raw body, record before reacting, and answer with a JSON state.
