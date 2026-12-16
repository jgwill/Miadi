/**
 * A session on a team started in another account of this host (lib/account-team-start.ts,
 * jgwill/Miadi#1301). The plan, the door and the access list are fixtures: no shell is opened.
 *
 *   node --experimental-transform-types --test tests/account-team-start.test.mjs
 */

import { afterEach, before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@miadi/tide": "tide-prepared-tide.mjs", "@/lib/wheel": "wheel-people.mjs" } })

const JGI = { host: "gaia", user: "jgi" }
const OPTS = { team: "T8", session: "t8-x-2612152200", cwd: "/a/src/x", launch: "miadia2 --model claude-opus-5-5", remote: false, codeMode: true, prompt: "Read it, don't guess.\nThen wait." }
const RAW = "0123456789abcdef"

let lib
let door
let folder
before(async () => {
  lib = await importRoute("lib/account-team-start.ts")
  door = await importRoute("lib/account-door.ts")
})
beforeEach(() => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), "account-team-start-"))
})
afterEach(() => fs.rmSync(folder, { recursive: true, force: true }))

/** A host where the account's shell runs the line typed into it through `answers`. */
function host({ answer = null, said = "", plan = {}, shell = true } = {}) {
  let clock = 0
  const seen = { acts: [], planned: [], shared: [], line: null, prompt: null }
  const named = () => seen.acts.find((a) => a.verb === "session-new")?.name
  return {
    seen,
    deps: {
      plan: async (opts) => (seen.planned.push(opts), { state: "ready", session: opts.session, cwd: opts.cwd, launch: opts.launch, fingerprint: RAW, ...plan }),
      act: async (user, act) => {
        seen.acts.push({ user, ...act })
        if (act.verb === "type") seen.line = act.text
        if (act.verb === "key") {
          const [, prompt] = /--prompt-file (\S+)/.exec(seen.line) ?? []
          if (prompt) seen.prompt = fs.readFileSync(prompt, "utf8")
          if (answer) fs.writeFileSync(/ >(\S+) /.exec(seen.line)[1], JSON.stringify(answer))
          if (said) fs.writeFileSync(/ 2>(\S+);/.exec(seen.line)[1], said)
        }
        return "{}"
      },
      read: async (_user, read) => (read.verb === "terminals" ? JSON.stringify(shell ? [{ session_name: "other", pane_id: "%1" }, { session_name: named(), pane_id: "%9" }] : []) : JSON.stringify({ content: "jgi@gaia:~$" })),
      share: async (user, where, files) => void seen.shared.push({ user, where, files, mode: fs.statSync(where).mode & 0o777 }),
      folder: async () => fs.mkdtempSync(path.join(folder, "one-")),
      mct: () => ["node", "/checkout/mct.js"],
      pause: async (ms) => void (clock += ms),
      now: () => clock,
    },
  }
}
const shownFor = (address) => lib.accountFingerprint(address, RAW)

test("a plan is made and nothing is opened, and its fingerprint is the account's", async () => {
  const h = host()
  const plan = await lib.startTeamSessionInAccount(JGI, OPTS, h.deps)
  assert.deepEqual([plan.state, plan.session, plan.fingerprint], ["ready", OPTS.session, shownFor("jgi@gaia")])
  assert.match(plan.fingerprint, /^[0-9a-f]{16}$/)
  assert.notEqual(plan.fingerprint, RAW)
  assert.notEqual(shownFor("jgi@gaia"), shownFor("guillaume@gaia"))
  assert.equal(h.seen.planned[0].run, false)
  assert.deepEqual(h.seen.acts, [])
  assert.deepEqual(fs.readdirSync(folder), [])
})

test("a start opens a shell in the account, types one line, presses Enter, and answers mct's pane", async () => {
  const h = host({ answer: { state: "started", session: OPTS.session, pane: "%10", fingerprint: RAW } })
  const r = await lib.startTeamSessionInAccount(JGI, { ...OPTS, run: true, expect: shownFor("jgi@gaia") }, h.deps)
  assert.deepEqual([r.state, r.session, r.pane, r.fingerprint], ["started", OPTS.session, "%10", shownFor("jgi@gaia")])
  assert.deepEqual(h.seen.acts.map((a) => [a.user, a.verb, a.pane ?? null]), [["jgi", "session-new", null], ["jgi", "type", "%9"], ["jgi", "key", "%9"]])
  assert.match(h.seen.acts[0].name, /^miadi-start-[0-9a-f]{8}$/)
  assert.equal(h.seen.prompt, OPTS.prompt)
  // The prompt's words are in a file only the account is given, never on the line.
  assert.doesNotMatch(h.seen.line, /guess/)
  assert.equal(h.seen.shared[0].user, "jgi")
  assert.equal(h.seen.shared[0].mode, 0o700)
  // Nothing of the start is left.
  assert.deepEqual(fs.readdirSync(folder), [])
})

test("the line is what the account's shell reads back: one line, each word whole", async () => {
  const files = { prompt: "/f/prompt.md", answer: "/f/answer.json", said: "/f/said.txt" }
  const line = (over) => lib.startLine({ mct: ["node", "/c/mct.js"], opts: { ...OPTS, ...over }, fingerprint: RAW, files })
  assert.equal(
    line({}),
    "node /c/mct.js new T8 t8-x-2612152200 --cwd /a/src/x --json --launch 'miadia2 --model claude-opus-5-5' --env CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 --no-remote --prompt-file /f/prompt.md --expect 0123456789abcdef >/f/answer.json 2>/f/said.txt; exit",
  )
  assert.match(line({ codeMode: false, remote: true }), / --remote --prompt-file/)
  assert.match(line({ launch: null, codeMode: false }), / --json --no-launch /)
  const odd = "/a/it's; touch $(id) `x` \"y\" &"
  assert.equal(execFileSync("bash", ["-c", `printf %s ${lib.shellWord(odd)}`], { encoding: "utf8" }), odd)
})

test("a plan shown for another account, or changed since, starts nothing", async () => {
  for (const expect of [RAW, shownFor("guillaume@gaia"), undefined]) {
    const h = host({ answer: { state: "started", pane: "%10" } })
    const r = await lib.startTeamSessionInAccount(JGI, { ...OPTS, run: true, expect }, h.deps)
    assert.deepEqual([r.state, r.fingerprint], ["changed", shownFor("jgi@gaia")])
    assert.deepEqual(h.seen.acts, [])
  }
})

test("what the account's own mct refuses is the answer", async () => {
  const h = host({ answer: { state: "refused", reason: "tmux session t8-x already exists" } })
  const r = await lib.startTeamSessionInAccount(JGI, { ...OPTS, run: true, expect: shownFor("jgi@gaia") }, h.deps)
  assert.deepEqual(r, { state: "refused", reason: "tmux session t8-x already exists" })
})

test("a line that cannot run, or that never answers, is said, and its folder is gone", async () => {
  const run = { ...OPTS, run: true, expect: shownFor("jgi@gaia") }
  const absent = await lib.startTeamSessionInAccount(JGI, run, host({ said: "bash: node: command not found\n" }).deps)
  assert.deepEqual([absent.state, absent.reason], ["refused", "jgi@gaia could not run the start: bash: node: command not found"])
  const silent = await lib.startTeamSessionInAccount(JGI, run, host().deps)
  assert.equal(silent.state, "refused")
  assert.match(silent.reason, /did not answer within 60 s/)
  const unlisted = await lib.startTeamSessionInAccount(JGI, run, host({ shell: false }).deps)
  assert.match(unlisted.reason, /nothing was started/)
  assert.deepEqual(fs.readdirSync(folder), [])
})

test("a home path, a name taken where the plan is made, and a refusal of the door are answers, not errors", async () => {
  const home = await lib.startTeamSessionInAccount(JGI, { ...OPTS, cwd: "~/x" }, host().deps)
  assert.match(home.reason, /^In jgi@gaia the folder is a full path/)
  const taken = await lib.startTeamSessionInAccount(JGI, OPTS, host({ plan: { state: "refused", reason: "tmux session t8-x already exists" } }).deps)
  assert.match(taken.reason, /^A session named t8-x-2612152200 already runs in /)
  const h = host()
  h.deps.act = async () => {
    throw new door.AccountDoorError("miadi-local-account: no tmux server runs there", "refused")
  }
  const closed = await lib.startTeamSessionInAccount(JGI, { ...OPTS, run: true, expect: shownFor("jgi@gaia") }, h.deps)
  assert.deepEqual(closed, { state: "refused", reason: "no tmux server runs there" })
})
