/**
 * The one door from the factory's account to another account's tide (jgwill/Miadi#1165, H8 = T1;
 * lib/account-door.ts): what it passes to the root-owned tool, and what it refuses before
 * anything runs. The tool's own refusals are the tool's (scripts/ops/miadi-local-account).
 *
 *   node --experimental-transform-types --test tests/account-door.test.mjs
 */

import { before, test } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()

let door
let tide
before(async () => {
  door = await importRoute("lib/account-door.ts")
  tide = await importRoute("lib/account-tide.ts")
})

test("SSH targets require an exact configured account and verify the remote host and user", async () => {
  const remote = { user: "jgi", host: "hu" }
  const env = { MIADI_TIDE_SSH_ACCOUNTS: "jgi@hu, ava@other" }
  assert.equal(door.sshAccountConfigured(remote, env), true)
  assert.equal(door.sshAccountConfigured({ ...remote, user: "ava" }, env), false)
  assert.equal(door.sshAccountConfigured({ ...remote, host: "hu.example" }, env), false)
  const command = door.sshDoorCommand(remote, door.readArgv("jgi", { verb: "pane-session", pane: "%17" }))
  assert.match(command, /hostname -s/)
  assert.match(command, /id -un/)
  assert.match(command, /'tmux' 'display-message' '-p' '-t' '%17' '#\{session_name\}'/)
  assert.throws(() => door.sshDoorCommand(remote, door.actArgv("jgi", { verb: "session-new", name: "work" })))
})

test("an account the factory observes over SSH is read, and nothing is typed in it (jgwill/Miadi#1321)", async () => {
  const env = { MIADI_TIDE_SSH_ACCOUNTS: "jgi@hu, mia@both", MIADI_TIDE_SSH_OBSERVE: "mia@hu mia@both" }
  assert.equal(door.sshAccountMode({ user: "jgi", host: "hu" }, env), "steer")
  assert.equal(door.sshAccountMode({ user: "mia", host: "hu" }, env), "observe")
  assert.equal(door.sshAccountMode({ user: "mia", host: "both" }, env), "observe", "named in both, the narrower one holds")
  assert.equal(door.sshAccountMode({ user: "ava", host: "hu" }, env), null)
  assert.equal(door.sshAccountConfigured({ user: "mia", host: "hu" }, env), true)
  // The runner itself refuses the act, before any ssh runs.
  const before = process.env.MIADI_TIDE_SSH_OBSERVE
  process.env.MIADI_TIDE_SSH_OBSERVE = "mia@observed-host"
  try {
    await assert.rejects(door.accountAct({ user: "mia", host: "observed-host" }, { verb: "key", pane: "%1", key: "Enter" }), (err) => err.kind === "refused" && /observes mia@observed-host/.test(err.message))
  } finally {
    if (before === undefined) delete process.env.MIADI_TIDE_SSH_OBSERVE
    else process.env.MIADI_TIDE_SSH_OBSERVE = before
  }
})

/** A runner that records each call and answers what it is given. */
const recorder = (answer = "") => {
  const calls = []
  const run = async (argv, options) => {
    calls.push({ argv, stdin: options.stdin })
    return typeof answer === "function" ? answer(argv) : answer
  }
  return { calls, run }
}
const shape = (fn) => assert.throws(fn, (err) => err instanceof door.AccountDoorError && err.kind === "shape")

test("a read is a fixed form: the verb, the account, a pane id and a count", () => {
  assert.deepEqual(door.readArgv("guillaume", { verb: "context" }), ["tide-read", "guillaume", "context"])
  assert.deepEqual(door.readArgv("guillaume", { verb: "terminals" }), ["tide-read", "guillaume", "terminals"])
  assert.deepEqual(door.readArgv("guillaume", { verb: "terminals", domain: "miadi" }), ["tide-read", "guillaume", "terminals", "miadi"])
  assert.deepEqual(door.readArgv("guillaume", { verb: "peek", pane: "12", lines: 200 }), ["tide-read", "guillaume", "peek", "%12", "200"])
  assert.deepEqual(door.readArgv("guillaume", { verb: "peek", pane: "%12" }), ["tide-read", "guillaume", "peek", "%12", "30"])
  assert.deepEqual(door.readArgv("guillaume", { verb: "peek", pane: "%12", lines: 99999 }), ["tide-read", "guillaume", "peek", "%12", "2000"])
  assert.deepEqual(door.readArgv("guillaume", { verb: "transcript", pane: "%12", limit: 0 }), ["tide-read", "guillaume", "transcript", "%12", "0"])
  assert.deepEqual(door.readArgv("guillaume", { verb: "drafts" }), ["tide-read", "guillaume", "drafts"])
  assert.deepEqual(door.readArgv("guillaume", { verb: "pane-session", pane: "%1" }), ["tide-read", "guillaume", "pane-session", "%1"])
})

test("an act is a fixed form, and the text typed is never an argument", () => {
  assert.deepEqual(door.actArgv("guillaume", { verb: "type", pane: "%1", text: "rm -rf / ; echo" }), ["tide-act", "guillaume", "type", "%1"])
  assert.deepEqual(door.actArgv("guillaume", { verb: "key", pane: "1", key: "Enter" }), ["tide-act", "guillaume", "key", "%1", "Enter"])
  assert.deepEqual(door.actArgv("guillaume", { verb: "session-new", name: "work-261202" }), ["tide-act", "guillaume", "session-new", "work-261202"])
})

test("what is not a user, a pane, a key, a domain or a session name is refused before anything runs", async () => {
  for (const user of ["", "root;id", "Guillaume", "a b", "-u", "../x", "guillaume\n"]) shape(() => door.readArgv(user, { verb: "context" }))
  for (const pane of ["", "%", "%1;id", "1 2", "%-1", "w1:p2", "%12345678"]) shape(() => door.readArgv("guillaume", { verb: "peek", pane }))
  shape(() => door.readArgv("guillaume", { verb: "terminals", domain: "a b" }))
  shape(() => door.actArgv("guillaume", { verb: "key", pane: "%1", key: "Escape" }))
  shape(() => door.actArgv("guillaume", { verb: "key", pane: "%1", key: "C-c" }))
  for (const name of ["", "-x", "a b", "a;b", "a/b", "x".repeat(81)]) shape(() => door.actArgv("guillaume", { verb: "session-new", name }))
  // The runner is not called for a call that has no shape.
  const { calls, run } = recorder()
  await assert.rejects(door.accountRead("root;id", { verb: "context" }, run), (err) => err.kind === "shape")
  await assert.rejects(door.accountAct("guillaume", { verb: "key", pane: "%1", key: "Escape" }, run), (err) => err.kind === "shape")
  assert.deepEqual(calls, [])
})

test("a text is typed in parts of at most 8000 bytes, never inside a character", () => {
  assert.deepEqual(door.typeParts("hello"), ["hello"])
  assert.deepEqual(door.typeParts(""), [""])
  const long = "é".repeat(5000)
  const parts = door.typeParts(long)
  assert.equal(parts.join(""), long)
  assert.deepEqual(parts.map((p) => Buffer.byteLength(p)), [8000, 2000])
  assert.deepEqual(door.typeParts("a🙂b", 4), ["a", "🙂", "b"])
})

test("a steer types the parts on stdin in order, then presses Enter twice when it submits", async () => {
  const typed = recorder()
  const sent = await door.accountSteer("guillaume", "1", "x".repeat(8001), true, typed.run)
  assert.deepEqual(typed.calls.map((c) => c.argv.join(" ")), [
    "tide-act guillaume type %1",
    "tide-act guillaume type %1",
    "tide-act guillaume key %1 Enter",
    "tide-act guillaume key %1 Enter",
  ])
  assert.deepEqual(typed.calls.map((c) => c.stdin?.length), [8000, 1, undefined, undefined])
  assert.deepEqual([sent.target, sent.parts, sent.submitted], ["%1", 2, true])
  const quiet = recorder()
  const staged = await door.accountSteer("guillaume", "%1", "one line", false, quiet.run)
  assert.deepEqual(quiet.calls.map((c) => [c.argv.join(" "), c.stdin]), [["tide-act guillaume type %1", "one line"]])
  assert.equal(staged.submitted, false)
})

test("a refusal of the tool reaches the caller as it was said", async () => {
  const refusing = async () => {
    throw new door.AccountDoorError("miadi-local-account: guillaume already holds a session named work", "refused")
  }
  await assert.rejects(door.accountAct("guillaume", { verb: "session-new", name: "work" }, refusing), (err) => err.kind === "refused" && /already holds/.test(err.message))
})

test("the screen and the dialogue of another account are read through the door, in the shape of the factory's own readers", async () => {
  const peeked = recorder(JSON.stringify({ target: "%1", content: "guillaume@gaia:~$ ", resolved: { session_name: "work" } }))
  const screen = await tide.accountPeek("guillaume", "1", 200, peeked.run)
  assert.deepEqual(peeked.calls.map((c) => c.argv.join(" ")), ["tide-read guillaume peek %1 200"])
  assert.deepEqual([screen.target, screen.content, screen.resolved.session_name], ["%1", "guillaume@gaia:~$ ", "work"])
  const read = recorder(JSON.stringify({ pane_id: "%1", error: null, entries: [{ role: "assistant", text: "done", tools: [{ name: "Bash", brief: "List", input: "ls", result: "a" }] }, { role: "user" }] }))
  const dialogue = await tide.accountTranscript("guillaume", "%1", 0, read.run)
  assert.deepEqual(read.calls.map((c) => c.argv.join(" ")), ["tide-read guillaume transcript %1 0"])
  assert.deepEqual(dialogue.entries, [{ role: "assistant", text: "done", tools: [{ name: "Bash", brief: "List", input: "ls", result: "a" }] }, { role: "user", text: "" }])
  // An answer with no entries (no agent in the pane) passes as it is.
  const none = recorder(JSON.stringify({ pane_id: "%1", error: "no agent session found" }))
  assert.deepEqual(await tide.accountTranscript("guillaume", "%1", 0, none.run), { pane_id: "%1", error: "no agent session found" })
})
