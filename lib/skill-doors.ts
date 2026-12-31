/**
 * The factory's doors to shared skills, as the routes under `app/api/llmops/skills`,
 * `skill-proposals` and `workshop/skills` use them: who is acting, what they hold, and one skill
 * service per process. The service is `@miadi/llmops/skills`; its rulings are jgwill/Miadi#1206's.
 *
 * Two domains, and holding one opens nothing in the other. A workshop is the caller's own prompt
 * scope (`requireScopedCaller`), with no permission. The commons asks for the `skills_*` family.
 *
 * The writer token acts as the Miadi Factory's seat (lib/miadi-factory.ts, jgwill/Miadi#867): it
 * reads the commons and answers what was asked in the Factory's name, and it proposes and publishes
 * nothing. The reader token is nobody, and holds nothing here. Server only.
 */

import { NextResponse } from "next/server"
import { join } from "node:path"
import { personFromNode } from "@medicine-wheel/community-identity"
import { defaultAgentServiceDeps } from "@miadi/llmops/agent-service"
import { createSkillService, fileSkillLedger, langfuseSkillRegistry, NO_SKILL_HOLDS, SKILLS_ADMIN, SKILLS_CONTRIBUTE, SKILLS_PUBLISH, SKILLS_READ, type KnownBeing, type SkillActor, type SkillService } from "@miadi/llmops/skills"
import { identityOfPerson, may, requireIdentity, seatHolderNodes, wheelFailure, type Identity } from "@/lib/identity"
import { isAgentPerson } from "@/lib/agent-kinship"
import { agentService, noStore, refusal } from "@/lib/llmops-doors"
import { actsAsFactory, factoryPerson } from "@/lib/miadi-factory"

/** Where the acts on shared skills are kept, beside the factory's other records on this host. */
export function skillLedgerPath(): string {
  return join(process.env.MIADI_LLMOPS_DIR?.trim() || "/srv/miadi/llmops", "skills.jsonl")
}

/** Everyone the wheel knows, whatever their status, so the gate recognises a name. A wheel that does not answer throws. */
async function known(): Promise<KnownBeing[]> {
  return (await seatHolderNodes()).flatMap((node) => {
    const p = personFromNode(node)
    if (!p) return []
    const handles = [p.github_handle, ...(p.local_accounts ?? []).map((a) => a.user)].filter((h): h is string => Boolean(h))
    return [{ name: p.name, being: isAgentPerson(p) ? ("agent" as const) : ("human" as const), ...(handles.length ? { handles } : {}) }]
  })
}

let service: SkillService | null = null

/** The process's skill service, over this host's ledger and the domain keys it holds. */
export function skillService(): SkillService {
  if (!service) {
    const { writer } = defaultAgentServiceDeps()
    service = createSkillService({
      registry: langfuseSkillRegistry(),
      ledger: fileSkillLedger(skillLedgerPath()),
      workshop: agentService(),
      known,
      being: async (id) => {
        const found = await identityOfPerson(id)
        return found ? { id: found.person.id, name: found.person.name } : null
      },
      traceExists: async (domain, id) => Boolean(await writer.readTrace(domain, id)),
    })
  }
  return service
}

/** The caller as the commons sees them, with what they hold now. */
async function skillActorOf(identity: Identity): Promise<SkillActor | NextResponse> {
  if (actsAsFactory(identity)) {
    const seat = await factoryPerson()
    if (!seat) return refusal({ ok: false, status: 403, reason: "the writer token acts as the Miadi Factory, whose seat this host does not name: sign in as a person or an agent" })
    return { id: seat.id, name: seat.name, holds: { ...NO_SKILL_HOLDS, read: true } }
  }
  if (identity.system) return refusal({ ok: false, status: 403, reason: "the shared reader token is nobody, and holds no skills permission: sign in as a person or an agent" })
  const [read, contribute, publish, admin] = await Promise.all([SKILLS_READ, SKILLS_CONTRIBUTE, SKILLS_PUBLISH, SKILLS_ADMIN].map((p) => may(identity, p)))
  return { id: identity.person.id, name: identity.person.name, holds: { read: read!, contribute: contribute!, publish: publish!, admin: admin! } }
}

export type SkillCaller = { actor: SkillActor; response?: undefined } | { actor?: undefined; response: NextResponse }

/** Sign-in, then who is acting and what they hold. The service checks what each act needs. */
export async function requireSkillActor(request: Request): Promise<SkillCaller> {
  const gate = await requireIdentity(request)
  if (gate.response) return { response: gate.response }
  try {
    const actor = await skillActorOf(gate.identity)
    return actor instanceof NextResponse ? { response: actor } : { actor }
  } catch (err) {
    return { response: wheelFailure(err, "llmops skills caller") }
  }
}

/** A request's JSON object, or null. */
export async function objectBody(request: Request): Promise<Record<string, unknown> | null> {
  const body = await request.json().catch(() => null)
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null
}

/** `?version=`, `?label=` and `?domain=`, as the services take them. */
export function selectorOf(url: URL): { version?: number; label?: string; domain?: string } {
  const version = url.searchParams.get("version")
  const label = url.searchParams.get("label")
  const domain = url.searchParams.get("domain")
  return { ...(version !== null ? { version: Number(version) } : {}), ...(label !== null ? { label } : {}), ...(domain ? { domain } : {}) }
}

export const notAnObject = (shape: string): NextResponse => NextResponse.json({ error: `Body must be a JSON object: ${shape}` }, { status: 400, headers: noStore })
