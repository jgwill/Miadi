/**
 * The factory's doors for agents over their prompts and traces, as the routes under
 * `app/api/llmops/` use them: who is calling, in which scope, and one agent service per process
 * (its count of each scope's prompts and its last verified copies live as long as the process).
 * The service is `@miadi/llmops/agent-service`; the provider's keys stay in this process's
 * environment and never reach a caller. Server only. jgwill/Miadi#1336
 */

import { NextResponse } from "next/server"
import { join } from "node:path"
import { personFromNode } from "@medicine-wheel/community-identity"
import { createAgentService, defaultAgentServiceDeps, promptScopeOf, scopeSegment, type AgentCaller, type AgentService, type PromptScope, type Refusal } from "@miadi/llmops/agent-service"
import { requireIdentity, seatHolderNodes, wheelFailure, type Identity } from "@/lib/identity"
import { enterFolders, type FolderWant } from "@/lib/llmops-folders"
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
async function callerOf(identity: Identity): Promise<(AgentCaller & { origins: Array<{ id: string; name: string }> }) | Refusal> {
  if (identity.system) return { ok: false, status: 403, reason: "a shared token has no prompt folder of its own: sign in as a person or an agent" }
  const person = identity.person
  if (!isAgentPerson(person)) return { id: person.id, name: person.name, being: "human", origins: [] }
  const origins = await originsOf(person.id)
  return { id: person.id, name: person.name, being: "agent", comesFrom: origins.map((o) => o.name), origins }
}

/** The people an agent comes from, by the wheel's kinship. */
async function originsOf(agentId: string): Promise<Array<{ id: string; name: string }>> {
  const reading = await wheel().kinship.of(agentId)
  return (reading?.comes_from ?? []).flatMap((r) => {
    const name = reading?.seats[r.person_id]?.name
    return name ? [{ id: r.person_id, name }] : []
  })
}

/** Where who holds each prompt folder is kept, beside the factory's other records on this host. */
const foldersPath = (): string => join(process.env.MIADI_LLMOPS_DIR?.trim() || "/srv/miadi/llmops", "folders.jsonl")

/** Everyone on the wheel whose folder would be this one: people for a person's, that person's agents for an agent's. */
async function sameName({ folder }: FolderWant): Promise<string[]> {
  const [person, agent] = folder.split("/") as [string, string]
  const seats = (await seatHolderNodes()).map(personFromNode).filter((p) => p !== null)
  if (!agent) return seats.filter((p) => !isAgentPerson(p) && scopeSegment(p.name) === person).map((p) => p.id)
  const named = seats.filter((p) => isAgentPerson(p) && scopeSegment(p.name) === agent)
  const theirs = await Promise.all(named.map(async (p) => ((await originsOf(p.id)).some((o) => scopeSegment(o.name) === person) ? p.id : null)))
  return theirs.filter((id) => id !== null)
}

export type Caller = { caller: AgentCaller; scope: PromptScope; response?: undefined } | { caller?: undefined; scope?: undefined; response: NextResponse }

/** Sign-in (`requireIdentity`), then the caller's scope, held by their id. No permission beyond being signed in: the scope is the authorisation. */
export async function requireScopedCaller(request: Request): Promise<Caller> {
  const gate = await requireIdentity(request)
  if (gate.response) return { response: gate.response }
  try {
    const known = await callerOf(gate.identity)
    if ("ok" in known) return { response: refusal(known) }
    const { origins, ...caller } = known
    const scoped = promptScopeOf(caller)
    if (!scoped.ok) return { response: refusal(scoped) }
    const { prefix, userPrefix } = scoped.scope
    const wants: FolderWant[] = origins.filter((o) => `${scopeSegment(o.name)}/` === userPrefix).map((o) => ({ folder: userPrefix, ...o }))
    const no = await enterFolders(foldersPath(), [...wants, { folder: prefix, id: caller.id, name: caller.name }], sameName)
    if (no) return { response: refusal(no) }
    return { caller, scope: scoped.scope }
  } catch (err) {
    return { response: wheelFailure(err, "llmops caller") }
  }
}

/** The u/ route prefix expresses the /u/ system path; an encoded name is already decoded by Next. */
export function promptNameFrom(segments: string[] | undefined): string {
  const name = (segments ?? []).join("/")
  return segments?.[0] === "u" ? `/${name}` : name
}
