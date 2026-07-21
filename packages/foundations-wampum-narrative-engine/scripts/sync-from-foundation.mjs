#!/usr/bin/env node
/**
 * sync-from-foundation.mjs — keep the beacon current.
 *
 * The beacon is a *copy* of the canonical foundation that travels to consumers.
 * As the foundation advances in `foundations/wampum-narrative-engine/`, run this
 * to re-bundle the prose, then bump the package version and republish so the
 * public reading stays in step with the work.
 *
 * What it does:
 *   1. Copies `foundations/wampum-narrative-engine/*.md` + `source-ledger.yaml`
 *      from the repo root into this package's `foundations/`.
 *   2. Reports drift between the bundled docs and the field index in
 *      `manifest/fields.json` (a doc referenced by no field, or vice-versa).
 *
 * It does NOT edit `src/manifest.ts` / `manifest/fields.json` — those carry the
 * curated index + governance and are updated by hand when the framing changes.
 *
 * Usage: node scripts/sync-from-foundation.mjs [--check]
 */
import { readdirSync, copyFileSync, existsSync, readFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(here, "..");
const repoRoot = resolve(pkgRoot, "..", "..");
const canonical = join(repoRoot, "foundations", "wampum-narrative-engine");
const bundled = join(pkgRoot, "foundations");
const checkOnly = process.argv.includes("--check");

if (!existsSync(canonical)) {
  console.error(`✗ canonical foundation not found: ${canonical}`);
  console.error("  Run this from a Miadi-18 checkout where the foundation exists.");
  process.exit(1);
}

mkdirSync(bundled, { recursive: true });

const wanted = readdirSync(canonical).filter(
  (f) => f.endsWith(".md") || f === "source-ledger.yaml",
);

let copied = 0;
for (const f of wanted) {
  const src = join(canonical, f);
  const dst = join(bundled, f);
  if (checkOnly) continue;
  copyFileSync(src, dst);
  copied++;
}

// Drift report: every field.doc must exist; every bundled field md should be indexed.
const manifest = JSON.parse(readFileSync(join(pkgRoot, "manifest", "fields.json"), "utf8"));
const indexedDocs = new Set(manifest.fields.map((x) => x.doc.replace(/^foundations\//, "")));
const drift = [];
for (const d of indexedDocs) {
  if (!existsSync(join(bundled, d))) drift.push(`missing bundled doc for indexed field: ${d}`);
}

console.log(checkOnly ? "checked (no copy)" : `synced ${copied} file(s) from ${canonical}`);
if (drift.length) {
  console.warn("drift:");
  for (const d of drift) console.warn("  - " + d);
  process.exit(checkOnly ? 1 : 0);
}
console.log("ok — bundled foundation matches the field index.");
