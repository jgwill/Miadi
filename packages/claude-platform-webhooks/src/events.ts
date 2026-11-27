// The events platform.claude.com offers to an endpoint (Console → Manage → Webhooks), jgwill/Miadi#1108.
//
// A delivery is thin: `{ type: "event", id, created_at, data: { type, id, organization_id, workspace_id } }`.
// `data.id` names the resource the event is about; its state is fetched from the API, never read from the
// delivery. The catalog below is the Console's list of 38 types, in its order and under its headings. The
// receiver records any type the SDK parses, listed here or not, so a type the platform adds later is kept too.

import type { BetaWebhookEventData } from "@anthropic-ai/sdk/resources/beta/webhooks";

/** A `data.type` the Anthropic SDK knows. */
export type ClaudePlatformEventType = BetaWebhookEventData["type"];

/** What `data.id` names. Thread events carry the session id there and the thread in `session_thread_id`. */
export type ClaudePlatformResource =
  | "session"
  | "vault"
  | "vault_credential"
  | "agent"
  | "deployment"
  | "deployment_run"
  | "environment"
  | "memory_store";

export type ClaudePlatformEventInfo = {
  type: ClaudePlatformEventType;
  /** The Console's heading for the type. */
  group: string;
  resource: ClaudePlatformResource;
  /** The resource no longer exists: there is nothing to fetch, the event itself is the last word. */
  final: boolean;
};

const e = (type: ClaudePlatformEventType, group: string, resource: ClaudePlatformResource, final = false): ClaudePlatformEventInfo => ({ type, group, resource, final });

export const CLAUDE_PLATFORM_EVENTS: readonly ClaudePlatformEventInfo[] = [
  e("session.status_run_started", "Session lifecycle", "session"),
  e("session.status_rescheduled", "Session lifecycle", "session"),
  e("session.status_idled", "Session lifecycle", "session"),
  e("session.status_terminated", "Session lifecycle", "session"),
  e("session.thread_created", "Threads", "session"),
  e("session.thread_idled", "Threads", "session"),
  e("session.thread_terminated", "Threads", "session"),
  e("session.outcome_evaluation_ended", "Outcomes", "session"),
  e("session.budget_reached", "Budgets", "session"),
  e("session.updated", "Session record", "session"),
  e("session.deleted", "Session record", "session", true),
  e("vault.created", "Vault lifecycle", "vault"),
  e("vault.archived", "Vault lifecycle", "vault"),
  e("vault.deleted", "Vault lifecycle", "vault", true),
  e("vault_credential.created", "Credential lifecycle", "vault_credential"),
  e("vault_credential.archived", "Credential lifecycle", "vault_credential"),
  e("vault_credential.deleted", "Credential lifecycle", "vault_credential", true),
  e("vault_credential.refresh_failed", "Credential lifecycle", "vault_credential"),
  e("agent.created", "Agent lifecycle", "agent"),
  e("agent.updated", "Agent lifecycle", "agent"),
  e("agent.archived", "Agent lifecycle", "agent"),
  e("agent.deleted", "Agent lifecycle", "agent", true),
  e("deployment.created", "Deployment lifecycle", "deployment"),
  e("deployment.updated", "Deployment lifecycle", "deployment"),
  e("deployment.paused", "Deployment lifecycle", "deployment"),
  e("deployment.unpaused", "Deployment lifecycle", "deployment"),
  e("deployment.archived", "Deployment lifecycle", "deployment"),
  e("deployment.deleted", "Deployment lifecycle", "deployment", true),
  e("deployment_run.started", "Deployment runs", "deployment_run"),
  e("deployment_run.succeeded", "Deployment runs", "deployment_run"),
  e("deployment_run.failed", "Deployment runs", "deployment_run"),
  e("environment.created", "Environment lifecycle", "environment"),
  e("environment.updated", "Environment lifecycle", "environment"),
  e("environment.archived", "Environment lifecycle", "environment"),
  e("environment.deleted", "Environment lifecycle", "environment", true),
  e("memory_store.created", "Memory store lifecycle", "memory_store"),
  e("memory_store.archived", "Memory store lifecycle", "memory_store"),
  e("memory_store.deleted", "Memory store lifecycle", "memory_store", true),
];

const BY_TYPE = new Map(CLAUDE_PLATFORM_EVENTS.map((info) => [info.type as string, info]));

/** The catalog entry of a `data.type`, or undefined for a type the Console did not list. */
export function claudePlatformEventInfo(type: string): ClaudePlatformEventInfo | undefined {
  return BY_TYPE.get(type);
}
