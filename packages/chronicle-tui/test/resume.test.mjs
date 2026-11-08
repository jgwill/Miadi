import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { alive, dropNote, earlierWithNotes, fileKey, findReply, loadPlace, readNotes, rememberReply, resumeCommand, saveNote, savePlace, stateDir, thisInstance } from "../dist/index.js"

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), "chronicle-tui-state-"))
const reply = (doc, texts, pane = "%6") => ({ doc, pane, blocks: texts.map((text, index) => ({ index, kind: "paragraph", text })) })

test("the state folder: MIADI_CHRONICLE_STATE_DIR, else XDG_STATE_HOME, else ~/.local/state", () => {
  assert.equal(stateDir({ MIADI_CHRONICLE_STATE_DIR: "/x/y" }), "/x/y")
  assert.equal(stateDir({ XDG_STATE_HOME: "/s" }), "/s/miadi-chronicle")
  assert.equal(stateDir({}), path.join(os.homedir(), ".local", "state", "miadi-chronicle"))
})

test("an instance is keyed by where it runs: its tmux pane address, else herdr, else this terminal", async () => {
  const tmux = await thisInstance({ TMUX: "/tmp/t,1,0", TMUX_PANE: "%137" }, async () => "annotating-t2:0.0")
  assert.equal(tmux.where, "annotating-t2:0.0")
  assert.equal(tmux.pane, "%137")
  assert.equal(tmux.key, fileKey("tmux:annotating-t2:0.0"))
  // The same pane after a reboot has a new id and the same address: the same key.
  assert.equal((await thisInstance({ TMUX: "x", TMUX_PANE: "%3" }, async () => "annotating-t2:0.0")).key, tmux.key)
  assert.equal((await thisInstance({ HERDR_ENV: "1" })).where, "herdr")
  assert.equal((await thisInstance({})).where, "this terminal")
  assert.match(fileKey("a/../b c"), /^a_.._b_c-[0-9a-f]{10}$/)
})

test("each instance keeps its own place; none is read back under another key", () => {
  const dir = temp()
  const one = { key: "one", where: "a:0.0", mux: "tmux", pid: 1 }
  const two = { key: "two", where: "b:0.0", mux: "tmux", pid: 2 }
  savePlace(dir, { instance: one, view: "list", episode: "566-near-the-loop", marks: { session: "t2", pane: "%113", doc: "/d/1", selected: 3, writing: true } })
  savePlace(dir, { instance: two, view: "files", episode: "548" })
  assert.equal(loadPlace(dir, "one").marks.selected, 3)
  assert.equal(loadPlace(dir, "two").episode, "548")
  assert.equal(loadPlace(dir, "three"), null)
  assert.equal((fs.statSync(path.join(dir, "places")).mode & 0o777).toString(8), "700")
  assert.equal((fs.statSync(path.join(dir, "places", "one.json")).mode & 0o777).toString(8), "600")
})

test("a reply the agent has not answered since is reused, so its marks and notes stay; a new one is kept first", () => {
  const dir = temp()
  const first = rememberReply(dir, "t2", reply("/v/1", ["A", "B"]))
  assert.deepEqual([first.reply.doc, first.reused], ["/v/1", false])
  // Fetched again, a new vessel with the same words: the kept one is used.
  const again = rememberReply(dir, "t2", reply("/v/2", ["A", "B"]))
  assert.deepEqual([again.reply.doc, again.reused], ["/v/1", true])
  // The agent answered: the new reply is kept first, the old one stays findable.
  const answered = rememberReply(dir, "t2", reply("/v/3", ["C"]))
  assert.deepEqual([answered.reply.doc, answered.reused], ["/v/3", false])
  assert.equal(findReply(dir, "t2", "/v/1").blocks.length, 2)
  // Another pane with the same words is another reply.
  assert.equal(rememberReply(dir, "t2", reply("/v/4", ["C"], "%7")).reused, false)
})

test("many instances write unsent notes on the same reply without touching each other's files", () => {
  const dir = temp()
  const me = { key: "me", where: "annotating-t2:0.0", mux: "tmux", pid: process.pid }
  const them = { key: "them", where: "annotating-t3:0.0", mux: "tmux", pid: 999_999_999 }
  saveNote(dir, { doc: "/v/1", session: "t2", block: 2, text: "mine", author: "Guillaume", instance: me })
  saveNote(dir, { doc: "/v/1", session: "t2", block: 2, text: "theirs", author: "Mia", instance: them })
  saveNote(dir, { doc: "/v/1", session: "t2", block: 2, text: "mine, longer", author: "Guillaume", instance: me })
  const notes = readNotes(dir, "/v/1")
  assert.deepEqual(notes.map((note) => [note.instance.key, note.text]).sort(), [["me", "mine, longer"], ["them", "theirs"]])
  assert.equal(alive(process.pid), true)
  assert.equal(alive(999_999_999), false)
  dropNote(dir, "/v/1", 2, "me")
  assert.deepEqual(readNotes(dir, "/v/1").map((note) => note.text), ["theirs"])
  // The session's other replies that hold notes, for `o`.
  rememberReply(dir, "t2", reply("/v/1", ["A"]))
  rememberReply(dir, "t2", reply("/v/9", ["B"]))
  assert.deepEqual(earlierWithNotes(dir, "t2", "/v/9").map((entry) => [entry.reply.doc, entry.notes.length]), [["/v/1", 1]])
})

test("the command a pane keeps to come back: who reads and from where, then --resume", () => {
  assert.equal(resumeCommand([]), "miadi-chronicle --resume")
  assert.equal(resumeCommand(["566", "--env", "/home/g/.env miadi", "--filter", "loop", "--resume", "--url", "http://127.0.0.1:3335"]), "miadi-chronicle --env '/home/g/.env miadi' --url http://127.0.0.1:3335 --resume")
})
