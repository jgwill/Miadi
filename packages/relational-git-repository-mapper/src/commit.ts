// Which capability rows a commit changed (jgwill/Miadi#993). A row is changed
// when the commit changes a file that defines it: for a package or an app, any
// file in its folder; for a CLI, its entry point; for a skill, its SKILL.md. A
// package.json whose change is only its version and its dependency ranges,
// and a lockfile, define nothing, so a commit that changes only those
// changes no capability. Each answer is a pending attribution until a person
// reads it.

import { execFileSync } from "node:child_process";
import { posix } from "node:path";
import type { Attribution, CapabilityFacet } from "@medicine-wheel/capabilities";
import { parseGithubRemote } from "@medicine-wheel/developer-repository-mapping";
import { capabilityAddress, kindOf, type CapabilityKind } from "./capabilities";
import { parseTraceRef, repositoryKey } from "./join";
import { readCapabilities } from "./read";

export interface CommitCapability {
  /** `miadi-capability://<owner>/<repo>/<kind>/<name>` */
  address: string;
  nodeId: string;
  kind: CapabilityKind;
  name: string;
  /** the files of the commit that define it */
  files: string[];
  /** the version its package.json names at the commit (a CLI: the package that ships it); absent for a skill or when the manifest is unreadable there */
  version?: string;
  /** true when the commit itself changed that version: it is the release this change shipped in, not an earlier one */
  versionChanged?: boolean;
  /** the commit and its files; `revision` is `pending` until a person reads it */
  attribution: Attribution;
}

export interface CommitCapabilities {
  /** `owner/name@sha`, as asked */
  commit: string;
  /** `repository:<owner>/<name>`, spelled as the registry rows spell it when one does */
  repository: string;
  /** the full sha */
  sha: string;
  /** every file the commit changed against its first parent */
  files: string[];
  /** `versions-only`: every file changed is a lockfile or a package.json whose version or dependency ranges alone moved */
  skipped?: "versions-only";
  capabilities: CommitCapability[];
}

export type CommitReadFailure = "not-a-commit-ref" | "clone-not-of-repository" | "commit-not-in-clone" | "merge-commit" | "not-on-origin";

export class CommitReadError extends Error {
  constructor(
    readonly code: CommitReadFailure,
    message: string,
  ) {
    super(message);
    this.name = "CommitReadError";
  }
}

const LOCKFILES = new Set(["pnpm-lock.yaml", "package-lock.json", "npm-shrinkwrap.json", "yarn.lock", "bun.lockb"]);
const DEPENDENCY_FIELDS = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];

/** A package.json with its version removed and each dependency map reduced to its names. Undefined when it does not parse. */
function manifestShape(text: string | undefined): string | undefined {
  if (text === undefined) return undefined;
  try {
    const json = JSON.parse(text) as Record<string, unknown>;
    if (typeof json !== "object" || json === null || Array.isArray(json)) return undefined;
    const { version: _version, ...rest } = json;
    for (const field of DEPENDENCY_FIELDS) {
      const map = rest[field];
      if (map && typeof map === "object" && !Array.isArray(map)) rest[field] = Object.keys(map).sort();
    }
    return JSON.stringify(rest);
  } catch {
    return undefined;
  }
}

/** A package.json whose change, before to after, is only its version and the ranges of the dependencies it already had. */
export function changesOnlyVersions(before: string | undefined, after: string | undefined): boolean {
  const a = manifestShape(before);
  const b = manifestShape(after);
  return a !== undefined && a === b;
}

/** The `version` a package.json text names, or undefined. */
function manifestVersion(text: string | undefined): string | undefined {
  if (text === undefined) return undefined;
  try {
    const v = (JSON.parse(text) as { version?: unknown }).version;
    return typeof v === "string" && v.trim() ? v.trim() : undefined;
  } catch {
    return undefined;
  }
}

/** The path a shipped row's grounding names (`owner/name@sha:<path>`), or undefined. */
function groundedPath(row: CapabilityFacet): string | undefined {
  for (const g of row.grounding) {
    const m = /^[^\s@]+@[0-9a-f]+:(.+)$/i.exec(g);
    if (m) return m[1];
  }
  return undefined;
}

/** The files a CLI entry point may be committed as: the `bin` path, and for a `dist/<x>.js` its `src/<x>` source. */
function entryCandidates(folder: string, entry: string): string[] {
  const rel = posix.normalize(entry.replace(/^\.\//, ""));
  const out = [posix.join(folder, rel)];
  const built = /^dist\/(.+)\.(?:c|m)?js$/.exec(rel);
  if (built) for (const ext of ["ts", "tsx", "mts", "cts", "js", "mjs", "cjs"]) out.push(posix.join(folder, "src", `${built[1]}.${ext}`));
  return out;
}

/** A package's `bin` entry for one command: `bin` as a string ships the package's own name, unscoped. */
function binEntry(manifest: string | undefined, command: string): string | undefined {
  try {
    const json = JSON.parse(manifest ?? "") as { name?: unknown; bin?: unknown };
    if (typeof json.bin === "string") {
      const own = typeof json.name === "string" ? json.name.replace(/^@[^/]+\//, "") : undefined;
      return own === command ? json.bin : undefined;
    }
    if (json.bin && typeof json.bin === "object") {
      const entry = (json.bin as Record<string, unknown>)[command];
      return typeof entry === "string" ? entry : undefined;
    }
  } catch {
    // an unreadable manifest ships no command
  }
  return undefined;
}

export interface ChangedCapabilitiesInput {
  /** `repository:<owner>/<name>` */
  repository: string;
  /** `owner/name@sha`, used in each attribution's grounding */
  commit: string;
  /** the files the commit changed */
  files: readonly string[];
  /** a file's text at the commit (`after`) or at its first parent (`before`); undefined when it is not there */
  read: (path: string, at: "before" | "after") => string | undefined;
  /** the registry's rows */
  rows: readonly CapabilityFacet[];
  /** who states the attributions; default this package */
  by?: string;
  /** when; default now */
  at?: string;
}

/** The pure half: which of the repository's rows the changed files define. */
export function changedCapabilities(input: ChangedCapabilitiesInput): Pick<CommitCapabilities, "capabilities" | "skipped"> {
  const key = repositoryKey(input.repository.replace(/^repository:/, ""));
  const defining = input.files.filter((f) => {
    if (LOCKFILES.has(posix.basename(f))) return false;
    if (posix.basename(f) === "package.json") return !changesOnlyVersions(input.read(f, "before"), input.read(f, "after"));
    return true;
  });
  if (input.files.length && !defining.length) return { skipped: "versions-only", capabilities: [] };

  const rows = input.rows.filter((r) => r.providedBy.some((p) => p.startsWith("repository:") && repositoryKey(p.slice("repository:".length)) === key));
  const provider = (r: CapabilityFacet) => r.providedBy.find((p) => p.startsWith("repository:") && repositoryKey(p.slice("repository:".length)) === key)!;

  // A file belongs to the deepest package or app folder that holds it.
  const packages = rows
    .flatMap((r) => {
      const kind = kindOf(r.nodeId);
      if (kind !== "package" && kind !== "app") return [];
      const manifest = groundedPath(r);
      return manifest && posix.basename(manifest) === "package.json" ? [{ row: r, kind, folder: posix.dirname(manifest) }] : [];
    })
    .sort((a, b) => b.folder.length - a.folder.length);
  const inFolder = (file: string, folder: string) => folder === "." || file.startsWith(`${folder}/`);
  const changed = new Map<string, { row: CapabilityFacet; kind: CapabilityKind; files: string[] }>();
  const add = (row: CapabilityFacet, kind: CapabilityKind, file: string) => {
    const known = changed.get(row.nodeId) ?? { row, kind, files: [] };
    if (!known.files.includes(file)) known.files.push(file);
    changed.set(row.nodeId, known);
  };
  for (const file of defining) {
    const owner = packages.find((p) => inFolder(file, p.folder));
    if (owner) add(owner.row, owner.kind, file);
  }
  for (const row of rows) {
    const kind = kindOf(row.nodeId);
    const path = groundedPath(row);
    if (!path) continue;
    // A skill and a decision are read from one file each: the commit changed them when it changed that file.
    if ((kind === "skill" || kind === "decision") && defining.includes(path)) add(row, kind, path);
    // A CLI's entry point lives in its package's folder: a commit that changed nothing there reads no manifest for it.
    if (kind === "cli" && posix.basename(path) === "package.json" && defining.some((f) => inFolder(f, posix.dirname(path)))) {
      const entry = binEntry(input.read(path, "after") ?? input.read(path, "before"), row.name);
      if (!entry) continue;
      for (const candidate of entryCandidates(posix.dirname(path), entry)) if (defining.includes(candidate)) add(row, "cli", candidate);
    }
  }

  const at = input.at ?? new Date().toISOString();
  const by = input.by ?? "@miadi/relational-git-repository-mapper";
  const capabilities = [...changed.values()]
    .map(({ row, kind, files }) => {
      // A package, an app and a CLI are versioned by the manifest their row is grounded in, as it reads at the commit.
      const manifest = kind === "skill" || kind === "decision" ? undefined : groundedPath(row);
      const isManifest = manifest !== undefined && posix.basename(manifest) === "package.json";
      const version = isManifest ? manifestVersion(input.read(manifest, "after")) : undefined;
      const versionChanged = isManifest && version !== undefined && manifestVersion(input.read(manifest, "before")) !== version;
      return { row, kind, files, version, versionChanged };
    })
    .map(({ row, kind, files, version, versionChanged }) => ({
      address: capabilityAddress(provider(row), kind, row.name),
      nodeId: row.nodeId,
      kind,
      name: row.name,
      ...(version ? { version } : {}),
      ...(versionChanged ? { versionChanged: true } : {}),
      files: files.sort(),
      attribution: { statedBy: by, statedAt: at, grounding: [input.commit, ...files.sort().map((f) => `${input.commit}:${f}`)], revision: "pending" as const },
    }))
    .sort((a, b) => a.address.localeCompare(b.address));
  return { capabilities };
}

/** `owner/name` of a remote URL: GitHub's, else the last two segments of the path (a host's own git server). */
export function remoteRepository(url: string): string | undefined {
  const github = parseGithubRemote(url);
  if (github) return `${github.owner}/${github.name}`;
  const m = /[/:]([^/:\s]+)\/([^/\s]+?)(?:\.git)?\/?$/.exec(url.trim());
  return m ? `${m[1]}/${m[2]}` : undefined;
}

const git = (clone: string, args: string[]): string | undefined => {
  try {
    return execFileSync("git", ["-C", clone, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024, timeout: 15_000 });
  } catch {
    return undefined;
  }
};

export interface CommitCapabilitiesOptions {
  /** the registry's rows; default {@link readCapabilities} (a host's JSONL, then the shipped scan) */
  rows?: readonly CapabilityFacet[];
  by?: string;
  at?: string;
  /** refuse a commit no `origin` remote-tracking branch holds: a local, amended or rebased-away commit is not what was pushed */
  onOrigin?: boolean;
}

/**
 * The capability rows `owner/name@sha` changed, read from a local clone whose
 * `origin` is that repository. Read-only: `git remote get-url`, `rev-parse`,
 * `diff`, `show`. Never fetches. Throws {@link CommitReadError} when the ref is
 * not a commit ref, the clone's origin names another repository, the clone
 * does not hold the commit, the commit is a merge (against its first parent a merge
 * counts everything it brought in as its own), or, with `onOrigin`, no `origin`
 * remote-tracking branch holds it.
 */
export function capabilitiesOfCommit(ref: string, clone: string, options: CommitCapabilitiesOptions = {}): CommitCapabilities {
  const rows = options.rows ?? readCapabilities().capabilities;
  const t = parseTraceRef(ref);
  if (!t) throw new CommitReadError("not-a-commit-ref", `${ref} is not owner/name@sha`);
  const origin = git(clone, ["remote", "get-url", "origin"])?.trim();
  const named = origin ? remoteRepository(origin) : undefined;
  if (!named || repositoryKey(named) !== t.key) {
    throw new CommitReadError("clone-not-of-repository", `${clone}'s origin is ${origin ?? "unset"}, not ${t.repository}`);
  }
  const sha = git(clone, ["rev-parse", "--verify", "--quiet", `${t.sha}^{commit}`])?.trim();
  if (!sha) throw new CommitReadError("commit-not-in-clone", `${clone} does not hold ${t.sha}`);
  const parents = (git(clone, ["rev-list", "--parents", "-n", "1", sha]) ?? "").trim().split(/\s+/).slice(1);
  if (parents.length > 1) throw new CommitReadError("merge-commit", `${sha} is a merge of ${parents.length} parents`);
  if (options.onOrigin && !git(clone, ["for-each-ref", "--contains", sha, "--count=1", "--format=%(refname)", "refs/remotes/origin"])?.trim()) {
    throw new CommitReadError("not-on-origin", `no origin branch holds ${sha}`);
  }
  const parent = git(clone, ["rev-parse", "--verify", "--quiet", `${sha}^1`])?.trim();
  const listed = parent
    ? git(clone, ["diff", "--name-only", "--no-renames", parent, sha])
    : git(clone, ["diff-tree", "--root", "-r", "--name-only", "--no-commit-id", "--no-renames", sha]);
  const files = (listed ?? "").split("\n").map((f) => f.trim()).filter(Boolean);
  const read = (path: string, at: "before" | "after") => {
    const rev = at === "after" ? sha : parent;
    return rev ? git(clone, ["show", `${rev}:${path}`]) : undefined;
  };
  const repository =
    rows.flatMap((r) => r.providedBy).find((p) => p.startsWith("repository:") && repositoryKey(p.slice("repository:".length)) === t.key) ??
    `repository:${t.repository}`;
  const commit = `${t.repository}@${t.sha}`;
  return { commit, repository, sha, files, ...changedCapabilities({ repository, commit, files, read, rows, by: options.by, at: options.at }) };
}
