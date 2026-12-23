#!/usr/bin/env node
// miadi-package-builds.mjs — build the workspace packages whose dist is older than what it is built from.
//
// The site reads its workspace packages from packages/*/dist, which git ignores. miadi-refresh.sh calls
// this before `next build`, so a merge that changes a package no longer fails the site's build until
// someone builds that package by hand (jgwill/Miadi#1363).
//
//   node miadi-package-builds.mjs --project <checkout>
//        Builds each stale package of the checkout, a package after the ones it depends on, and names
//        each with the reason. Exits 1 when one fails.
//   node miadi-package-builds.mjs --project <checkout> --deliver <other checkout>
//        Copies to the other checkout each dist that is newer here than there.
//
// A package is stale when a file it is built from (src/, scripts/, tsconfig*.json) is newer than every
// file of its dist, when it has no dist, or when a workspace package it depends on is rebuilt or has a
// newer dist: @miadi/annotate-ui ships a stylesheet it copies from @miadi/annotate-core. Its package.json
// is not counted, because `pnpm update` writes it on every refresh. A package with no src/ in this
// checkout, no build script, or no dist among its entry points is left alone.
//
// tsc writes a dist even when it fails, and that dist would look fresh next time. So the earlier dist is
// kept aside during a build and put back when the build fails, or on the next run when a build was cut
// short. It is kept under node_modules/.cache, which git ignores and which is on the same disk.

import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join, relative, resolve } from "node:path";

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, "")] = process.argv[i + 1];
const project = resolve(args.project ?? process.cwd());

// The newest file at or under a path, { at: 0 } when there is none. With `folders`, a folder's own time
// counts too: it is the only sign a removed file leaves.
function newest(path, { folders = false } = {}) {
  if (!existsSync(path)) return { at: 0, path };
  const stat = statSync(path);
  if (!stat.isDirectory()) return { at: stat.mtimeMs, path };
  let found = { at: folders ? stat.mtimeMs : 0, path };
  for (const name of readdirSync(path)) {
    if (name === "node_modules") continue;
    const inner = newest(join(path, name), { folders });
    if (inner.at > found.at) found = inner;
  }
  return found;
}

function packagesOf(root) {
  const found = new Map();
  for (const folder of readdirSync(join(root, "packages")).sort()) {
    const dir = join(root, "packages", folder);
    if (!existsSync(join(dir, "package.json"))) continue;
    const manifest = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    const entries = JSON.stringify([manifest.main, manifest.module, manifest.types, manifest.exports, manifest.bin]);
    if (!manifest.scripts?.build || !existsSync(join(dir, "src")) || !entries.includes("dist/")) continue;
    // `workspace:` is the sibling in this checkout; a plain range is read from the registry
    const siblings = Object.entries({ ...manifest.dependencies, ...manifest.devDependencies, ...manifest.peerDependencies })
      .filter(([, range]) => String(range).startsWith("workspace:")).map(([name]) => name);
    found.set(manifest.name, { name: manifest.name, folder, dir, dist: join(dir, "dist"), siblings });
  }
  return found;
}

// Each package after the ones it depends on.
function inOrder(packages) {
  const order = [];
  const seen = new Set();
  const visit = (pkg) => {
    if (seen.has(pkg.name)) return;
    seen.add(pkg.name);
    for (const name of pkg.siblings) if (packages.has(name)) visit(packages.get(name));
    order.push(pkg);
  };
  for (const pkg of packages.values()) visit(pkg);
  return order;
}

function whyStale(pkg, packages, stale) {
  const built = newest(pkg.dist).at;
  if (!built) return "no dist";
  const sources = ["src", "scripts", ...readdirSync(pkg.dir).filter((name) => /^tsconfig.*\.json$/.test(name))];
  for (const folders of [false, true]) {
    for (const source of sources) {
      const last = newest(join(pkg.dir, source), { folders });
      if (last.at > built) return `${relative(pkg.dir, last.path)} ${folders ? "lost a file since its dist was built" : "is newer than its dist"}`;
    }
  }
  const sibling = pkg.siblings.find((name) => packages.has(name) && (stale.has(name) || newest(packages.get(name).dist).at > built));
  return sibling ? `built from ${sibling}` : null;
}

const aside = (pkg) => join(project, "node_modules", ".cache", "miadi-package-builds", pkg.folder);

// An empty folder kept aside stands for a package that had no dist.
function putBack(pkg) {
  rmSync(pkg.dist, { recursive: true, force: true });
  if (readdirSync(aside(pkg)).length) renameSync(aside(pkg), pkg.dist);
  else rmSync(aside(pkg), { recursive: true });
}

async function build(pkg) {
  // The build starts from no dist, so nothing stays of a source file that is gone. What is kept aside is
  // also what says, on the next run, that this build was cut short.
  mkdirSync(join(aside(pkg), ".."), { recursive: true });
  if (existsSync(pkg.dist)) renameSync(pkg.dist, aside(pkg));
  else mkdirSync(aside(pkg));
  const said = [];
  const started = Date.now();
  const code = await new Promise((done) => {
    // pnpm 11 and later install before a `run` when they judge node_modules out of date. The refresh has
    // just installed, and four builds at once must not each start an install of the same folder.
    const env = { ...process.env, pnpm_config_verify_deps_before_run: "false" };
    const child = spawn("pnpm", ["run", "build"], { cwd: pkg.dir, env, stdio: ["ignore", "pipe", "pipe"] });
    child.stdout.on("data", (chunk) => said.push(chunk));
    child.stderr.on("data", (chunk) => said.push(chunk));
    child.on("error", (error) => { said.push(Buffer.from(error.message)); done(1); });
    child.on("close", (status) => done(status ?? 1));
  });
  const made = existsSync(pkg.dist) && newest(pkg.dist).at > 0;
  if (code !== 0 || !made) {
    putBack(pkg);
    const tail = Buffer.concat(said).toString("utf8").trimEnd().split("\n").slice(-40);
    return { pkg, why: code !== 0 ? `exit ${code}` : "the build passed and left no dist", tail };
  }
  rmSync(aside(pkg), { recursive: true, force: true });
  console.log(`  ✓ ${pkg.name} (${Math.round((Date.now() - started) / 100) / 10} s)`);
  return null;
}

async function buildStale() {
  const packages = packagesOf(project);
  const order = inOrder(packages);
  for (const pkg of order) {
    if (!existsSync(aside(pkg))) continue;
    console.log(`  ${pkg.name}: an earlier build was cut short, its dist is as it was before`);
    putBack(pkg);
  }
  const stale = new Map();
  for (const pkg of order) {
    const why = whyStale(pkg, packages, stale);
    if (why) stale.set(pkg.name, why);
  }
  if (!stale.size) {
    console.log(`✓ The dist of the ${order.length} packages is up to date`);
    return 0;
  }
  console.log(`→ Building ${stale.size} of ${order.length} packages before the site:`);
  for (const [name, why] of stale) console.log(`  ${name}: ${why}`);

  // A package starts once every stale package before it that it depends on has ended. Nothing new starts
  // after a failure.
  const waiting = order.filter((pkg) => stale.has(pkg.name));
  const position = new Map(waiting.map((pkg, i) => [pkg.name, i]));
  const ended = new Set();
  const running = new Set();
  const failures = [];
  const width = Math.max(1, Math.min(4, availableParallelism() - 1));
  while (running.size || (waiting.length && !failures.length)) {
    while (!failures.length && running.size < width) {
      const next = waiting.findIndex((pkg) => pkg.siblings.every((name) => !position.has(name) || position.get(name) >= position.get(pkg.name) || ended.has(name)));
      if (next < 0) break;
      const [pkg] = waiting.splice(next, 1);
      const job = build(pkg).then((failure) => {
        running.delete(job);
        ended.add(pkg.name);
        if (failure) failures.push(failure);
      });
      running.add(job);
    }
    await Promise.race(running);
  }
  for (const { pkg, why, tail } of failures) {
    console.error(`✗ ${pkg.name} did not build (${why}). Its earlier dist is unchanged.`);
    for (const line of tail) console.error(`    ${line}`);
  }
  return failures.length ? 1 : 0;
}

// Each dist is copied beside the one it replaces and swapped in by a rename: services and the site's own
// commands run from the other checkout's dist (miadi-connector, miadi-receptions, mct).
function deliver(target) {
  const there = packagesOf(target);
  const delivered = [];
  for (const pkg of packagesOf(project).values()) {
    const other = there.get(pkg.name);
    if (!other || newest(pkg.dist).at <= newest(other.dist).at) continue;
    const box = join(target, "node_modules", ".cache", "miadi-package-builds");
    const incoming = join(box, `${other.folder}.incoming`);
    const old = join(box, `${other.folder}.old`);
    rmSync(incoming, { recursive: true, force: true });
    rmSync(old, { recursive: true, force: true });
    mkdirSync(box, { recursive: true });
    cpSync(pkg.dist, incoming, { recursive: true, preserveTimestamps: true });
    if (existsSync(other.dist)) renameSync(other.dist, old);
    renameSync(incoming, other.dist);
    rmSync(old, { recursive: true, force: true });
    delivered.push(pkg.name);
  }
  console.log(delivered.length ? `✓ Built packages delivered to ${target}: ${delivered.join(", ")}` : `✓ ${target} already has these packages`);
}

if (args.deliver) deliver(resolve(args.deliver));
else process.exitCode = await buildStale();
