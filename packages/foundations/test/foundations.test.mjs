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

test("manifest declares the package name", () => {
  assert.equal(loadManifest().package, "@miadi/foundations");
});
