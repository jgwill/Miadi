/**
 * The capabilities named on a review, for the Capabilities card of `/reviews/<id>`: by the requests and completions
 * that name it (what a mission declares, what a completion's commits changed), and by the sessions its source intents
 * name, as their inventory records say. Addresses are resolved in the registry through
 * `@miadi/relational-git-repository-mapper`. Session records are read for the write tier, as the capability pages
 * read them.
 *
 * Imports packages only, so `node --test` runs it. Ref: jgwill/Miadi#961, jgwill/Miadi#993.
 */

import { capabilityKey, changedOf, changedViewOf, chipsOf, declaredOf, type DeclaredCapability } from "@miadi/connector/capabilities"
import type { ConnectorRecord } from "@miadi/connector/records"
import { readInventoryRecord } from "@miadi/hooks-interpreter"
import { parseCapabilityUri } from "@miadi/inquiry-weave/references"
import { findCapability, inventoryDir } from "@miadi/relational-git-repository-mapper"
import type { ReviewCapabilities } from "./factory-reviews-view"

const SESSION_REF = /^session:(?:\/\/)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

/** What the card holds, from the records that name the review, as this reader may see them. */
export function reviewCapabilities(
  named: readonly ConnectorRecord[],
  viewer: { api_tier: string | null },
  options: { sessionRecord?: (id: string) => { capabilities?: Array<{ capability: string; relation?: string }> } | null; held?: (address: string) => boolean } = {},
): ReviewCapabilities {
  const held =
    options.held ??
    ((address: string) => {
      const parts = parseCapabilityUri(address)
      try {
        return Boolean(parts && findCapability(parts))
      } catch {
        return false
      }
    })
  const found = new Map<string, { declared: DeclaredCapability; named_by: Array<{ ref: string; how: string }> }>()
  const add = (declared: DeclaredCapability, ref: string, how: string) => {
    const key = capabilityKey(declared.address)
    if (!key) return
    const entry = found.get(key) ?? { declared, named_by: [] }
    if (!entry.named_by.some((n) => n.ref === ref && n.how === how)) entry.named_by.push({ ref, how })
    found.set(key, entry)
  }
  const spelled = (address: string, relation: DeclaredCapability["relation"]): DeclaredCapability | undefined => {
    const parts = parseCapabilityUri(address)
    return parts ? { address, relation, kind: parts.kind, name: parts.name, in_registry: held(address) } : undefined
  }

  for (const r of named) {
    if (r.kind === "run_request" || r.kind === "work_proposal") for (const d of declaredOf(r)) add(d, r.id, d.relation.replace(/-/g, " "))
    if (r.kind !== "session_completion_proposal") continue
    const changed = changedOf(r)
    if (!changed) continue
    const view = changedViewOf(changed)
    for (const chip of [...view.declared_and_changed, ...view.changed_not_declared]) {
      add({ address: chip.address, relation: chip.relation, kind: chip.kind, name: chip.name, in_registry: chip.in_registry }, r.id, "changed by its commits")
    }
  }

  const intents = named.filter((r) => r.kind === "source_intent")
  const sessionIds = new Map<string, string>()
  let withSession = 0
  for (const intent of intents) {
    const ids = [...intent.refs, ...intent.evidence_refs].flatMap((ref) => SESSION_REF.exec(ref.trim())?.[1]?.toLowerCase() ?? [])
    if (ids.length) withSession += 1
    for (const id of ids) sessionIds.set(id, intent.id)
  }
  const read = options.sessionRecord ?? ((id: string) => readInventoryRecord(inventoryDir(), id))
  const sessions: ReviewCapabilities["sessions"] = []
  if (viewer.api_tier === "write") {
    for (const id of sessionIds.keys()) {
      const record = read(id)
      let count = 0
      for (const c of record?.capabilities ?? []) {
        const relation = c.relation === "revises" || c.relation === "brings-into-being" ? c.relation : "uses"
        const d = spelled(c.capability, relation)
        if (!d) continue
        count += 1
        add(d, `session:${id}`, c.relation ? c.relation.replace(/-/g, " ") : "named")
      }
      sessions.push({ session: id, recorded: record !== null, capabilities: count })
    }
  } else {
    for (const id of sessionIds.keys()) sessions.push({ session: id, recorded: false, capabilities: 0 })
  }

  const items = [...found.values()].map(({ declared, named_by }) => ({ ...chipsOf([declared])[0], named_by })).filter((c) => c.address)
  items.sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name))
  return { items, source_intents: intents.length, source_intents_with_session: withSession, sessions }
}
