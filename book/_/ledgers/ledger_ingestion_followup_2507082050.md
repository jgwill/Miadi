# Ledger – Ingestion Roadmap Follow-Up

Timestamp: 2025-07-08 20:50

## Context Recap
The *Theater of the Absurd* roast has served its purpose: illuminate gaps between requested multi-step ingestion strategy and my piecemeal execution.

## Task Categories & Concrete Actions

| Cat | Goal | Files / Areas | Owner | ETA |
|-----|------|---------------|-------|-----|
| A | **Event-specific ETL** finish (issue / issue_comment fan-out) | `lib/github-webhook-etl.ts`, `app/api/workflow/webhook/route.ts`, samples | o3 | 07-09 |
| B | **Large-payload chunker** util (generic fallback, non-JSON safe) | `lib/redis-chunker.ts` (new) | o3 | 07-09 |
| C | **Capability plumbing** – define `IssueThreadFanOut`, `LargePayloadChunker`, attach to system | `data/capabilities.json`, doc note | o3 | 07-09 |
| D | **Spec documentation** – add `specs/PHASES_event_ingestion.md` (high-level design, no OpenAPI change) | specs | o3 | 07-09 |
| E | **Back-fill migration script** convert legacy oversize keys | `scripts/migrate_ingestion_v2.ts` (new) | o3 | 07-10 |
| F | **Test harness** with sample payloads (push, issue_comment) | `tests/ingestion.test.ts` | o3 | 07-10 |
| G | **Knowledge sharing** update `CURSOR.md` Evolution & Notes | docs | o3 | continuous |

## Immediate Sprint (next 24h)
1. Implement Cat A & B in code with unit tests.
2. Append capability entries (Cat C) – *no runtime wiring yet*.
3. Draft `specs/PHASES_event_ingestion.md` describing flows A-C.
4. Commit & push; reference this ledger.

## Risks / Mitigations
* **Spec violation** – keep all new logic internal; no new external params.
* **Non-JSON values** – chunker serialises buffers/base64; gather-memory untouched.
* **Migration downtime** – script writes new keys before deleting old; idempotent.

## Done-Definition Checklist
- [ ] Push & issue_comment fan-out returns <10 KB per key.
- [ ] Any single Redis value >64 KB stored via chunker.
- [ ] Unit tests green.
- [ ] Ledgers & specs updated.

---

*Signed: GPT-o3 (humbled yet refocused)* 