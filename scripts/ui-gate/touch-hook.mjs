#!/usr/bin/env node
// PostToolUse hook (.claude/settings.json, matcher Edit|Write|MultiEdit), jgwill/Miadi#868.
// Records each UI file a session edits, so the Stop hook and the gate know what to judge, and
// the first time tells the session the signature applies and the gate will run before it ends.

import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { isUiPath } from "./lib.mjs"
import { execFileSync } from "node:child_process"
import { dirname } from "node:path"
import { readSession, repoOf, writeSession } from "./ui-gate.mjs"

let input = {}
try { input = JSON.parse(readFileSync(0, "utf8") || "{}") } catch { process.exit(0) }
const path = input.tool_input?.file_path ?? input.tool_input?.notebook_path
if (!input.session_id || !path) process.exit(0)
const abs = resolve(input.cwd ?? process.cwd(), path)
if (!isUiPath(abs)) process.exit(0)

const state = readSession(input.session_id)
const first = state.files.length === 0
if (!state.files.includes(abs)) state.files.push(abs)
// The commit this repository was at before the session's first UI edit in it: what the gate judges
// against, so a change merged and pushed before the session stops is still judged.
const top = repoOf(abs)
state.bases ??= {}
if (top && !state.bases[top]) {
  try { state.bases[top] = execFileSync("git", ["-C", dirname(abs), "rev-parse", "HEAD"], { encoding: "utf8" }).trim() } catch { /* not a commit yet */ }
}
writeSession(input.session_id, state)

if (first) {
  console.log(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: "PostToolUse",
      additionalContext:
        "This session changed a Miadi interface file. The Miadi UI signature applies: skills/miadi-ui-signature/SKILL.md " +
        "(every action an icon button with a label, every state a glyph or a dot, a consequential act unfolds its plan first, " +
        "the signature's colours and type, contrast and 400px measured). Before the turn can end, the Stop hook requires " +
        `node scripts/ui-gate/ui-gate.mjs --session ${input.session_id} --shots <dir> to pass on the files' current content, ` +
        "with at least two browser shots (1280 and 400 wide) taken after the last edit.",
    },
  }))
}
