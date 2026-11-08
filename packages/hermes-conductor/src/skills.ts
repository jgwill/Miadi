// Skill installer for @miadi/hermes-conductor.
//
// Copies the teaching skills bundled with the package into a consuming agent's
// skills directory (default: <cwd>/.claude/skills). An agent that installs the
// package can then install the skills that teach it how to drive the package.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

export interface InstallSkillsOptions {
  /** Target skills directory. Default: <cwd>/.claude/skills */
  targetDir?: string;
  /** When true, report what would be installed without writing anything. */
  dryRun?: boolean;
  /**
   * Overwrite a skill directory that already exists. Default: false.
   *
   * A consuming agent may have *evolved* the skill it was seeded with —
   * verifying it against the real API and correcting it. That local version is
   * the more accurate one, and clobbering it destroys work the package cannot
   * regenerate. Existing skills are reported as `skipped` unless force is set.
   */
  force?: boolean;
  /** Override the bundled skills directory. Primarily for tests. */
  sourceDir?: string;
}

export interface InstalledSkill {
  name: string;
  source: string;
  target: string;
  /** `installed` — written. `skipped` — already present and `force` was not set. */
  status: "installed" | "skipped";
}

/**
 * Locate the `skills/` directory shipped with the package. At runtime this file
 * is `dist/skills.js`, so the bundled skills sit one level up in `../skills`.
 */
export function bundledSkillsDir(): string {
  return join(__dirname, "..", "skills");
}

/**
 * Install the bundled teaching skills into `options.targetDir`
 * (default `<cwd>/.claude/skills`). Returns one entry per skill directory that
 * contains a `SKILL.md`. With `dryRun`, nothing is written.
 */
export function installSkills(options: InstallSkillsOptions = {}): InstalledSkill[] {
  const source = options.sourceDir ?? bundledSkillsDir();
  if (!existsSync(source)) {
    throw new Error(`No bundled skills directory found at ${source}`);
  }
  const targetDir = options.targetDir ?? join(process.cwd(), ".claude", "skills");
  const names = readdirSync(source).filter((name) => {
    const p = join(source, name);
    return statSync(p).isDirectory() && existsSync(join(p, "SKILL.md"));
  });

  const results: InstalledSkill[] = [];
  for (const name of names) {
    const from = join(source, name);
    const to = join(targetDir, name);
    if (existsSync(to) && !options.force) {
      results.push({ name, source: from, target: to, status: "skipped" });
      continue;
    }
    if (!options.dryRun) {
      mkdirSync(dirname(to), { recursive: true });
      cpSync(from, to, { recursive: true });
    }
    results.push({ name, source: from, target: to, status: "installed" });
  }
  return results;
}
