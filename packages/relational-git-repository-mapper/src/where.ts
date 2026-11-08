// Checking where repositories live, on Node: GitHub's API (with a token from
// GH_TOKEN, GITHUB_TOKEN or `gh auth token`, so a private repository is seen)
// and a host's bare repositories (`<root>/<owner>/<name>.git`, /srv/git by
// default). Read-only. Without a token, a 404 cannot tell a private
// repository from a missing one, and the reading says `unchecked`.

import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { parseRepositoryNodeId } from "@medicine-wheel/developer-repository-mapping";
import type { RepositoryWhere } from "./hosts";

const run = promisify(execFile);

export interface CheckWhereOptions {
  checkedBy: string;
  now?: Date;
  /** folders holding `<owner>/<name>.git`; default MIADI_HOST_GIT_ROOTS (colon-separated), else /srv/git */
  hostGitRoots?: string[];
  /** default GH_TOKEN, GITHUB_TOKEN, else `gh auth token`; null checks without one */
  githubToken?: string | null;
  fetch?: typeof globalThis.fetch;
}

async function tokenOf(given?: string | null): Promise<string | undefined> {
  if (given === null) return undefined;
  if (given) return given;
  const env = process.env.GH_TOKEN?.trim() || process.env.GITHUB_TOKEN?.trim();
  if (env) return env;
  try {
    const { stdout } = await run("gh", ["auth", "token"], { timeout: 10_000 });
    return stdout.trim() || undefined;
  } catch {
    return undefined;
  }
}

export async function checkWhere(repositories: readonly string[], options: CheckWhereOptions): Promise<RepositoryWhere[]> {
  const roots = options.hostGitRoots ?? (process.env.MIADI_HOST_GIT_ROOTS?.split(":").filter(Boolean) || ["/srv/git"]);
  const token = await tokenOf(options.githubToken);
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const checkedAt = (options.now ?? new Date()).toISOString();
  const host = hostname();
  const out: RepositoryWhere[] = [];
  for (const raw of repositories) {
    const id = raw.startsWith("repository:") ? raw : `repository:${raw}`;
    const repo = parseRepositoryNodeId(id);
    if (!repo) continue;
    const base = { repository: id, checkedBy: options.checkedBy, checkedAt };

    let github: { status: number; body?: { html_url?: string; private?: boolean; archived?: boolean } } = { status: 0 };
    try {
      const res = await fetchImpl(`https://api.github.com/repos/${repo.owner}/${repo.name}`, {
        headers: { accept: "application/vnd.github+json", "user-agent": "miadi-repomap", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        signal: AbortSignal.timeout(15_000),
      });
      github = { status: res.status, ...(res.ok ? { body: (await res.json()) as typeof github.body } : {}) };
    } catch {
      github = { status: 0 };
    }
    if (github.body) {
      out.push({
        ...base,
        host: "github",
        url: github.body.html_url ?? `https://github.com/${repo.owner}/${repo.name}`,
        ...(github.body.private ? { private: true } : {}),
        ...(github.body.archived ? { archived: true } : {}),
      });
      continue;
    }

    const bare = roots
      .flatMap((root) => [join(root, repo.owner, `${repo.name}.git`), join(root, repo.owner, repo.name)])
      .find((path) => existsSync(join(path, "HEAD")));
    if (bare) {
      out.push({ ...base, host: "host-git", url: `${host}:${bare}`, note: `not on GitHub (${github.status || "no answer"}); a bare repository on ${host}` });
      continue;
    }

    if (github.status === 404 && token) {
      out.push({ ...base, host: "missing", note: `404 from GitHub with a token; no bare repository under ${roots.join(", ")}` });
    } else {
      out.push({
        ...base,
        host: "unchecked",
        note: github.status === 404 ? "404 from GitHub without a token: private or missing" : `GitHub did not answer (${github.status || "no answer"})`,
      });
    }
  }
  return out;
}
