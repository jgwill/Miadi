#!/usr/bin/env node
// Publish guard — refuse to hand npm a manifest that still says `workspace:`.
//
// `pnpm publish` rewrites `workspace:*` into the sibling package's real
// version at pack time. `npm publish` does not: it ships the literal string,
// and every consumer then dies at install time with
//   npm error code EUNSUPPORTEDPROTOCOL
//   npm error Unsupported URL Type "workspace:": workspace:*
//
// Earned 2026-08-14 — @miadi/voice-mcp@0.3.3 shipped `workspace:*` for
// @miadi/voice and @miadi/voice-client, which broke
// `npm i -g passages @miadi/voice-mcp @miadi/inquiry-weave @miadi/plan-insight`
// for everyone. Ref: jgwill/Miadi#467 (package dependency truth).
//
// Wire it as the first clause of `prepublishOnly` in any package that keeps
// `workspace:` ranges:
//   "prepublishOnly": "node ../../scripts/ops/guard-workspace-publish.mjs && npm run build"

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const manifestPath = resolve(process.cwd(), 'package.json');
let pkg;
try {
  pkg = JSON.parse(readFileSync(manifestPath, 'utf8'));
} catch (err) {
  console.error(`guard-workspace-publish: cannot read ${manifestPath}: ${err.message}`);
  process.exit(1);
}

const offenders = [];
for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
  for (const [name, range] of Object.entries(pkg[field] ?? {})) {
    if (typeof range === 'string' && range.startsWith('workspace:')) {
      offenders.push(`  ${field}.${name} = "${range}"`);
    }
  }
}

if (offenders.length === 0) process.exit(0);

const agent = process.env.npm_config_user_agent ?? '';
if (agent.startsWith('pnpm')) process.exit(0); // pnpm rewrites these at pack time

console.error(
  [
    '',
    `✗ ${pkg.name}@${pkg.version} still carries workspace: ranges:`,
    ...offenders,
    '',
    `  Publishing tool: ${agent || '(unknown)'} — it does NOT rewrite the workspace: protocol.`,
    '  The tarball would install as EUNSUPPORTEDPROTOCOL for every consumer.',
    '',
    '  Publish with pnpm instead, from the package directory:',
    '    pnpm publish --access public --no-git-checks',
    '',
    '  Then confirm the registry copy is clean:',
    '    node scripts/ops/verify-published-deps.mjs',
    '',
  ].join('\n'),
);
process.exit(1);
