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

const names = process.argv.slice(2).length ? process.argv.slice(2) : localManifests();
const problems = [];
let checked = 0;

for (const name of names.sort()) {
  const meta = await fetchJson(`https://registry.npmjs.org/${name.replace('/', '%2f')}/latest`);
  if (!meta) continue; // never published — nothing to audit
  checked += 1;
  const deps = { ...(meta.dependencies ?? {}), ...(meta.optionalDependencies ?? {}) };
  for (const [dep, range] of Object.entries(deps)) {
    if (typeof range === 'string' && range.startsWith('workspace:')) {
      problems.push(`${name}@${meta.version} → ${dep}="${range}" (unrewritten workspace protocol)`);
      continue;
    }
    if (/^\d+\.\d+\.\d+/.test(range)) {
      const exact = await fetchJson(`https://registry.npmjs.org/${dep.replace('/', '%2f')}/${range}`);
      if (!exact) problems.push(`${name}@${meta.version} → ${dep}="${range}" (version not on registry)`);
    }
  }
}

if (problems.length === 0) {
  console.log(`✓ ${checked} published package(s) clean — no workspace: ranges, no missing pins.`);
  process.exit(0);
}

console.error(`✗ ${problems.length} published manifest problem(s):`);
for (const p of problems) console.error(`  ${p}`);
console.error('\nRepublish the offender with `pnpm publish --access public --no-git-checks`.');
process.exit(1);
