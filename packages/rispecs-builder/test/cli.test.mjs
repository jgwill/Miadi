import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import test from "node:test";

const execFileAsync = promisify(execFile);
const cli = new URL("../dist/bin.js", import.meta.url);

async function fixture() {
  const cwd = await mkdtemp(join(tmpdir(), "miadi-rispecs-cli-"));
  await mkdir(join(cwd, "rispecs", "component"), { recursive: true });
  await writeFile(join(cwd, "rispecs", "component", "SPEC.md"), "# Component\n", "utf8");
  return cwd;
}

test("inspect --json is read-only and reports the CWD defaults", async () => {
  const cwd = await fixture();
  try {
    const { stdout } = await execFileAsync(process.execPath, [cli.pathname, "inspect", "--cwd", cwd, "--json"]);
    const result = JSON.parse(stdout);
    assert.equal(result.sourceRoot, join(cwd, "rispecs"));
    assert.equal(result.outputRoot, join(cwd, ".miadi", "rispecs"));
    assert.equal(result.sourceCount, 1);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});

test("the default command builds both projections", async () => {
  const cwd = await fixture();
  try {
    const { stdout } = await execFileAsync(process.execPath, [cli.pathname, "--cwd", cwd]);
    assert.match(stdout, /Compiled 1 Markdown sources in all mode/);
    assert.match(await readFile(join(cwd, ".miadi", "rispecs", "full", "all.md"), "utf8"), /# Component/);
    assert.match(
      await readFile(join(cwd, ".miadi", "rispecs", "per-subfolder", "component.md"), "utf8"),
      /# Component/,
    );
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});

test("unknown modes fail with an actionable message", async () => {
  const cwd = await fixture();
  try {
    await assert.rejects(
      execFileAsync(process.execPath, [cli.pathname, "--cwd", cwd, "--mode", "partial"]),
      (error) => error.code === 1 && /Unknown mode: partial/.test(error.stderr),
    );
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
