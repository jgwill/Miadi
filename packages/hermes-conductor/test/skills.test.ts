import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { installSkills } from "../src/skills";

function makeBundle(root: string): string {
  const source = join(root, "bundled");
  mkdirSync(join(source, "hermes-conductor"), { recursive: true });
  writeFileSync(join(source, "hermes-conductor", "SKILL.md"), "bundled seed\n");
  // A directory without SKILL.md is not a skill and must be ignored.
  mkdirSync(join(source, "not-a-skill"), { recursive: true });
  writeFileSync(join(source, "not-a-skill", "README.md"), "noise\n");
  return source;
}

test("installSkills copies only directories that contain a SKILL.md", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-conductor-skills-"));
  try {
    const sourceDir = makeBundle(root);
    const targetDir = join(root, "target");

    const results = installSkills({ sourceDir, targetDir });
    assert.equal(results.length, 1);
    assert.equal(results[0]?.name, "hermes-conductor");
    assert.equal(results[0]?.status, "installed");
    assert.equal(readFileSync(join(targetDir, "hermes-conductor", "SKILL.md"), "utf8"), "bundled seed\n");
    assert.equal(existsSync(join(targetDir, "not-a-skill")), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("installSkills never clobbers a skill an agent has already evolved", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-conductor-skills-"));
  try {
    const sourceDir = makeBundle(root);
    const targetDir = join(root, "target");

    // The consuming agent evolved the seed against the real API — that copy is
    // the accurate one and must survive a re-install.
    mkdirSync(join(targetDir, "hermes-conductor"), { recursive: true });
    writeFileSync(join(targetDir, "hermes-conductor", "SKILL.md"), "self-evolved v0.2.0\n");

    const results = installSkills({ sourceDir, targetDir });
    assert.equal(results[0]?.status, "skipped");
    assert.equal(
      readFileSync(join(targetDir, "hermes-conductor", "SKILL.md"), "utf8"),
      "self-evolved v0.2.0\n",
      "the evolved skill must not be overwritten"
    );

    const forced = installSkills({ sourceDir, targetDir, force: true });
    assert.equal(forced[0]?.status, "installed");
    assert.equal(readFileSync(join(targetDir, "hermes-conductor", "SKILL.md"), "utf8"), "bundled seed\n");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("installSkills dryRun reports without writing", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-conductor-skills-"));
  try {
    const sourceDir = makeBundle(root);
    const targetDir = join(root, "target");

    const results = installSkills({ sourceDir, targetDir, dryRun: true });
    assert.equal(results[0]?.status, "installed");
    assert.equal(existsSync(targetDir), false, "dryRun must not create the target");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("installSkills fails loudly when the bundled directory is absent", () => {
  assert.throws(
    () => installSkills({ sourceDir: join(tmpdir(), "hermes-conductor-absent-bundle") }),
    /No bundled skills directory found/
  );
});
