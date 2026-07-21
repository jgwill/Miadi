import assert from "node:assert/strict"
import test from "node:test"
import { mkdtempSync, readFileSync, lstatSync, existsSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { runCli } from "../dist/cli.js"
import { installSkill, SkillInstallError, skillMarkdown } from "../dist/skill.js"

function capture() {
  const chunks = []
  return { stream: { write: (c) => chunks.push(String(c)) }, text: () => chunks.join("") }
}

test("skill show prints the embedded skill with frontmatter and Kin", async () => {
  const out = capture()
  const code = await runCli(["skill", "show"], { stdout: out.stream, stderr: out.stream, env: {} })
  assert.equal(code, 0)
  assert.match(out.text(), /^---\nname: inquiry-weave\n/)
  assert.match(out.text(), /## Kin \(this skill relates to\)/)
  assert.match(out.text(), /kin:\n {4}- miaco\n {4}- passages/)
})

test("bare skill defaults to show", async () => {
  const out = capture()
  const code = await runCli(["skill"], { stdout: out.stream, stderr: out.stream, env: {} })
  assert.equal(code, 0)
  assert.equal(out.text(), skillMarkdown())
})

test("skill rejects unknown actions with a usage error", async () => {
  const out = capture()
  const err = capture()
  const code = await runCli(["skill", "dance"], { stdout: out.stream, stderr: err.stream, env: {} })
  assert.equal(code, 2)
  assert.match(err.text(), /skill knows 'show' and 'install'/)
})

test("installSkill writes SKILL.md + references and refuses silent overwrite", () => {
  const base = mkdtempSync(join(tmpdir(), "weave-skill-"))
  const result = installSkill({ cwd: base })
  assert.equal(result.targetDir, join(base, ".agents", "skills", "inquiry-weave"))
  assert.match(readFileSync(join(result.targetDir, "SKILL.md"), "utf8"), /name: inquiry-weave/)
  assert.match(
    readFileSync(join(result.targetDir, "references", "lineage-weaving.md"), "utf8"),
    /Both-shores discipline/,
  )
  assert.equal(result.claudeLinkState, "skipped")
  assert.throws(() => installSkill({ cwd: base }), SkillInstallError)
  assert.doesNotThrow(() => installSkill({ cwd: base, force: true }))
})

test("installSkill creates a relative .claude/skills symlink on request", () => {
  const base = mkdtempSync(join(tmpdir(), "weave-skill-link-"))
  const result = installSkill({ cwd: base, claudeSymlink: true })
  assert.equal(result.claudeLinkState, "created")
  const link = join(base, ".claude", "skills", "inquiry-weave")
  assert.ok(lstatSync(link).isSymbolicLink())
  assert.ok(existsSync(join(link, "SKILL.md")))
  const again = installSkill({ cwd: base, force: true, claudeSymlink: true })
  assert.equal(again.claudeLinkState, "exists")
})
