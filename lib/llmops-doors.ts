/**
 * The factory's doors for agents over their prompts and traces, as the routes under
 * `app/api/llmops/` use them: who is calling, in which scope, and one agent service per process
 * (its count of each scope's prompts and its last verified copies live as long as the process).
 * The service is `@miadi/llmops/agent-service`; the provider's keys stay in this process's
 * environment and never reach a caller. Server only. jgwill/Miadi#1336
 */

import { NextResponse } from "next/server"
import { createAgentService, defaultAgentServiceDeps, promptScopeOf, type AgentCaller, type AgentService, type PromptScope, type Refusal } from "@miadi/llmops/agent-service"
import { requireIdentity, wheelFailure, type Identity } from "@/lib/identity"
import { isAgentPerson } from "@/lib/agent-kinship"
import { wheel } from "@/lib/wheel"

export const noStore = { "cache-control": "no-store" }

let service: AgentService | null = null

/** The process's agent service, over the domain keys this host holds. The commons says which prompts graduated and take no new version (lib/skill-doors.ts). */
export function agentService(): AgentService {
  if (!service) service = createAgentService({ ...defaultAgentServiceDeps(), frozen: async (path) => (await import("@/lib/skill-doors")).skillService().frozen(path) })
  return service
}

/** A refusal as a route answers it. */
export function refusal(r: Refusal, extra: Record<string, unknown> = {}): NextResponse {
  return NextResponse.json({ error: r.reason, ...extra }, { status: r.status, headers: noStore })
}

/**
 * The caller as the agent service reads it. An agent's origin is the people its kinship says it
 * comes from; a person needs none. The two shared tokens are software with no folder of their own.
 */
async function callerOf(identity: Identity): Promise<AgentCaller | Refusal> {
  if (identity.system) return { ok: false, status: 403, reason: "a shared token has no prompt folder of its own: sign in as a person or an agent" }
  const person = identity.person
  if (!isAgentPerson(person)) return { id: person.id, name: person.name, being: "human" }
  const reading = await wheel().kinship.of(person.id)
  const comesFrom = (reading?.comes_from ?? []).map((r) => reading?.seats[r.person_id]?.name ?? "").filter(Boolean)
  return { id: person.id, name: person.name, being: "agent", comesFrom }
}

export type Caller = { caller: AgentCaller; scope: PromptScope; response?: undefined } | { caller?: undefined; scope?: undefined; response: NextResponse }

/** Sign-in (`requireIdentity`), then the caller's scope. No permission beyond being signed in: the scope is the authorisation. */
export async function requireScopedCaller(request: Request): Promise<Caller> {
  const gate = await requireIdentity(request)
  if (gate.response) return { response: gate.response }
  let caller: AgentCaller | Refusal
  try {
    caller = await callerOf(gate.identity)
  } catch (err) {
    return { response: wheelFailure(err, "llmops caller") }
  }
  if ("ok" in caller) return { response: refusal(caller) }
  const scoped = promptScopeOf(caller)
  if (!scoped.ok) return { response: refusal(scoped) }
  return { caller, scope: scoped.scope }
}

/** The u/ route prefix expresses the /u/ system path; an encoded name is already decoded by Next. */
export function promptNameFrom(segments: string[] | undefined): string {
  const name = (segments ?? []).join("/")
  return segments?.[0] === "u" ? `/${name}` : name
}
