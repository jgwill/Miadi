/**
 * Self-Knowledge — what miadi-code knows about itself at boot.
 *
 * Forged from a real failure: an agent asked what version it was searched the
 * filesystem for four turns and answered with a VS Code extension version, then
 * a CLI binary version. Both wrong. It never read its own package.json, because
 * nothing had ever put that in front of it.
 *
 * The same shape as the identity defect next door — the capability existed
 * (platform.ts can probe every surface; commit 8cccf812 is literally titled
 * "the agent can name what it can reach") and the NAMING AT BOOT did not.
 * Knowledge that lives only in the code has to be rediscovered by hand, turn
 * after turn, by every agent that runs.
 *
 * Every function here degrades to "unknown" rather than throwing. A shell with
 * no git, a tarball install with no repo — the agent still boots.
 */

import { execFileSync } from 'child_process';
import { existsSync, readFileSync, readdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const HERE = dirname(fileURLToPath(import.meta.url));

/** Run git read-only, returning undefined on any failure. */
function git(args: string[], cwd: string): string | undefined {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 3000,
    }).trim() || undefined;
  } catch {
    return undefined;
  }
}

export interface PackageIdentity {
  name: string;
  version: string;
  bins: string[];
  /** Directory holding package.json — the anchor for every git question. */
  root?: string;
}

/** Read the manifest that actually shipped, not a guess about it. */
export function readPackageIdentity(): PackageIdentity {
  // dist/ sits one level under the package root; src/ does too when run via tsx.
  for (const candidate of [join(HERE, '..'), join(HERE, '..', '..')]) {
    const manifest = join(candidate, 'package.json');
    if (!existsSync(manifest)) continue;
    try {
      const pkg = JSON.parse(readFileSync(manifest, 'utf8')) as {
        name?: string; version?: string; bin?: Record<string, string>;
      };
      if (!pkg.name) continue;
      return {
        name: pkg.name,
        version: pkg.version ?? 'unknown',
        bins: Object.keys(pkg.bin ?? {}),
        root: candidate,
      };
    } catch {
      // A torn manifest is not a reason to refuse to start.
    }
  }
  return { name: 'unknown', version: 'unknown', bins: [] };
}

export interface VersionDrift {
  version: string;
  /** Commit that introduced this version string, when findable. */
  versionCommit?: string;
  versionDate?: string;
  /** Commits touching this package since that commit. */
  commitsSince?: number;
  branch?: string;
  head?: string;
  headSubject?: string;
}

/**
 * How far the working tree has travelled past its own version number.
 *
 * A rename is not a bump. The manifest said 0.1.4 while the package had been
 * renamed and had grown a dependency, and nothing anywhere said so out loud.
 */
export function describeVersionDrift(pkg: PackageIdentity = readPackageIdentity()): VersionDrift {
  const drift: VersionDrift = { version: pkg.version };
  if (!pkg.root) return drift;

  drift.branch = git(['rev-parse', '--abbrev-ref', 'HEAD'], pkg.root);
  drift.head = git(['rev-parse', '--short', 'HEAD'], pkg.root);
  drift.headSubject = git(['log', '-1', '--format=%s'], pkg.root);

  // The commit that first wrote this exact version string into the manifest.
  // -S finds the change that introduced it; the last line is the earliest.
  const introduced = git(
    ['log', '--format=%h %ad', '--date=short', `-S"version": "${pkg.version}"`, '--', 'package.json'],
    pkg.root,
  );
  const oldest = introduced?.split('\n').filter(Boolean).pop();
  if (oldest) {
    const [hash, date] = oldest.split(/\s+/);
    drift.versionCommit = hash;
    drift.versionDate = date;
    const count = git(['rev-list', '--count', `${hash}..HEAD`, '--', '.'], pkg.root);
    if (count) drift.commitsSince = Number.parseInt(count, 10);
  }
  return drift;
}

/** One line a human or a model can read: "0.1.4 +20 since 4fc5e37e (2026-03-05)". */
export function formatVersionDrift(drift: VersionDrift): string {
  // `0` is a real answer — "clean" — not an absent one, so test for undefined.
  if (drift.commitsSince === undefined || !drift.versionCommit) return drift.version;
  if (drift.commitsSince === 0) return `${drift.version} (clean at ${drift.versionCommit})`;
  return `${drift.version} +${drift.commitsSince} since ${drift.versionCommit}` +
    (drift.versionDate ? ` (${drift.versionDate})` : '');
}

export interface McpInventory {
  /** Config files found on disk. */
  configsPresent: string[];
  configDir?: string;
  /**
   * Servers this process actually has. miadi-code launches no MCP servers of
   * its own, so this is honestly empty rather than optimistically inferred
   * from the files lying next to it.
   */
  connected: string[];
}

/**
 * Configs on disk versus servers actually reachable.
 *
 * These are not the same thing and conflating them is why guidance like "if
 * mcp__qmd__* is in your toolset, USE IT" reads as available when the toolset
 * is empty. Naming the difference is the whole point.
 */
export function describeMcp(repoRoot?: string): McpInventory {
  const roots = [repoRoot, process.env.MIADI_REPO_ROOT, '/a/src/Miadi-18'].filter(Boolean) as string[];
  for (const root of roots) {
    const dir = join(root, 'etc');
    if (!existsSync(dir)) continue;
    try {
      const configsPresent = readdirSync(dir)
        .filter(f => f.startsWith('mcp-config-') && f.endsWith('.json'))
        .map(f => f.replace(/^mcp-config-/, '').replace(/\.json$/, ''))
        .sort();
      if (configsPresent.length) return { configsPresent, configDir: dir, connected: [] };
    } catch {
      // unreadable etc/ is simply no inventory
    }
  }
  return { configsPresent: [], connected: [] };
}

export interface SelfDescription {
  pkg: PackageIdentity;
  drift: VersionDrift;
  mcp: McpInventory;
}

export function describeSelf(repoRoot?: string): SelfDescription {
  const pkg = readPackageIdentity();
  return { pkg, drift: describeVersionDrift(pkg), mcp: describeMcp(repoRoot) };
}

/**
 * The block folded into the system prompt at boot.
 *
 * Deliberately terse and factual. This is not persona — it is the set of
 * answers the agent would otherwise spend turns groping the filesystem for.
 */
export function selfKnowledgeBlock(self: SelfDescription = describeSelf()): string {
  const lines = [
    'What you are, concretely:',
    `- package ${self.pkg.name} ${formatVersionDrift(self.drift)}`,
  ];
  if (self.pkg.bins.length) lines.push(`- binaries: ${self.pkg.bins.join(', ')}`);
  if (self.drift.branch || self.drift.head) {
    lines.push(`- branch ${self.drift.branch ?? 'unknown'} at ${self.drift.head ?? 'unknown'}` +
      (self.drift.headSubject ? ` — ${self.drift.headSubject}` : ''));
  }
  if (self.drift.commitsSince && self.drift.commitsSince > 0) {
    lines.push(`- the manifest version is BEHIND the tree: ${self.drift.commitsSince} commits since it was cut.`);
    lines.push('  Say so if asked what version you are; do not read a version off a neighbouring tool.');
  }
  if (self.mcp.configsPresent.length) {
    lines.push(
      `- ${self.mcp.configsPresent.length} MCP configs exist (${self.mcp.configsPresent.join(', ')}), ` +
      `and ${self.mcp.connected.length === 0 ? 'NONE are connected in this process' : self.mcp.connected.join(', ')}.`,
      '  A config on disk is not a tool in your hand. Reach those services over the shell.',
    );
  }
  return lines.join('\n');
}
