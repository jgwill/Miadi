#!/usr/bin/env node
// Stop hook (.claude/settings.json), jgwill/Miadi#868: a session that changed UI files ends its
// turn only when the UI gate passed on their current content. Guillaume, 2026-11-03: he wants to
// be out of this loop, so the check runs here and not in his review.
//
// Blocks at most three times in a row while the turn keeps trying to stop (`stop_hook_active`);
// after that it lets the turn end and writes "left failing" to the ledger, so a session is never
// trapped and the miss is still on record.

import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs"
import { dirname } from "node:path"
import { contentHash } from "./lib.mjs"
import { LEDGER, currentFiles, passFile, readSession, writeSession } from "./ui-gate.mjs"

const MAX_BLOCKS = 3

let input = {}
try { input = JSON.parse(readFileSync(0, "utf8") || "{}") } catch { process.exit(0) }
const id = input.session_id
if (!id) process.exit(0)
const state = readSession(id)
const files = currentFiles(state.files)
if (!files.length) process.exit(0)

const hash = contentHash(files)
if (existsSync(passFile(hash))) {
  if (state.blocks) writeSession(id, { ...state, blocks: 0 })
  process.exit(0)
}

const blocks = input.stop_hook_active ? (state.blocks ?? 0) + 1 : 1
if (blocks > MAX_BLOCKS) {
  writeSession(id, { ...state, blocks: 0 })
  mkdirSync(dirname(LEDGER), { recursive: true })
  appendFileSync(LEDGER, `${JSON.stringify({ at: new Date().toISOString(), session: id, hash, verdict: "left failing", files: files.map((f) => f.path) })}\n`)
  console.log(JSON.stringify({ systemMessage: `UI gate: left failing after ${MAX_BLOCKS} tries (${files.length} file(s)); recorded in ${LEDGER}` }))
  process.exit(0)
}
writeSession(id, { ...state, blocks })

const list = files.map((f) => `  ${f.path}`).join("\n")
console.log(JSON.stringify({
  decision: "block",
  reason:
    `The UI gate has not passed on this session's interface files as they stand:\n${list}\n` +
    "Read skills/miadi-ui-signature/SKILL.md and bring the change to it. Walk the page in a real browser at 1280 and 400 wide, " +
    "save the shots in one folder, send them with what was asked to a fresh reviewer (subagent .claude/agents/miadi-ui-critic.md), " +
    "save its answer as a file, fix what it rates breaks, then run:\n" +
    `  node scripts/ui-gate/ui-gate.mjs --session ${id} --shots <that folder> --critic <its answer> --mission "<what was asked>"\n` +
    "Fix every fail it prints, answer every look in the critic's next pass, and run it again until PASS.",
}))
