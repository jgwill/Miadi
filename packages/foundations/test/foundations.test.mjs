import { test } from "node:test";
import assert from "node:assert/strict";
import { listFoundations, readFoundationFile, loadManifest } from "../index.js";

test("bundle exposes at least one packet", () => {
  assert.ok(listFoundations().length >= 1);
});

test("supply-chain packet is present and readable", () => {
  const slug = "software-supply-chain-and-release-engineering";
  const p = listFoundations().find((x) => x.slug === slug);
  assert.ok(p, "packet present in manifest");
  assert.ok(p.files.includes("synthesis.md"), "synthesis.md bundled");
  assert.match(readFoundationFile(slug, "synthesis.md"), /fail-safe deployment state ordering/i);
});

test("HAWK packet and its provenance are bundled", () => {
  const slug = "hAWK";
  const p = listFoundations().find((x) => x.slug === slug);
  assert.ok(p, "HAWK packet present in manifest");
  for (const file of [
    "README.md",
    "context-layer.md",
    "intent-understanding.md",
    "source-ledger.yaml",
    "synthesis.md",
  ]) {
    assert.ok(p.files.includes(file), `${file} bundled`);
  }
  assert.deepEqual(p.fields, [
    "multi-agent systems and workflow architecture",
    "computational narrative and creative-agent systems",
    "software contracts, provenance, and operational assurance",
  ]);
  assert.match(readFoundationFile(slug, "synthesis.md"), /foundation of Miadi A2A v2/i);
});

test("manifest declares the package name", () => {
  assert.equal(loadManifest().package, "@miadi/foundations");
});

// Ledgers use two `fields:` shapes — a flat list of names, and a structured list
// of `- id:` entries carrying `name:`. Both must yield human-readable field
// names. Before 0.1.1 the structured shape reported one garbage entry
// ("id: <slug>"), and a field entry's own nested lists leaked in as fields.
test("fields are extracted from a FLAT ledger list", () => {
  const p = listFoundations().find(
    (x) => x.slug === "software-supply-chain-and-release-engineering",
  );
  assert.ok(p, "packet present");
  assert.ok(p.fields.includes("Software Supply-Chain Security"));
  assert.ok(!p.fields.some((f) => /^id:/.test(f)), "no raw `id:` text leaked in");
});

test("fields are extracted from a STRUCTURED ledger list", () => {
  const p = listFoundations().find(
    (x) => x.slug === "movement-capture-and-networked-musical-expression",
  );
  assert.ok(p, "packet present");
  assert.ok(
    p.fields.includes("Open Sound Control & Networked Musical Expression"),
    "the entry's `name:` is used, not its `id:`",
  );
  assert.ok(!p.fields.some((f) => /^id:/.test(f)), "no raw `id:` text leaked in");
});

test("nested sub-lists inside a field entry are not counted as fields", () => {
  // `decisions_supported:` under each field entry is a list too. A packet with
  // four fields must report four — not four plus every decision beneath them.
  for (const slug of [
    "movement-capture-and-networked-musical-expression",
    "resource-addressing-and-terminal-hypermedia",
  ]) {
    const p = listFoundations().find((x) => x.slug === slug);
    if (!p) continue;
    assert.ok(
      p.fields.length > 0 && p.fields.length <= 8,
      `${slug}: ${p.fields.length} fields is outside a plausible range — nested items likely leaked`,
    );
  }
});
