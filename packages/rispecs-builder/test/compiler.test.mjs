import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { buildRispecs, inspectRispecs } from "../dist/index.js";

test("runtime and package versions stay aligned", async () => {
  const packageJson = JSON.parse(
    await readFile(new URL("../package.json", import.meta.url), "utf8"),
  );
  const runtime = await import("../dist/index.js");
  assert.equal(runtime.PACKAGE_VERSION, packageJson.version);
  assert.equal(runtime.PACKAGE_NAME, packageJson.name);
});

async function fixture() {
  const cwd = await mkdtemp(join(tmpdir(), "miadi-rispecs-builder-"));
  const source = join(cwd, "rispecs");
  await mkdir(join(source, "b"), { recursive: true });
  await mkdir(join(source, "a", "nested"), { recursive: true });
  await writeFile(join(source, "root.md"), "# Root contract\n", "utf8");
  await writeFile(join(source, "b", "two.md"), "# Two\n", "utf8");
  await writeFile(join(source, "a", "nested", "one.md"), "# One\n", "utf8");
  await writeFile(join(source, "a", "ignored.txt"), "not markdown\n", "utf8");
  return cwd;
}

test("inspect discovers deterministic Markdown groups without writing", async () => {
  const cwd = await fixture();
  try {
    const result = await inspectRispecs({ cwd });
    assert.deepEqual(result.sourceFiles, ["a/nested/one.md", "b/two.md", "root.md"]);
    assert.equal(result.rootFileCount, 1);
    assert.deepEqual(
      result.groups.map(({ name, fileCount, outputName }) => ({ name, fileCount, outputName })),
      [
        { name: "a", fileCount: 1, outputName: "a.md" },
        { name: "b", fileCount: 1, outputName: "b.md" },
      ],
    );
    await assert.rejects(stat(join(cwd, ".miadi")), { code: "ENOENT" });
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});

test("all mode writes full and per-subfolder projections with provenance", async () => {
  const cwd = await fixture();
  try {
    const result = await buildRispecs({ cwd, mode: "all" });
    assert.equal(result.outputs.length, 4);

    const fullPath = join(cwd, ".miadi", "rispecs", "full", "all.md");
    const full = await readFile(fullPath, "utf8");
    assert.ok(full.includes("## Source: `a/nested/one.md`"));
    assert.ok(full.includes("## Source: `b/two.md`"));
    assert.ok(full.includes("## Source: `root.md`"));
    assert.ok(full.indexOf("a/nested/one.md") < full.indexOf("b/two.md"));

    const perRoot = await readFile(
      join(cwd, ".miadi", "rispecs", "per-subfolder", "_root.md"),
      "utf8",
    );
    const perA = await readFile(
      join(cwd, ".miadi", "rispecs", "per-subfolder", "a.md"),
      "utf8",
    );
    assert.ok(perRoot.includes("## Source: `root.md`"));
    assert.ok(!perRoot.includes("a/nested/one.md"));
    assert.ok(perA.includes("## Source: `a/nested/one.md`"));
    assert.ok(!perA.includes("b/two.md"));

    const before = await readFile(fullPath, "utf8");
    await buildRispecs({ cwd, mode: "all" });
    const after = await readFile(fullPath, "utf8");
    assert.equal(after, before);

    const manifest = JSON.parse(
      await readFile(join(cwd, ".miadi", "rispecs", "manifest.json"), "utf8"),
    );
    const packageJson = JSON.parse(
      await readFile(new URL("../package.json", import.meta.url), "utf8"),
    );
    assert.equal(manifest.builder, `${packageJson.name}@${packageJson.version}`);
    assert.equal(manifest.sourceCount, 3);
    assert.equal(manifest.outputs[0].path, "full/all.md");
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});

test("full and per-subfolder modes write only their selected projection", async () => {
  const fullCwd = await fixture();
  const groupedCwd = await fixture();
  try {
    const full = await buildRispecs({ cwd: fullCwd, mode: "full" });
    assert.deepEqual(full.outputs.map((output) => output.projection), ["full"]);

    const grouped = await buildRispecs({ cwd: groupedCwd, mode: "per-subfolder" });
    assert.ok(grouped.outputs.every((output) => output.projection === "per-subfolder"));
    assert.equal(grouped.outputs.length, 3);
  } finally {
    await rm(fullCwd, { recursive: true, force: true });
    await rm(groupedCwd, { recursive: true, force: true });
  }
});

test("source and output trees cannot overlap", async () => {
  const cwd = await fixture();
  try {
    await assert.rejects(
      buildRispecs({ cwd, source: "rispecs", output: "rispecs/generated" }),
      /cannot overlap/,
    );
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
