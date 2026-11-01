/**
 * What the app answers about a capability address
 * (`miadi-capability:<owner>/<repo>/<kind>/<name>`, Episode 568's Capability
 * Registry): whether the registry holds it, its page, and, for a reader the
 * read tier admits, what its files say it is and the version released.
 *
 * The rows are `@miadi/relational-git-repository-mapper`'s: read from each
 * repository's default branch at a named commit, pending until a person
 * reads them. The registry is read tier on /api/repositories/capabilities,
 * so a statement reaches only a reader that route would answer.
 */

import { findCapability } from "@miadi/relational-git-repository-mapper"
import type { ArtefactInfo } from "@miadi/reference-ui"
import { capabilityPageRoute, type ParsedCapabilityUri } from "@/app/chronicle/lib/dsl"

export function capabilityInfoOf(parsed: ParsedCapabilityUri, options: { detail?: boolean } = {}): ArtefactInfo {
  const base = { kind: "capability" as const, id: parsed.id }
  let record: ReturnType<typeof findCapability>
  try {
    record = findCapability(parsed)
  } catch {
    // An unreadable host file is a registry that cannot answer: the chip stays unresolved.
    record = undefined
  }
  if (!record) return { ...base, exists: false }
  const version = record.impact?.package.version
  return {
    ...base,
    exists: true,
    title: record.capability.name,
    route: capabilityPageRoute(parsed),
    ...(options.detail && record.capability.statement ? { statement: record.capability.statement } : {}),
    ...(options.detail && version ? { release: version } : {}),
  }
}
