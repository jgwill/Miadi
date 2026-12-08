// Canonical cross-agent event taxonomy for @miadi/hooks-core.
//
// This is the code form of docs/event-taxonomy.md (Phase 0 inventory). The
// canonical "mother-tongue" event names are stable; each agent's native event
// names map onto them. No legacy hook suite is modified by this code.

import { EPISODE_DEPENDENCY_AWAITING_EVENT } from "./dependencies";

export type AgentKind = "claude" | "codex" | "gemini" | "hermes" | "copilot";

export const AGENT_KINDS: readonly AgentKind[] = [
  "claude",
  "codex",
  "gemini",
  "hermes",
  "copilot"
] as const;

export const CANONICAL_EVENTS = [
  // Agent lifecycle events (emitted by provider hook suites)
  "session.start",
  "session.end",
  "prompt.submit",
  "tool.before",
  "approval.request",
  "approval.accepted_redirection",
  "tool.after",
  "tool.after_failure",
  "assistant.stop",
  "notification",
  "subagent.start",
  "subagent.stop",
  "context.pre_compact",
  "error.occurred",
  "feedback.corrective",
  // Dependency wait event — records that one chronicle/package/session is
  // intentionally awaiting another result before resuming. See
  // docs/runtime-responsibility-gateway.md and src/dependencies.ts.
  EPISODE_DEPENDENCY_AWAITING_EVENT,
  // Plan/PDE event — taxonomy holds an open human-decision (plan vs pde).
  // Reserved name only; not yet wired to any API. See docs/event-taxonomy.md.
  "plan_or_pde.proposed",
  // Terminal observation events (emitted by tide-runtime, not provider hooks)
  "terminal.pane.observed",
  "terminal.exec.proposed",
  "terminal.exec.approved",
  "terminal.exec.completed",
  "terminal.context.squashed",
  "agent.handoff.created",
  // Service events: facts a service announces about its records (src/service-events.ts)
  "review.created",
  "review.transcript.stored",
  "review.transcript.held",
  "review.transcript.failed",
  "mail.received",
  // Mentorship events: a mentor seat's steps beside another user's session (claude/miadi-mentorship in
  // jgwill/miadi-orchestration-kit). Their CloudEvents type is `miadi.` and the name.
  "mentorship.opened",
  "mentee.said",
  "mentee.turn_ended",
  "mentor.supplied",
  "mentor.steer_sent",
  "mentee.feedback_written",
  "mentor.landed",
  "mentor.message_sent",
  "mentorship.step_reached",
  "mentorship.lesson_recorded",
  // A composition one platform delivers to an episode of another (src/service-events.ts)
  "composition.delivered"
] as const;

export type CanonicalEvent = (typeof CANONICAL_EVENTS)[number];

// Routing metadata distilled from a provider payload: where the turn came from.
// Lets a consumer tell telegram / cli / discord apart without re-parsing the
// agent-specific payload shape. Every field is optional — absent when neither
// the payload nor the environment carries it.
export type RoutingInfo = {
  platform?: string;
  source?: string;
  model?: string;
};

const CANONICAL_EVENT_SET = new Set<string>(CANONICAL_EVENTS);

export function isCanonicalEvent(value: string): value is CanonicalEvent {
  return CANONICAL_EVENT_SET.has(value);
}

// Native event name → canonical event, per agent. Sourced from the canonical
// event matrix in docs/event-taxonomy.md. Synthetic ledger events
// (CorrectiveFeedback, AcceptedRedirection) are derived by dedicated hooks, not
// dispatched as native events, so they are intentionally absent here except
// where an agent exposes a real native name (Hermes post_approval_response).
export const NATIVE_EVENT_MAP: Record<AgentKind, Record<string, CanonicalEvent>> = {
  claude: {
    SessionStart: "session.start",
    SessionEnd: "session.end",
    UserPromptSubmit: "prompt.submit",
    PreToolUse: "tool.before",
    PermissionRequest: "approval.request",
    PostToolUse: "tool.after",
    PostToolUseFailure: "tool.after_failure",
    Stop: "assistant.stop",
    Notification: "notification",
    SubagentStart: "subagent.start",
    SubagentStop: "subagent.stop",
    PreCompact: "context.pre_compact"
  },
  codex: {
    SessionStart: "session.start",
    UserPromptSubmit: "prompt.submit",
    PreToolUse: "tool.before",
    PermissionRequest: "approval.request",
    PostToolUse: "tool.after",
    Stop: "assistant.stop"
  },
  gemini: {
    SessionStart: "session.start",
    SessionEnd: "session.end",
    BeforeAgent: "prompt.submit",
    BeforeTool: "tool.before",
    AfterTool: "tool.after",
    AfterAgent: "assistant.stop",
    Notification: "notification"
  },
  hermes: {
    on_session_start: "session.start",
    on_session_end: "session.end",
    pre_llm_call: "prompt.submit",
    pre_tool_call: "tool.before",
    post_tool_call: "tool.after",
    subagent_stop: "subagent.stop",
    pre_approval_request: "approval.request",
    post_approval_response: "approval.accepted_redirection",
    "agent:start": "notification"
  },
  copilot: {
    sessionStart: "session.start",
    sessionEnd: "session.end",
    userPromptSubmitted: "prompt.submit",
    preToolUse: "tool.before",
    postToolUse: "tool.after",
    postToolUseFailure: "tool.after_failure",
    errorOccurred: "error.occurred"
  }
};

export function toCanonicalEvent(
  agent: AgentKind,
  nativeEvent: string
): CanonicalEvent | undefined {
  return NATIVE_EVENT_MAP[agent]?.[nativeEvent];
}
