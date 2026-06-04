# AGENTS.md - 2605271623--232924f5-a04b-4ae4-a2fe-ccb530a01360 - Notion.so webhooks and deep-research-foundations relationship

Issue: jgwill/Miadi#360

## What was done

- Created `app/api/notion/webhook/route.ts` — stub endpoint ready to receive Notion events
  - HMAC-SHA256 signature validation (`X-Notion-Signature`)
  - Verification handshake echo (required by Notion on subscription)
  - Raw event stored in Redis under `notion:webhook:<ts>` with `EH_WEBHOOK_NOTION_TTL`
  - Pushed to `notion:events:queue` for agent pickup
  - Console log for payload observation during onboarding

- Created `rispecs/notion-webhook/notion-webhook.spec.md` — RISE spec phases 0→3

- Cherry-picked three commits to bring in `skills/deep-research-foundations/` and `foundations/`:
  - `fa6bf7ff` — import original deep-research and foundations skill
  - `a8234280` — storyweaver foundations closure protocol + `foundations/` tree
  - `9f45e7a3` — canonicalize deep-research-foundations stewardship contract

## Next steps

1. Set `NOTION_WEBHOOK_SECRET` env var on dev host (get from Notion Developer Portal after registering the webhook)
2. Register webhook URL: `https://<host>/api/notion/webhook`
3. Observe first real payload in console / Redis to validate schema assumptions
4. Implement Phase 1 ETL per event type

## Structural Tension

Notion holds knowledge that Miadi cannot see. The webhook endpoint is the opening of that channel.
