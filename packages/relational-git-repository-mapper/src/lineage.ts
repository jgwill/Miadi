// Lineage, pure: which git repository learned from which.
//
// A lineage is not a dependency. A repository that learned from another
// may import nothing from it: it took what the other explored and carries it
// on its own, sometimes with another way of knowing. A dependency is
// `consumes` in an owner hub's relations; a lineage is `learned-from`, here.
// William, screenwalk 2610221013 (Episode 297, V5 and V6): a forest of trees
// that grew independently of each other, influenced into their relationship,
// as a graph a model can navigate.

import { z } from "zod";
import {
  StatementSchema,
  attributionShape,
  refineAttribution,
} from "@medicine-wheel/capabilities";
import { RepositoryNodeIdSchema, parseJsonl, type MappingIssue } from "@medicine-wheel/developer-repository-mapping";

export const LineageRowSchema = z
  .object({
    /** the repository that learned */
    from: RepositoryNodeIdSchema,
    /** the repository it learned from */
    to: RepositoryNodeIdSchema,
    type: z.literal("learned-from"),
    /** what was learned, at most 55 words */
    description: StatementSchema.optional(),
    ...attributionShape,
  })
  .strict()
  .superRefine((row, ctx) => {
    refineAttribution(row, ctx);
    if (row.from.toLowerCase() === row.to.toLowerCase()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["to"], message: "a repository does not learn from itself" });
    }
  });

/** One `learned-from` row: `from` learned from `to`. */
export type LineageRow = z.infer<typeof LineageRowSchema>;

/** A lineage row and the file it was read from. */
export interface LineageEdge extends LineageRow {
  source: string;
}

/** One end of a lineage, seen from a repository. */
export interface LineageLink {
  /** the other repository */
  repository: string;
  description?: string;
  statedBy: string;
  statedAt: string;
  grounding: string[];
  revision: LineageRow["revision"];
  source: string;
}

export interface RepositoryLineage {
  /** what this repository learned from */
  learned_from: LineageLink[];
  /** the repositories that learned from this one */
  taught: LineageLink[];
}

export interface LineageGraph {
  /** every repository a lineage names, sorted */
  nodes: string[];
  edges: LineageEdge[];
}

const fold = (id: string) => id.toLowerCase();
const edgeKey = (row: { from: string; to: string }) => `${fold(row.from)} ${fold(row.to)}`;

/**
 * Lineage rows from several JSONL texts, in precedence order: the first text
 * that names a pair speaks for it, and a later row on the same pair is
 * reported and skipped. Never throws.
 */
export function parseLineage(texts: readonly { text: string; source: string }[]): { edges: LineageEdge[]; issues: MappingIssue[] } {
  const edges: LineageEdge[] = [];
  const issues: MappingIssue[] = [];
  const seen = new Map<string, string>();
  for (const { text, source } of texts) {
    const parsed = parseJsonl(text, LineageRowSchema, source);
    issues.push(...parsed.issues);
    for (const row of parsed.rows) {
      const key = edgeKey(row);
      const earlier = seen.get(key);
      if (earlier) {
        issues.push({ severity: "warning", file: source, nodeId: row.from, message: `${row.from} learned-from ${row.to} is already read from ${earlier}; skipped` });
        continue;
      }
      seen.set(key, source);
      edges.push({ ...row, source });
    }
  }
  return { edges, issues };
}

const linkOf = (edge: LineageEdge, repository: string): LineageLink => ({
  repository,
  ...(edge.description ? { description: edge.description } : {}),
  statedBy: edge.statedBy,
  statedAt: edge.statedAt,
  grounding: edge.grounding,
  revision: edge.revision,
  source: edge.source,
});

/** What a repository learned from, and who learned from it. Matched case-folded. */
export function lineageOf(repository: string, edges: readonly LineageEdge[]): RepositoryLineage {
  const id = fold(repository.startsWith("repository:") ? repository : `repository:${repository}`);
  const byRepository = (a: LineageLink, b: LineageLink) => a.repository.toLowerCase().localeCompare(b.repository.toLowerCase());
  return {
    learned_from: edges.filter((e) => fold(e.from) === id).map((e) => linkOf(e, e.to)).sort(byRepository),
    taught: edges.filter((e) => fold(e.to) === id).map((e) => linkOf(e, e.from)).sort(byRepository),
  };
}

/** The whole forest: every repository a lineage names, and every edge. */
export function lineageGraph(edges: readonly LineageEdge[]): LineageGraph {
  const nodes = new Map<string, string>();
  for (const e of edges) {
    for (const id of [e.from, e.to]) if (!nodes.has(fold(id))) nodes.set(fold(id), id);
  }
  return {
    nodes: [...nodes.values()].sort((a, b) => fold(a).localeCompare(fold(b))),
    edges: [...edges],
  };
}
