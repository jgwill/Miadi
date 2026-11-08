// The desk's three acts carried through the NCP studio onto a Wampum belt:
// `@miadi/authors-desk/ncp` writes the narrative from the author's words,
// `@miadi/ncp-story-studio` validates it, and `@miadi/ncp-wampum-bridge`, the
// one package that knows both models, projects it and reports what did not
// cross. Nothing here weaves the belt or chooses its category: the bridge
// names both as owed to a person, and the page leaves them owed (Episode 57,
// authors-desk-and-wampum-2026-10-16.md).
import { deskToNcp } from "@miadi/authors-desk/ncp"
import type { AuthorsDesk } from "@miadi/authors-desk"
import { validateNcpDocument } from "@miadi/ncp-story-studio/schema"
import { needsAuthoring, projectNarrative } from "@miadi/ncp-wampum-bridge"

export interface DeskCrossing {
  ranAt: string
  /** The desk revision the crossing was run on. */
  deskRevision: string | null
  ncp: {
    document: ReturnType<typeof deskToNcp>["document"]
    errors: { path: string; message: string }[]
    warnings: { path: string; message: string }[]
  }
  provenance: ReturnType<typeof deskToNcp>["provenance"]
  belt: ReturnType<typeof projectNarrative>["belt"]
  report: ReturnType<typeof projectNarrative>["crossing"]
  needsAuthoring: boolean
}

export function runCrossing(desk: AuthorsDesk, deskRevision: string | null, at: string): DeskCrossing {
  const { document, narrative, provenance } = deskToNcp(desk)
  const validation = validateNcpDocument(document)
  const { belt, crossing } = projectNarrative(narrative, { title: narrative.title })
  return {
    ranAt: at,
    deskRevision,
    ncp: {
      document,
      errors: validation.errors.map((issue) => ({ path: issue.path, message: issue.message })),
      warnings: validation.warnings.map((issue) => ({ path: issue.path, message: issue.message })),
    },
    provenance,
    belt,
    report: crossing,
    needsAuthoring: needsAuthoring(crossing),
  }
}
