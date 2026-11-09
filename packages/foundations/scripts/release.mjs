#!/usr/bin/env node
// Publish @miadi/foundations when the packets changed since the published version.
//
// Run it after committing a new or changed foundations/<topic>/ packet:
//   node packages/foundations/scripts/release.mjs            # publish if anything changed
//   node packages/foundations/scripts/release.mjs --dry-run  # say what it would do
//   node packages/foundations/scripts/release.mjs --force    # publish even with no change
//
// The same script runs in .github/workflows/foundations-publish.yml.
//
// How it decides. The registry records the commit each version was packed from
// (`gitHead`). When nothing that ships (SHIPPED below) changed between that commit
// and HEAD, the published package already carries HEAD's packets and nothing is
// published. pnpm records gitHead only from a committed tree (0.1.4 was published
// with the bump uncommitted and has none), so the bump is committed before the
// publish, and a version without gitHead falls back to the commit that set it.
//
// Version. The local version when it is ahead of the registry (a deliberate minor
// bump), otherwise the published version's next patch.
//
// Client. pnpm locally, as packages/AGENTS.md requires. npm in GitHub Actions,
// because npm alone speaks trusted publishing; prepublishOnly runs the workspace
// guard first, and this package has no dependencies to rewrite.
//
// Locally the bump is committed with a pathspec before the publish (Ref:
// jgwill/Miadi#547). If the publish then fails, the next run finds the local
// version ahead of the registry and publishes that number. Pushing stays with
// whoever ran it. In CI nothing is committed: the registry is the record.
//
// Ref: jgwill/Miadi#547
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const PKG_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const PKG_JSON = join(PKG_DIR, "package.json");
const NAME = "@miadi/foundations";
const WATCHED = ["foundations", "packages/foundations"];
// What the tarball is built from. Changes elsewhere (this script, tests, rispecs,
// package.json's version) do not call for a publish.
const SHIPPED = [
  "foundations",
  "packages/foundations/index.js",
  "packages/foundations/index.d.ts",
  "packages/foundations/cli.js",
  "packages/foundations/README.md",
  "packages/foundations/skills",
  "packages/foundations/scripts/bundle.mjs",
];
const IN_CI = process.env.GITHUB_ACTIONS === "true";
const DRY = process.argv.includes("--dry-run");
const FORCE = process.argv.includes("--force");

const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts }).trim();
const say = (msg) => console.log(`foundations-release: ${msg}`);
const fail = (msg) => {
  console.error(`foundations-release: ${msg}`);
  process.exit(1);
};

const ROOT = run("git", ["rev-parse", "--show-toplevel"], { cwd: PKG_DIR });
const git = (...args) => run("git", args, { cwd: ROOT });

// Published content must be a commit: uncommitted or untracked packet files would
// ship (the bundle reads the filesystem) without existing anywhere in git.
const dirty = git("status", "--porcelain", "--", ...WATCHED);
if (dirty) fail(`commit these first, published content must be a commit:\n${dirty}`);

function published() {
  try {
    // With one field present (no gitHead) npm answers a bare string, and npm 12 a
    // list holding that string, not an object.
    const raw = JSON.parse(run("npm", ["view", NAME, "version", "gitHead", "--json"]));
    const answer = Array.isArray(raw) ? raw.at(-1) : raw;
    return typeof answer === "string" ? { version: answer } : answer;
  } catch (err) {
    if (/E404|404 Not Found/.test(String(err.stderr ?? err))) return null;
    throw err;
  }
}

const pub = published();
const head = git("rev-parse", "HEAD");

// The commit the published version was packed from: its gitHead, or else the
// commit that set package.json to that version.
function publishedCommit() {
  if (!pub) return null;
  if (pub.gitHead) {
    try {
      git("cat-file", "-e", `${pub.gitHead}^{commit}`);
      return pub.gitHead;
    } catch {
      say(`published gitHead ${pub.gitHead.slice(0, 8)} is not in this clone`);
      return null;
    }
  }
  const escaped = pub.version.replace(/\./g, "\\.");
  const setter = git("log", "-1", "--format=%H", `-G"version": "${escaped}"`, "--", "packages/foundations/package.json");
  if (setter) say(`${pub.version} has no gitHead, using ${setter.slice(0, 8)}, the commit that set it`);
  return setter || null;
}

const base = FORCE ? null : publishedCommit();
if (base) {
  const changed = git("diff", "--name-only", base, "HEAD", "--", ...SHIPPED);
  if (!changed) {
    say(`nothing to publish, ${NAME}@${pub.version} already carries HEAD's packets`);
    process.exit(0);
  }
  say(`changed since ${pub.version}:\n  ${changed.split("\n").join("\n  ")}`);
} else if (pub && !FORCE) {
  say(`cannot tell what ${pub.version} was packed from, publishing`);
}

const pkg = JSON.parse(readFileSync(PKG_JSON, "utf8"));
const parse = (v) => v.split(".").map(Number);
const ahead = (a, b) => {
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};
let next = pkg.version;
if (pub && !ahead(pkg.version, pub.version)) {
  const [maj, min, pat] = parse(pub.version);
  next = `${maj}.${min}.${pat + 1}`;
}

if (DRY) {
  say(`would publish ${NAME}@${next} from ${head.slice(0, 8)} with ${IN_CI ? "npm (trusted publishing)" : "pnpm"}`);
  process.exit(0);
}

if (next !== pkg.version) {
  pkg.version = next;
  writeFileSync(PKG_JSON, JSON.stringify(pkg, null, 2) + "\n");
}

say(`testing ${next}`);
execFileSync("npm", ["test"], { cwd: PKG_DIR, stdio: "inherit" });

// Commit the bump first: pnpm records gitHead only from a committed tree.
if (!IN_CI && next !== JSON.parse(git("show", "HEAD:packages/foundations/package.json")).version) {
  git(
    "commit", "-q",
    "-m", `foundations ${next}: publish the packets changed since ${pub?.version ?? "the first release"} #547`,
    "-m", "Ref: jgwill/Miadi#547",
    "--", "packages/foundations/package.json",
  );
  say(`committed the bump as ${git("rev-parse", "--short", "HEAD")}; push it with the packet`);
}

say(`publishing ${NAME}@${next} from ${git("rev-parse", "--short", "HEAD")}`);
if (IN_CI) {
  execFileSync("npm", ["publish", "--access", "public"], { cwd: PKG_DIR, stdio: "inherit" });
} else {
  execFileSync("pnpm", ["publish", "--access", "public", "--no-git-checks"], { cwd: PKG_DIR, stdio: "inherit" });
}

// Accepted is not visible: the packument can lag the PUT by several minutes
// (observed 2026-09-19 and 2026-09-23). Wait, and never republish to hurry it.
let visible = false;
for (let i = 0; i < 90 && !visible; i++) {
  try {
    visible = run("npm", ["view", `${NAME}@${next}`, "version"]) === next;
  } catch {
    // not yet
  }
  if (!visible) execFileSync("sleep", ["10"]);
}
if (visible) say(`${NAME}@${next} is on the registry`);
else say(`${NAME}@${next} was accepted and is still staging after 15 minutes; check with \`npm view ${NAME}@${next}\`, do not republish`);
