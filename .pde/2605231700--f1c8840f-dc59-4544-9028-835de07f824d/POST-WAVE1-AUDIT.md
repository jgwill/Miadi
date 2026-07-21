# POST-WAVE1-AUDIT: Copilot Wave 1 — plan-insight (jgwill/Miadi#354)

Date: 2026-05-23T19:59:39.199-04:00

Summary: concise audit of Wave 1 (Plan‑Insight). This report answers the requested questions, cites exact evidence from the code and PDE notes, and prescribes non-mutating validations an autonomous reviewer can run next.

---

## Verdict

Partial — wave 1 implemented a functional, platform-native Plan‑Insight API that satisfies the core ingestion, idempotency, job-state, asynchronous processing, deterministic Mia+Miette perspective generation, STC best‑effort observation, and trace stubbing. However it did not implement true multi‑agent/subagent lanes or full LLM/trace integrations; several operational and correctness risks remain before this becomes a robust autonomous loop.

---

## Prompt compliance

Q1: Did Wave 1 implement what prompt‑wave1 requested?

- Yes for the core delivery: POST `/api/session/plan-insight` (ingest + dedupe), background processing, Redis job state, GET `/api/session/plan-insight/[job_id]` (poll + result), and a deterministic Mia+Miette perspective writer. Evidence: `app/api/session/plan-insight/route.ts` (POST handler), idempotency via `sha256(session_id + plan_filename)` (computeIdempotencyKey), job queue keys (`plan-insight:job:` / `plan-insight:idempotency:`), and `generatePerspective()` producing miette_perspective.
- Partial for advanced items: full LLM generation deferred (report and `generatePerspective` use deterministic templates; see comments lines referencing "Full LLM generation deferred"). Langfuse / coaiapy integration deferred (local tracer only). STC observation is best‑effort and non‑blocking.

Conclusion: core contract implemented; advanced integrations intentionally deferred to Wave 2 per the PDE notes.

---

## Plugin / lane / subagent usage evidence

Q2: Did it actually use plugin/subagent/lane structure or merely simulate lanes in one agent?

- Implementation is single‑agent (mono-process) with simulated lanes: the PDE notes explicitly state "Single-agent implementation with explicit evidence surfaces inspected before coding." (PDE report). The code executes all steps inside `generatePerspective()` and the POST handler — there is no orchestration layer that spawns independent plugin processes or separate subagents.

Evidence:
- COPILOT‑WAVE1‑REPORT.md: "Single-agent implementation..." and explicit list of inspected lanes (route-pattern lane, STC integration lane, job-state lane, coaia/trace lane) — these were inspection lanes, not runtime workers.
- `generatePerspective()` (lib/plan-insight/generatePerspective.ts) performs: readSessionContext → buildMiaSummary → buildMietteNarrative → tryCreateStcObservation → trace stub. All done inline.
- The only external call is a best‑effort HTTP fetch to `/api/stc/charts` (tryCreateStcObservation) and the Upstash Redis client; no plugin/subagent RPCs or worker processes are used.

Conclusion: lanes were simulated in design and inspection; runtime is a single agent executing the full pipeline.

---

## Implementation quality risks

Key risks that reduce autonomy and operational reliability:

1. Background processing reliability in serverless: POST triggers background processing via `Promise.resolve().then(() => processJob(job))` (route.ts). This pattern returns 202 fast but may not complete reliably on many serverless platforms (cold-stop, container shutdown). Use a durable queue/worker instead.

2. Non-atomic idempotency check: code does `redis.get(idemRedisKey)` then later `redis.set(idemRedisKey, jobId)`. This read-then-write can race; prefer Redis SET with NX or a Lua script for atomic check-and-set.

3. Narrow idempotency key: composition is `session_id + plan_filename`. Two different plan contents with same filename in same session may collide. Consider including a content hash (e.g., sha256(plan_content)) or canonicalized metadata.

4. External call robustness: `tryCreateStcObservation` uses fetch without explicit timeouts or retries; a slow STC endpoint could degrade processing time. STC call is non‑blocking but should have controlled timeouts and backoff.

5. Trace & Langfuse integration is stubbed: trace_reference.status is always "logged" and full coaiapy integration deferred — reduces observability and automated learning loops until Wave 2.

6. Partial atomic persistence: job state and idempotency key written in Promise.all — if the Redis client fails mid-write, there is limited recovery/compensation.

7. No validator/quality gate: generated perspective is deterministic template text; no machine or human validator checks output quality or machine‑readable action items (no confidence score or schema).

8. Secrets/config safety: route permits missing expected token in non‑production; ensure production deployment enforces strict auth.

---

## User-experience / value outcomes

Q3: What user experience/value does this enable when terminal agents create plans and Mighty Eagle processes them?

- Fast acceptance & deduplication: agents (Claude/Gemini/Codex) can POST plans and get immediate 202 with job_id; duplicate submissions are rejected (409) with existing_job_id.
- Platform-perspective artifact: a ready-to-write `miette_perspective.md` (full_content) is produced and exposed via GET so hooks can write it to the session folder — this gives readable narrative + structured summary for humans and downstream tools.
- Chronicle readiness: result includes metadata (job_id, session_id, plan_path, source_agent, session_context_lines) needed to seed voice-episodes and chronicle generation pipelines as noted in PDE chronicle notes.
- Best‑effort STC observation: platform attempts to add an STC observation so the plan is witnessed by the Structural Tension Charting system (autoCommit=false to avoid accidental commits).
- Lightweight tracing: local traces are emitted so future Langfuse integration can be backfilled.

Net value: immediate platform plumbing for plan capture, persistent job state, and a first‑class perspective artifact that informs later autonomous or human workflows.

---

## Autonomous review loop proposal (how to evolve into a strong autonomous loop)

Q4: What is missing before this becomes a strong autonomous loop for Claude, Gemini, Codex, and Hermes-generated plans?

Architectural and behavioral steps required:

1. Durable orchestration: replace in-route background Promise with a durable queue (Redis streams, RQ, BullMQ, or an external worker service). Coordinator should spawn lane tasks and persist partial results.

2. Formal lane decomposition: implement lanes as independent tasks/subagents with clear input/output contracts and retry/backoff semantics:
   - Mia lane: structural analysis (prefer specialized prompt + few-shot or coder model). Output: machine‑readable summary (JSON schema), headings, section-level action-items.
   - Miette lane: narrative echo (human‑facing markdown). Output: full_content and short narrative.
   - Validator lane: schema validator & critic (checks that Mia’s action items are coherent, complete, no contradictions). Produces confidence score and pass/fail.
   - STC lane: builds/augments STC chart (optionally autoCommit depending on validator pass and policy).
   - Trace lane: Langfuse / coaiapy trace emission with full metadata.

3. Machine-readable interfaces: require every lane to produce a JSON result (schema) and a numeric confidence score. The coordinator merges outputs and runs a final automated validator that decides whether to auto-commit, ask for rework, or escalate to human review.

4. Self-improvement loop: gather metrics (validator agreement, human overrides, downstream success) in Langfuse; trigger automatic prompt or example updates (few-shot improvements), and periodically retrain/adjust system prompts.

5. Observability & SLOs: instrument per-job metrics, timings, failure modes, and traces; enforce SLA for lane completion and implement dead-lettering for failed jobs.

6. Credentials & server-side LLMs: ensure OPENAI_API_KEY / coaiapy / LANGFUSE_SECRET_KEY available in production so lanes can call models and traces securely.

---

## Prompt‑wave2 / orchestration launch script improvements

Q5: What should prompt-wave2 or the orchestration launch script change to get stronger multi-agent decomposition, validation, and self‑improvement?

Concrete changes to prompts and launcher:

- Orchestrator script should set and validate these env vars: `MIADI_API_URL`, `MIADI_API_TOKEN`, `OPENAI_API_KEY` (or equivalent), `LANGFUSE_SECRET_KEY`. Fail fast if missing in production.
- Change idempotency key composition to include content hash: `sha256(session_id + plan_filename + plan_content)` or `sha256(plan_path + plan_content)`.
- Launcher should spin up lane workers (or call MCP plugin endpoints) in parallel and pass per‑lane instruction templates. Provide each lane with:
  - Machine-readable output schema (JSON) + example
  - Allowed runtime budget (timeout) and retry policy
  - Validation prompt for a Validator lane (compare Mia vs Miette and flag mismatches)
- Add a Critic/Validator agent prompt that explicitly compares Mia’s structural items with plan content and produces a PASS/REWORK flag and confidence score.
- Add an improvement cycle prompt: if Validator confidence < threshold, spawn a "revise plan" lane that asks source agent (or a model) to produce an improved plan snippet or clarifying questions.
- Enable Langfuse trace emission in every lane with standardized metadata for future ML-driven prompt improvements.

---

## Chronicle implications

- Wave 1 preserved the Chronicle fields (job_id, session_id, plan_filename, miette_perspective.full_content, mia_summary, stc_reference, trace_reference) required to seed `voice-episodes` and pre-production pipelines (see PDE chronicle notes). This means Wave 1 is sufficient to begin archival and human-curated chronicle generation even before full LLM synthesis.

- With lanes and Langfuse integrated in Wave 2, chronicles can be automatically scored and improved using observed validator feedback and Langfuse metrics.

---

## Next authorized non‑mutating checks (exact steps for an autonomous reviewer)

These checks require no code changes and can be run by an automated reviewer with environment variables set to a test Redis (or Upstash test instance) and a local stub for `/api/stc/charts`.

1. Type & lint checks (fast, non‑mutating):
   - npx tsc --noEmit --project tsconfig.json 2>&1 | rg "plan-insight" || true
   - npx next lint app/api/session/plan-insight || true

2. Static scan for risky patterns:
   - rg "Promise.resolve\(\)\.then\(\)" -n app/api || true  # background Promise pattern
   - rg "idempotency" -n app/api lib || true

3. Integration test (end‑to‑end, non‑mutating):
   - Start Next.js in dev or use a test runner with env:
       KV_REST_API_URL=<test_redis_url> KV_REST_API_TOKEN=<token> MIADI_API_URL=http://localhost:3336 MIADI_API_TOKEN=testtoken NODE_ENV=test node ./scripts/test-plan-insight-post.js
   - test-plan-insight-post.js should:
     a) POST a valid PlanInsightPayload to /api/session/plan-insight with Authorization: Bearer <MIADI_API_TOKEN> and capture job_id (expect 202)
     b) Poll GET /api/session/plan-insight/{job_id} until status is completed or timeout (e.g., 30s). Assert `result.miette_perspective.full_content` contains the plan filename and `mia_summary` section.
     c) POST same payload again and assert HTTP 409 duplicate with existing_job_id matching previous job.
   - Provide a local stub for `/api/stc/charts` (simple httpserver returning 200) to exercise tryCreateStcObservation success path; also run with a stub returning 500 to verify `stc_reference.status === 'failed'`.

4. Direct unit test of generation (fast):
   - Import and call `generatePerspective()` in a Node test harness (bypassing HTTP route) with a small sample payload and a temporary test folder containing `_claude_user_inputs.jsonl` to validate `readSessionContext()` behavior and that `session_context_lines` and `filesRead` update correctly.

5. Race condition test for idempotency:
   - Run two concurrent POST requests with identical payload in tight parallel and assert only one job_id stored as idempotency key (if both created, this proves race window). This proves the need for atomic SET NX.

6. Secrets & auth test:
   - Run POST with missing/incorrect token in NODE_ENV=production to assert 401; run with no expected env token in NODE_ENV!=production to verify current permissive behavior.

7. Observability check:
   - Verify tracer logs are emitted for `plan-insight.post.received`, `.accepted`, `.perspective.generated`, `.job.completed` and `.job.failed` via `lib/tracer.ts` output.

---

## Closing notes

Wave 1 is a pragmatic, well-scoped foundation: it captures plans reliably, deduplicates, persists job state, and produces a first‑class perspective artifact that can be consumed by existing hooks and chronicling tools. The top priorities for Wave 2 are durable orchestration, atomic idempotency, full LLM & trace integrations, and explicit lane/subagent decomposition with validator gating and confidence scoring.

File created: `.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/POST-WAVE1-AUDIT.md`


Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
