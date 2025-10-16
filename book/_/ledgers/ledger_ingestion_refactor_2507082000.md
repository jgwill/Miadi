# Ledger – GitHub Ingestion Refactor (Push Fan-Out)

Timestamp: 2025-07-08 20:00

## Intent
Reduce payload size for Spiral Agents by splitting oversized GitHub push events into:
1. A lightweight **summary** key.
2. One **sub-key per commit**.

This avoids breaking existing `/api/gather-memory` contract and keeps OpenAPI spec unchanged.

## Implementation Notes
- Added fan-out logic in `app/api/workflow/webhook/route.ts`.
- Summary key: `Workspace.<owner>.<repo>:push.<ts>` – no `commits` array (only `totalCommits`).
- Commit keys: `Workspace.<owner>.<repo>:push.<ts>:commit.<index>`.
- TTL identical to previous `storyTTL`.
- Reverted earlier field-extraction hack in `gather-memory` & `collect-memory` routes to preserve spec.

## Next Steps
- Extend ETL for other heavy events (issue_comment with large bodies).
- Back-fill existing large keys via one-off migration script.
- Add automated tests with sample payloads to verify fan-out structure. 