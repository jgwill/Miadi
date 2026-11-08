<task>
MISSION — Deliver reliable cross-provider live steering for the Miadi Factory
Primary tracking: jgwill/Miadi#942
Execution provider: Claude Code
Delivery location: jgwill/Miadi#942 (linked implementation PRs, release evidence, provider matrix, and test receipts).

OBJECTIVE
A person controlling an authorized Factory mission can send one correction to its already-running terminal agent without timing the agent’s activity. The Factory reliably routes that correction to the right session, retains it through busy turns and disconnections, presents it to the agent at its earliest safe supported continuation, and shows verifiable evidence of what the agent received and did. The same experience must be available through a consistent connector contract across Claude Code, Pi, Codex, and Copilot; provider-specific implementation details remain behind adapters.

EXISTING SYSTEM AND REPRODUCTION
- Current connector reports v0.1.27. Its steering capability advertises an operational transport but a Claude-only hook inbox; Pi, Codex and Copilot currently report unsupported. That mismatch is visible to the API but not resolved for users.
- Existing work: jgwill/Miadi#930 (required runtime-owned steering contract), merged PR #931 (connector-to-inbox and Claude hooks), #893, #909, #921, #345, #926; adapter code jgwill/miadi-orchestration-kit/claude/miadi-session-observability/hooks/steering_inbox.mjs.
- Verified regression case: failed steer session_steer_request:69c4d5e5-c834-4c29-95fd-56d45aad7e4b, aimed at a busy Pi 1.4.0 session for approved packaging run_request:33d3e908-2e40-440e-9aa8-26b01ce3e92a (#135). The host returned "No steering adapter is installed for provider pi. Nothing was typed." Model receipt and behavior change did not occur.
- Inspect deployed code, current connection/provider runtime, the relevant session binding/ledger, and previous tests before design changes. Reuse the working components and report actual readiness, not intentions.

ENGINEERING OUTCOME
1. Specify and implement a versioned provider-neutral steering adapter contract: authorize → bind mission/session/provider/pane → durable envelope with idempotency, ordering, origin, TTL, scope, revocation and crash recovery → runtime admission receipt → model-context delivery → acknowledgement → observable behavior change. Mark unknown/unsupported honestly; an inbox write or tmux echo is not model receipt.
2. Provide appropriate adapter routes for Claude Code, Pi, Codex and Copilot based on their actual CLI/runtime interfaces. Investigate native input queues, lifecycle callbacks and terminal messaging; use verified mechanisms. Never equate an active tmux pane with safety for arbitrary keystrokes, and never interrupt an in-progress tool. When same-turn delivery is not supported by a provider, automatically deliver at its earliest safe next continuation without a second human request, and disclose the precise limitation.
3. Remove busy/idle as a reason for admission failure. Acknowledged submission must be durable even if a model is mid-task. Resolve exactly one authorized destination and prevent cross-user, cross-session, duplicate and stale-pane delivery. Keep permissions and provider-specific adapters at the correct layers: connector handles admission/identity, runtime controls scheduling, Factory runner handles session lifecycle, and the client shows proof.
4. Expose reliable preflight for every new Factory run: actual provider selected, whether its session is steerable, current adapter version and guarantee level. For this principal, Claude Code is the explicit default for implementation runs unless a provider override is requested. Do not silently substitute Pi or others. Keep the current run on Claude Code.
5. Give users a single correction action and an inspectable progression of submitted, runtime-queued, model-seen, acknowledged, behavior-adjusted, expired, blocked or unsupported states with evidence and timestamps. Carry the record through request_session_steer, mission_status, get_run_result and applicable Factory UI; do not claim successful steering from transport-only evidence.

TEST AND ACCEPTANCE
- Establish an adapter conformance suite and execute with disposable real sessions: critically a BUSY Pi agent (regression case) and BUSY Claude Code agent; exercise Codex and Copilot with appropriate bounded authorization/available credentials. Demonstrate observed change in the next agent decision from the correction (not just input receipt). If a provider cannot meet this contract, publish exact version-specific limitation and an automatic safe next-continuation delivery route where feasible.
- Cover busy and idle, no following tool, wrong pane, stale binding, two simultaneous sessions, grant expiry/revocation, duplicate messages, interrupted/disconnected client, connector/agent restart, missing adapter, ambiguous acknowledgment. Record traceable tests and real-session receipts.
- Acceptance requires a production-connected end-to-end case where one authorized steer sent while an agent is actively working reaches the correct model and changes subsequent behavior, without retry. Every advertised provider support level must match its tested evidence.

WORK COORDINATION AND RELEASE
- Build ON #930/#931; inspect their open completion/release decisions and avoid conflicting with their existing writers or shipping paths. Keep CLEAR of live Pi packaging mission #135, its tmux session and worktree: do not replay the failed steer or change its assignment. Develop connector and kit adapters in isolated worktrees with narrow PRs; coordinate kit integration after the packaging writer finishes.
- Claude Code executes this mission. Inspect the current deployed and running versions and prior work first. Use focused tests and independent review; merge only under repository rules. Carry out any production release/deployment only with valid authorizations, then verify actual connector/adapter versions and a live disposable steering test. If approval is missing, produce one explicit gated decision and a complete tested handoff, not an unverified success claim.
- Final evidence in #942: exact implemented adapter contract, commits and PRs, provider support matrix with verified proof for each supported provider, tests, production version/health, real busy-session delivery + model response receipts, limitations, rollback, and any remaining gates.

SUCCESS
A person steers a mission once. The running agent incorporates the correction at the earliest safe provider-supported continuation; the Factory shows authoritative evidence, and future provider gaps are discovered before launching work.

SHARED RELEASE SURFACE / EXPLICIT DEPENDENCY: Approved release-decision run_request:17ded9a2-9f58-4d8e-8196-412abb5f2b26 owns the previous #930/#931 connector release decision. This mission BUILDS ON that prior work and WAITS FOR its authorized release/deployment phase to conclude before touching the same deployment target; verify whether it is deployed, pending approval, or blocked and use its tested baseline. This mission may progress independently in a separate worktree before that point, but must never race its release or write to the same checkout. The existing #135 Pi packaging run is unrelated work on the same host: KEEP CLEAR of its live pane, source tree, and any file it owns.
</task>
