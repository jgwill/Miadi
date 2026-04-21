# Platform Needs — Beyond the A–P Ship List

> **Scope.** This catalog collects platform needs surfaced by a survey of `/a/src/Miadi-18/rispecs/` that are adjacent to the milestone-chain work (items A–P) but **not in the 10-loop ship plan**. Treat these as **next-session seeds**, not current-loop work. Each entry cites a rispec file so future agents can trace the source.
>
> **Do not add these to SHIP-TRACKING in `pde-534a894e-5ba5-4552-9c57-eb209f4d2120.md`.** Keep the A–P list focused. When loops 5–10 are done and the operator opens a new session, promote whichever of Q–Y matters next.

---

## Q — Milestone subchart schema versioning

**Source:** `rispecs/coaia-narrative-integration.spec.md` §Sync Workflow; `.kin.md` on schema authority.

**Gap.** Subchart files `.coaia/milestone-<N>-<owner>-<repo>.jsonl` are written against whatever Entity/Relation types `lib/coaia/` has at write time. No version stamp. If the local mirror drifts from `lib/coaia-narrative/` (submodule authority), old subcharts become unparseable and item P's gist export will fail silently.

**Desired state.** Each subchart initialization writes a header line `{"schemaVersion": "<hash or semver>", "initializedAt": "<iso>"}`. Chain Redis key carries `schemaVersion`. CI diff-check between `lib/coaia/types.ts` and submodule catches drift before it ships.

**Files to touch.** `lib/coaia/`, chart-init API route, `.github-hooks/milestone_issue_handler` (chart init call), add `scripts/check-coaia-drift.sh`.

---

## R — STC mention routing for milestone context

**Source:** `rispecs/stc-bot-monitoring/STATUS.md` §Phase 1 / Phase 2.

**Gap.** `stcgoal` / `stcissue` / `stcmastery` bots capture mentions scoped by *issue+repo+bot+date*. When an issue is demilestoned (item K), its prior bot mentions remain attached to that issue — but the milestone they informed no longer owns them. Cross-repo "what did STC bots say about milestone M?" has no answer.

**Desired state.** Bot-mention records gain `milestoneNumber` + `milestoneKey` at capture time. `listSTCMentions({milestoneNumber})` filter. On demilestone, the question "do mentions follow the issue or stay with the milestone?" is answered by policy (recommend: mentions stay with milestone subchart as history; issue gets fresh slate on re-milestone).

**Files.** `app/api/stc/*/route.ts`, `lib/stc-bot-types.ts`, Redis keys `stc:mentions:milestone:<key>`.

---

## S — Three-universe perspectives on milestone-close ceremony

**Source:** `rispecs/github-hooks/MIGRATION.md` §Three-Universe Analysis; `rispecs/Mino-Bimaadizi-Daa/`.

**Gap.** Item P proposes a mino gist export on milestone close — but a gist is a flat artifact. Every episode in `stories/multiverse_3act_2512012121/` has Engineer/Ceremony/Story perspectives. A milestone close should, too.

**Desired state.** When `.github-hooks/milestone` fires on `closed` and then on `archived`, it:
  1. Composes Engineer view (what shipped, commits, PRs, chain lineage),
  2. Composes Ceremony view (direction, medicines, relational edges, Wilson alignment),
  3. Composes Story view (narrative arc, beats, three-act position),
  4. Creates a mino gist with all three perspectives (either as sections or as separate gists with `related_to` edges).

**Files.** `.github-hooks/milestone` + new handler `handlers/milestone_close_ceremony.sh`, reuse mino-mcp `generate_perspective` patterns.

---

## T — PDE web UI API surface

**Source:** `rispecs/pde-web-ui/SPEC.md` §API Routes; STATUS = Not Started.

**Gap.** Spec requires `GET /api/pde/list`, `GET /api/pde/{uuid}`, `/pde` dashboard. None of the milestone-chain work builds these. Operators have no visual of what's in `pde:decompositions:*` or how a milestone chain's children connect.

**Desired state.** Ship the minimum that surfaces the milestone-chain lineage:
  - `GET /api/pde/list?milestone=<N>&repository=<owner/repo>` → children for that chain.
  - `GET /api/pde/{uuid}` → single PDE with parent, siblings, `validationScores`.
  - `/pde` page with milestone filter + Four-Directions action-stack panel per PDE.

**Files.** `app/api/pde/list/route.ts` (new), `app/api/pde/[uuid]/route.ts` (new), `app/pde/page.tsx` (new).

---

## U — Recursion guard ("Keeper of the Web") for milestone-chain events

**Source:** `rispecs/Mino-Bimaadizi-Daa/README.md` commit `d47b14ee`.

**Gap.** Nothing prevents a cascade: milestone-close ceremony posts a gist → gist triggers webhook → webhook re-opens an issue → re-milestone event → attach-child → re-close. The platform has no loop detector for milestone-chain events.

**Desired state.** Per-webhook-event dedup table in Redis keyed by `(eventType, actionId, repository, milestoneNumber)` with a 60s TTL. Handler returns early if event fingerprint seen. Plus a per-chain "event counter" — if a chain fires > N state transitions in T seconds, quarantine it and page the operator.

**Files.** `lib/webhook-dedup.ts` (new), hook entry points.

---

## V — QMD semantic queryability on milestone-chain events

**Source:** `rispecs/github-hooks/MIGRATION.md` §84-93 (QMD + PDE + STC replaced Redis+Langfuse for semantic memory).

**Gap.** Redis stores the milestone chain state (hot), Neon shadows it (durable), but nothing indexes the *narrative content* — the observations, the PDE text, the bot mentions — for semantic search. "What did we learn about chart routing across all milestones?" has no answer.

**Desired state.** Each chain lifecycle event (created, attach, detach, close) emits an episodic memory record into QMD (or the equivalent successor in OpenClaw). Schema uses the 7 episodic types from MIGRATION.md §191.

**Files.** `lib/episodic-memory.ts` (new), wire from `pde-redis.ts` mutations.

---

## W — Hook migration readiness (OpenClaw target)

**Source:** `rispecs/github-hooks/CLAUDE.md` + `MIGRATION.md`.

**Gap.** `.github-hooks/*` is sunset per the migration doc — items A–P all build on deprecated infra. No inventory of which handlers port cleanly and which are Miadi-specific.

**Desired state.** A one-pass audit: for each `.github-hooks/*` handler, tag as `portable | miadi-specific | rewrite-needed`. Produce `rispecs/github-hooks/MIGRATION-MATRIX.md`. Do not port yet — just inventory. Migration belongs to a later session.

---

## X — Postgres as primary (elevate Neon shadow)

**Source:** `rispecs/milestone-chart-routing.rispec.md:82` explicitly defers Postgres.

**Gap.** Neon shadow exists for `get-or-create`, `attach-child`, `detach-child`, `update-status`, `reconcile-count` but is never the authoritative path. Redis TTL eviction → chain disappears until something reads and falls back to Neon. Between eviction and read, new events see an empty chain.

**Desired state.** Either (a) remove TTL on chain keys (chains are bounded per milestone — size is fine), or (b) flip Redis from authoritative to hot-cache, with Neon as source of truth. Option (a) is cheap and ships in 1 loop; option (b) is a real migration.

**Files.** `lib/pde-redis.ts`, `lib/pde-neon.ts`, a decision doc in `rispecs/`.

---

## Y — Langfuse tracing for milestone-chain lifecycle

**Source:** `rispecs/milestone-chart-routing.rispec.md:84` explicitly defers tracing.

**Gap.** `trace()` calls exist in the API route but dev has no observability board for milestone-chain events. When a subagent claims "item K is fixed," there's no dashboard to verify attach/detach rates, error rates, or lag.

**Desired state.** Emit structured events to Langfuse: `pde.milestone.chain.created`, `...attach`, `...detach`, `...close`, `...archive` with chain key as tag. Dashboard: events-per-minute, error rate, median attach→detach lifespan per chain.

**Files.** `lib/tracer.ts` (extend), `app/api/pde/milestone-chain/route.ts`.

---

## AA — Invalid-JSON recovery handler (blocked on `jgwill/src#454`)

**Source:** Live test 2026-04-19 — issue #27 attached to `jgwill/dummass` M#9 triggered miaco child decomposition that returned `Error: Invalid JSON: Unterminated fractional number at position 1801`. Engine session was alive and correct; only the final JSON emission was malformed. Current webhook silently drops the decomposition on parse failure.

**Upstream dep.** `jgwill/src#454` — "miaco: non-interactive prompt injection into existing PDE session." Filed 2026-04-19 as child of `#448`. **SHIPPED as `mia-co@0.7.1` on 2026-04-19.** Final CLI shape: `miaco steer --pde <uuid> --prompt <text>` (top-level subcommand, NOT `miaco decompose steer` — renamed because steering serves purposes beyond decomposition). AA is now UNBLOCKED — ready to implement.

**Verified capabilities of `miaco steer` in 0.7.1** (run `miaco steer --help` to confirm):
- `--pde <uuid>` — resolves the PDE directory, reads engine + session_id from meta.json
- `-p, --prompt <text>` — non-interactive prompt injection
- `-e, --engine <engine>` — override engine (copilot | claude | gemini | codex); defaults to the PDE's stored engine
- `-m, --model <model>` — override model
- `-w, --workdir <path>` — workdir for .pde/ storage
- `--format <text|json>` / `--json` — structured output
- `--no-persist` — skip writing `steers/<timestamp>.md` artifact (default: persist)

**Gap.** `.github-hooks/milestone_issue_handler` captures miaco stdout/stderr, greps for a UUID, and if missing leaves the child with a synthetic placeholder. No error propagation to operator, no retry path, no STC beat emitted on failure. The LLM's reasoning is abandoned.

**Desired state.**
1. After miaco child invocation, detect `Invalid JSON` (or generic non-zero exit) patterns in stderr/stdout.
2. If the partial child PDE directory was created (common — miaco writes meta.json early), fire `miaco steer --pde <child-uuid> --prompt "Your last output contained invalid JSON. Re-emit only the decomposition as a single JSON object, no prose, no markdown fences. Schema: decomposition v2."` — capture the re-emitted JSON, write it into the child PDE directory.
3. If no child dir exists, log the miaco stderr tail into the chain's Redis entry under `children[].lastError` and emit STC beat `{event: "decomposition-failed", issueNumber, reason: "<truncated stderr>"}` on the milestone subchart.
4. Expose admin action `POST /api/pde/milestone-chain { action: "retry-child-decomposition", milestoneNumber, issueNumber }` so operator can re-fire via curl or the future `/pde` web UI (item T).

**Files to touch.**
- `.github-hooks/milestone_issue_handler` — add error-detection block after child miaco call, add steer-retry logic.
- `app/api/pde/milestone-chain/route.ts` — add `retry-child-decomposition` action.
- `lib/coaia/` — STC beat type for decomposition-failed.

**Oracle.**
1. Rig a test PDE that returns intentionally-broken JSON (e.g., via `MIACO_FORCE_BAD_JSON=1` flag on a test build, or a fixture prompt known to produce invalid output).
2. Webhook fires → first miaco call fails with Invalid JSON → handler detects, fires `miaco steer` with the re-prompt.
3. Child PDE directory ends up with valid JSON decomposition; STC subchart has no `decomposition-failed` beat (because recovery succeeded).
4. If retry also fails, STC beat is emitted with `reason: "retry also failed: <reason>"` and child stays synthetic in Redis — but now visible in the subchart, not silently lost.

**Downstream value (per operator note).** The same `miaco steer` primitive that AA consumes for error recovery also powers:
- `/pde` web UI prompt box — operator types a follow-up against an existing PDE, fires it as a steer call.
- Milestone-close ceremony reflection (item S extension) — steer each child session for "what did we learn."
- Agentic coordinator chains without new session spawns.

This means AA is not a narrow bug-fix — it's the Miadi-side harness for a durable capability. Worth doing properly when unblocked.

**Non-goals.**
- Don't retry more than once per child per webhook. Infinite loops are worse than silent failure.
- Don't try to "fix" the JSON ourselves (e.g., regex-repair the unterminated number). Always go back to the session.
- Don't block the webhook response on the retry — fire it async, update Redis when it returns.

**Unblock signal.** ✅ UNBLOCKED as of 2026-04-19. `miaco steer --help` returns a real help page on `mia-co@0.7.1+`. package.json already bumped to `^0.7.1`. **0.7.1 is the hard minimum** — 0.7.0 exposed steer as `miaco decompose steer` (renamed top-level in 0.7.1). Any AA implementation must assume `miaco steer` directly. Ready to implement AA next loop.

---

## Prioritization guidance for next session

When opening the next session after loops 5–10 complete, **do not auto-ship Q–Y**. Let the operator pick 3–5 based on the state of the platform then. Recommended starter trio:

1. **T (PDE web UI APIs)** — gives operators eyes on the chain lineage; biggest leverage per LOC.
2. **W (migration matrix)** — prevents further investment in sunset infra.
3. **Q (schema versioning)** — prevents a silent data-rot failure mode before it bites.

The others (R, S, U, V, X, Y) wait for a concrete trigger — an incident, a UI ask, or a ceremony design session.

---

**Kept out of this file on purpose:** anything already in A–P, anything in the three _archived_* rispecs, anything that would duplicate `validation-checklist.md` oracles. If you catch yourself pasting an oracle block here, move it back to the checklist.
  
