#!/usr/bin/env node
// render.mjs — RISE Operating Surface cockpit spike (jgwill/Miadi#428)
//
// Single job: keep the cockpit honest about its truth source.
//   1. read the canonical WorkspaceCockpit schema + fixture (Miadi-owned);
//   2. validate the fixture against the schema (zero-dependency subset validator);
//   3. re-embed the validated fixture into index.html between the COCKPIT_DATA markers.
//
// The browser cockpit stays a static, file://-openable projection; this script
// guarantees the embedded copy never drifts from the canonical fixture.
//
// Usage:
//   node render.mjs           validate + re-sync index.html, exit non-zero on failure
//   node render.mjs --check   validate only, do not write (CI / pre-commit friendly)

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve, relative } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "../../..");
const SCHEMA = resolve(repoRoot, "rispecs/miadi-code/miadi-agent/contracts/schemas/workspace-cockpit.v1.schema.json");
const FIXTURE = resolve(repoRoot, "rispecs/miadi-code/miadi-agent/contracts/fixtures/workspace-cockpit.v1.example.json");
const INDEX = resolve(here, "index.html");
const START = "<!-- COCKPIT_DATA:START -->";
const END = "<!-- COCKPIT_DATA:END -->";

const checkOnly = process.argv.includes("--check");

function readJson(path) {
  try { return JSON.parse(readFileSync(path, "utf8")); }
  catch (e) { fail(`cannot read/parse ${relative(repoRoot, path)}: ${e.message}`); }
}
function fail(msg) { console.error(`✗ ${msg}`); process.exit(1); }

// --- minimal JSON Schema validator: the subset workspace-cockpit.v1 actually uses ---
function typeOf(v) {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  return typeof v; // object | string | number | boolean
}
function typeOk(v, t) {
  const types = Array.isArray(t) ? t : [t];
  const a = typeOf(v);
  return types.some((tt) => (tt === "integer" ? a === "number" && Number.isInteger(v) : a === tt));
}
function validate(v, schema, path, errs) {
  if ("const" in schema && v !== schema.const)
    errs.push(`${path}: expected const ${JSON.stringify(schema.const)}, got ${JSON.stringify(v)}`);
  if (schema.type && !typeOk(v, schema.type))
    errs.push(`${path}: expected type ${JSON.stringify(schema.type)}, got ${typeOf(v)}`);
  if (schema.enum && !schema.enum.includes(v))
    errs.push(`${path}: ${JSON.stringify(v)} not in enum ${JSON.stringify(schema.enum)}`);
  if (typeof v === "string") {
    if (schema.minLength != null && v.length < schema.minLength)
      errs.push(`${path}: shorter than minLength ${schema.minLength}`);
    if (schema.pattern && !new RegExp(schema.pattern).test(v))
      errs.push(`${path}: "${v}" does not match pattern ${schema.pattern}`);
  }
  if (Array.isArray(v)) {
    if (schema.minItems != null && v.length < schema.minItems)
      errs.push(`${path}: fewer than minItems ${schema.minItems}`);
    if (schema.items) v.forEach((item, i) => validate(item, schema.items, `${path}[${i}]`, errs));
  }
  if (typeOf(v) === "object" && (schema.type === "object" || schema.properties || schema.required)) {
    const props = schema.properties || {};
    (schema.required || []).forEach((r) => {
      if (!(r in v)) errs.push(`${path}: missing required property '${r}'`);
    });
    if (schema.additionalProperties === false)
      Object.keys(v).forEach((k) => {
        if (!(k in props)) errs.push(`${path}: additional property '${k}' not allowed`);
      });
    Object.keys(props).forEach((k) => {
      if (k in v) validate(v[k], props[k], `${path}.${k}`, errs);
    });
  }
}

const schema = readJson(SCHEMA);
const fixture = readJson(FIXTURE);

const errors = [];
validate(fixture, schema, "$", errors);
if (errors.length) {
  console.error(`✗ fixture fails ${schema.title || "schema"}:`);
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}
console.log(`✓ fixture valid against ${schema.title}`);

// --- re-embed the validated fixture into index.html ---
const html = readFileSync(INDEX, "utf8");
const s = html.indexOf(START);
const e = html.indexOf(END);
if (s === -1 || e === -1 || e < s) fail(`COCKPIT_DATA markers not found in ${relative(repoRoot, INDEX)}`);

const block = `${START}\n${JSON.stringify(fixture, null, 2)}\n`;
const next = html.slice(0, s) + block + html.slice(e);

if (next === html) {
  console.log("✓ index.html embedded fixture already in sync");
} else if (checkOnly) {
  fail("index.html embedded fixture is stale — run `node render.mjs` to re-sync");
} else {
  writeFileSync(INDEX, next);
  console.log(`✓ re-synced embedded fixture into ${relative(repoRoot, INDEX)}`);
}
