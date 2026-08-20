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
