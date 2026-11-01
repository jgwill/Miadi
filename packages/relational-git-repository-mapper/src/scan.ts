// The scan, on Node: a clone's packages, CLIs and skills read at one commit,
// from git objects, never from the working tree. A clone on another branch
// or with edits of its own reads the same as a clean one, and every row names
// the commit it was read at. Read-only: git ls-tree, git show, git rev-parse.

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { CapabilityFacet } from "@medicine-wheel/capabilities";
import { parseGithubRemote, repositoryNodeId } from "@medicine-wheel/developer-repository-mapping";
import type { PackageReading } from "./impact";
import {
  capabilityId,
  capabilityRows,
  CODE_READERS,
  packageManifests,
  parsePackageJson,
  parseSkillFrontMatter,
  skillFiles,
  workspaceGlobs,
  type Artefact,
} from "./capabilities";

const run = promisify(execFile);

async function git(clone: string, args: string[]): Promise<string | undefined> {
  try {
    const { stdout } = await run("git", ["-C", clone, ...args], { maxBuffer: 256 * 1024 * 1024 });
    return stdout;
  } catch {
    return undefined;
  }
}

export interface ScanOptions {
  /** the ref to read; default the remote's default branch (`origin/HEAD`), else HEAD */
  ref?: string;
  /** `owner/name` or `repository:owner/name`; default from the `origin` remote */
  repository?: string;
  observedBy: string;
  now?: Date;
}

export interface ScanResult {
  repository: string;
  ref: string;
  commit: string;
  capabilities: CapabilityFacet[];
  /** each package's version and the ranges it declares, all of them */
  packages: PackageReading[];
}

export async function scanRepository(clone: string, options: ScanOptions): Promise<ScanResult> {
  if ((await git(clone, ["rev-parse", "--git-dir"])) === undefined) throw new Error(`not a git clone: ${clone}`);
  const ref = options.ref ?? ((await git(clone, ["rev-parse", "--verify", "-q", "origin/HEAD"])) ? "origin/HEAD" : "HEAD");
  const commit = (await git(clone, ["rev-parse", "--verify", `${ref}^{commit}`]))?.trim();
  if (!commit) throw new Error(`${clone}: no commit at ${ref}`);

  let repository = options.repository
    ? options.repository.startsWith("repository:") ? options.repository : `repository:${options.repository}`
    : undefined;
  if (!repository) {
    const remote = parseGithubRemote((await git(clone, ["remote", "get-url", "origin"]))?.trim() ?? "");
    if (!remote) throw new Error(`${clone}: origin is not on GitHub; pass --repository owner/name`);
    repository = repositoryNodeId(remote.owner, remote.name);
  }

  const files = ((await git(clone, ["ls-tree", "-r", "--name-only", commit])) ?? "").split("\n").filter(Boolean);
  const show = (path: string) => git(clone, ["show", `${commit}:${path}`]);
  const globs = workspaceGlobs(await show("package.json"), files.includes("pnpm-workspace.yaml") ? await show("pnpm-workspace.yaml") : undefined);

  const artefacts: Artefact[] = [];
  const packages: PackageReading[] = [];
  for (const manifest of packageManifests(globs, files)) {
    const pkg = parsePackageJson((await show(manifest)) ?? "");
    if (!pkg.name) continue;
    packages.push({
      capability: capabilityId("package", pkg.name),
      name: pkg.name,
      ...(pkg.version ? { version: pkg.version } : {}),
      repository,
      path: manifest,
      commit: commit.slice(0, 12),
      dependsOn: pkg.dependsOn,
    });
    artefacts.push({ kind: "package", name: pkg.name, ...(pkg.description ? { description: pkg.description } : {}), path: manifest });
    for (const bin of pkg.bins) {
      artefacts.push({ kind: "cli", name: bin, description: `The ${bin} command, shipped by ${pkg.name}.`, path: manifest });
    }
  }
  for (const file of skillFiles(files)) {
    const front = parseSkillFrontMatter((await show(file)) ?? "");
    const name = front.name ?? file.split("/").slice(-2, -1)[0];
    if (!name) continue;
    artefacts.push({ kind: "skill", name, ...(front.description ? { description: front.description } : {}), path: file });
  }
  // Capabilities defined in code, each by the reader written for its repository's file.
  for (const reader of CODE_READERS) {
    if (reader.repository.toLowerCase() !== repository.toLowerCase() || !files.includes(reader.path)) continue;
    artefacts.push(...reader.read((await show(reader.path)) ?? ""));
  }

  const observedAt = (options.now ?? new Date()).toISOString();
  return {
    repository,
    ref,
    commit,
    capabilities: capabilityRows(artefacts, { repository, commit, observedBy: options.observedBy, observedAt }),
    packages,
  };
}
