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
// (`gitHead`). When `git diff <gitHead> HEAD -- foundations packages/foundations`
// is empty, the published package already carries HEAD's packets and nothing is
// published. package.json is left out of that diff, because the version bump this
// script commits would otherwise count as a change and publish forever.
//
// Version. The local version when it is ahead of the registry (a deliberate minor
// bump), otherwise the published version's next patch.
//
// Client. pnpm locally, as packages/CLAUDE.md requires. npm in GitHub Actions,
// because npm alone speaks trusted publishing; prepublishOnly runs the workspace
// guard first, and this package has no dependencies to rewrite.
//
// Locally the bump is committed with a pathspec as soon as npm accepts the publish
// (Ref: jgwill/Miadi#547). Pushing stays with whoever ran it. In CI nothing is
// committed: the registry is the record.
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
    return JSON.parse(run("npm", ["view", NAME, "version", "gitHead", "--json"]));
  } catch (err) {
    if (/E404|404 Not Found/.test(String(err.stderr ?? err))) return null;
    throw err;
  }
}

const pub = published();
const head = git("rev-parse", "HEAD");

if (pub?.gitHead && !FORCE) {
  let known = true;
  try {
    git("cat-file", "-e", `${pub.gitHead}^{commit}`);
  } catch {
    known = false;
  }
  if (known) {
    const changed = git(
      "diff", "--name-only", pub.gitHead, "HEAD", "--", ...WATCHED,
      ":(exclude)packages/foundations/package.json",
    );
    if (!changed) {
      say(`nothing to publish, ${NAME}@${pub.version} (${pub.gitHead.slice(0, 8)}) already carries HEAD's packets`);
      process.exit(0);
    }
    say(`changed since ${pub.version}:\n  ${changed.split("\n").join("\n  ")}`);
  } else {
    say(`published gitHead ${pub.gitHead.slice(0, 8)} is not in this clone, publishing`);
  }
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

say(`publishing ${NAME}@${next} from ${head.slice(0, 8)}`);
if (IN_CI) {
  execFileSync("npm", ["publish", "--access", "public"], { cwd: PKG_DIR, stdio: "inherit" });
} else {
  execFileSync("pnpm", ["publish", "--access", "public", "--no-git-checks"], { cwd: PKG_DIR, stdio: "inherit" });
}

// The registry accepted the version, so the number is spent: record it now. A later
// run that finds package.json dirty would refuse, and a republish of the same number
// is refused with "409 previously staged" anyway.
if (!IN_CI && next !== JSON.parse(git("show", "HEAD:packages/foundations/package.json")).version) {
  git(
    "commit", "-q",
    "-m", `foundations ${next}: publish the packets changed since ${pub?.version ?? "the first release"} #547`,
    "-m", "Ref: jgwill/Miadi#547",
    "--", "packages/foundations/package.json",
  );
  say(`committed the bump as ${git("rev-parse", "--short", "HEAD")}; push it with the packet`);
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
