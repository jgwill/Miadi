// Where a git repository lives, pure. A record or a scan names
// `repository:<owner>/<name>`, and that name does not say where the repository
// is: GitHub, a host's own git server (gaia's /srv/git holds jgwill/episodes,
// the chronicle vessel), or nowhere, when a record named a repository that
// does not exist. A reading says which, who checked and when; a repository no
// reading names is `unchecked`. Only a GitHub repository gets a GitHub link.

import { z } from "zod";
import { TimestampSchema } from "@medicine-wheel/capabilities";
import { RepositoryNodeIdSchema, parseJsonl, type MappingIssue } from "@medicine-wheel/developer-repository-mapping";

export const RepositoryHostSchema = z.enum(["github", "host-git", "missing", "unchecked"]);
export type RepositoryHost = z.infer<typeof RepositoryHostSchema>;

export const RepositoryWhereSchema = z
  .object({
    repository: RepositoryNodeIdSchema,
    host: RepositoryHostSchema,
    /** github: the web page; host-git: `<host>:<path>` of the bare repository */
    url: z.string().min(1).optional(),
    private: z.boolean().optional(),
    archived: z.boolean().optional(),
    /** why, in a few words: "404 from GitHub with a token, no /srv/git/jgwill/x.git" */
    note: z.string().min(1).optional(),
    checkedBy: z.string().min(1),
    checkedAt: TimestampSchema,
  })
  .strict();

export type RepositoryWhere = z.infer<typeof RepositoryWhereSchema>;

const fold = (id: string) => id.toLowerCase();

/**
 * Readings from several JSONL texts, in precedence order: the first to name a
 * repository speaks for it. Never throws.
 */
export function parseWhere(texts: readonly { text: string; source: string }[]): { readings: RepositoryWhere[]; issues: MappingIssue[] } {
  const readings: RepositoryWhere[] = [];
  const issues: MappingIssue[] = [];
  const seen = new Set<string>();
  for (const { text, source } of texts) {
    const parsed = parseJsonl(text, RepositoryWhereSchema, source);
    issues.push(...parsed.issues);
    for (const row of parsed.rows) {
      if (seen.has(fold(row.repository))) continue;
      seen.add(fold(row.repository));
      readings.push(row);
    }
  }
  return { readings, issues };
}

/** Where a repository lives, or `unchecked` when no reading names it. Matched case-folded. */
export function whereOf(repository: string, readings: readonly RepositoryWhere[]): RepositoryWhere | { repository: string; host: "unchecked" } {
  const id = repository.startsWith("repository:") ? repository : `repository:${repository}`;
  return readings.find((r) => fold(r.repository) === fold(id)) ?? { repository: id, host: "unchecked" };
}

/** The web page of a repository: only GitHub repositories have one here. */
export function webUrlOf(where: { host: RepositoryHost; url?: string }): string | undefined {
  return where.host === "github" ? where.url : undefined;
}
