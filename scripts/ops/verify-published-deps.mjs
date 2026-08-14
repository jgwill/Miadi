#!/usr/bin/env node
// Registry audit — does anything we published still say `workspace:`?
//
// The guard (guard-workspace-publish.mjs) stops the bad tarball from being
// made. This one answers the question after the fact: is anything already on
// npm broken for `npm i`? Run it after any publish round, or when a global
// install fails with EUNSUPPORTEDPROTOCOL.
//
//   node scripts/ops/verify-published-deps.mjs            # all publishable packages
//   node scripts/ops/verify-published-deps.mjs passages @miadi/voice-mcp
//
// Exit 1 if any published manifest carries a workspace: range, or names a
// dependency version that does not exist on the registry.

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const packagesDir = join(repoRoot, 'packages');

function localManifests() {
  const found = [];
  for (const entry of readdirSync(packagesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    for (const candidate of [
      join(packagesDir, entry.name, 'package.json'),
      join(packagesDir, entry.name, 'js', 'package.json'), // passages ships its JS half here
    ]) {
      if (!existsSync(candidate)) continue;
      try {
        const pkg = JSON.parse(readFileSync(candidate, 'utf8'));
        if (pkg.name && !pkg.private) found.push(pkg.name);
      } catch {
        /* unreadable manifest is not this script's business */
      }
    }
  }
  return [...new Set(found)];
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { accept: 'application/json' } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  return res.json();
}

// Range satisfaction, limited to the shapes first-party manifests actually use:
// "1.2.3", "^1.2.3", and unions of those ("^0.5.1 || ^0.6.0"). Anything else
// returns null — unknown means silent, never a false accusation.
function satisfies(version, range) {
  const parse = (v) => {
    const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v.trim());
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  };
  const target = parse(version);
  if (!target) return null;
  const gte = (a, b) => {
    for (let i = 0; i < 3; i += 1) {
      if (a[i] !== b[i]) return a[i] > b[i];
    }
    return true;
  };
  let known = false;
  for (const clause of range.split('||').map((c) => c.trim())) {
    const caret = clause.startsWith('^');
    const base = parse(caret ? clause.slice(1) : clause);
    if (!base) continue;
    known = true;
    if (!caret) {
      if (base.every((n, i) => n === target[i])) return true;
      continue;
    }
    // npm caret: the leftmost non-zero field is held fixed. ^0.0.3 means 0.0.3.
    const fixed = base[0] !== 0 ? 0 : base[1] !== 0 ? 1 : 2;
    const samePrefix = base.slice(0, fixed + 1).every((n, i) => n === target[i]);
    if (samePrefix && gte(target, base)) return true;
  }
  return known ? false : null;
}

const strict = process.argv.includes('--strict');
const argNames = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const firstParty = new Set(localManifests());
const names = argNames.length ? argNames : [...firstParty];
const problems = [];
const drift = [];
const latestOf = new Map();
let checked = 0;

async function latest(name) {
  if (!latestOf.has(name)) {
    const meta = await fetchJson(`https://registry.npmjs.org/${name.replace('/', '%2f')}/latest`);
    latestOf.set(name, meta?.version ?? null);
  }
  return latestOf.get(name);
}

for (const name of [...names].sort()) {
  const meta = await fetchJson(`https://registry.npmjs.org/${name.replace('/', '%2f')}/latest`);
  if (!meta) continue; // never published — nothing to audit
  latestOf.set(name, meta.version);
  checked += 1;
  const deps = { ...(meta.dependencies ?? {}), ...(meta.optionalDependencies ?? {}) };
  for (const [dep, range] of Object.entries(deps)) {
    if (typeof range !== 'string') continue;
    if (range.startsWith('workspace:')) {
      problems.push(`${name}@${meta.version} → ${dep}="${range}" (unrewritten workspace protocol)`);
      continue;
    }
    if (/^\d+\.\d+\.\d+$/.test(range)) {
      const exact = await fetchJson(`https://registry.npmjs.org/${dep.replace('/', '%2f')}/${range}`);
      if (!exact) {
        problems.push(`${name}@${meta.version} → ${dep}="${range}" (version not on registry)`);
        continue;
      }
    }
    // Drift: a first-party dependency whose newest published version this
    // range can never reach. Consumers silently get years-old halves.
    if (!firstParty.has(dep)) continue;
    const newest = await latest(dep);
    if (!newest) continue;
    if (satisfies(newest, range) === false) {
      drift.push(`${name}@${meta.version} → ${dep}="${range}" cannot reach ${dep}@${newest}`);
    }
  }
}

if (drift.length > 0) {
  console.log(`⚠ ${drift.length} first-party range(s) behind what is published:`);
  for (const d of drift) console.log(`  ${d}`);
  console.log('  Widen the range, bump the package, republish. Leaf packages first.\n');
}

if (problems.length === 0) {
  console.log(`✓ ${checked} published package(s) clean — no workspace: ranges, no missing pins.`);
  process.exit(drift.length > 0 && strict ? 1 : 0);
}

console.error(`✗ ${problems.length} published manifest problem(s):`);
for (const p of problems) console.error(`  ${p}`);
console.error('\nRepublish the offender with `pnpm publish --access public --no-git-checks`.');
process.exit(1);
