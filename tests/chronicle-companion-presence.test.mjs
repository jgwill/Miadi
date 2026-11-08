/**
 * Whether a Mia seat listens in an episode (app/chronicle/lib/companionPresence.ts), read
 * from the heartbeat `mia-listen` writes. The rule is `listenerState` in
 * jgwill/miadi-orchestration-kit `claude/mia-episode-companion/phone-capture/server.mjs`.
 *
 * Node 24 strips the types of the imported .ts file; nothing is compiled.
 *
 *   node --test tests/chronicle-companion-presence.test.mjs
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  ANSWERING_STALE_MS,
  LISTENER_STALE_MS,
  companionStateDir,
  readCompanionPresence,
} from "../app/chronicle/lib/companionPresence.ts"

const EPISODE = "2026-10-01-episode-550-the-screenwalk-as-a-media-type"
const NOW = Date.parse("2026-10-19T23:40:00.000Z")
const alive = () => true
const dead = () => false

function withBeat(beat, run) {
  const dir = mkdtempSync(join(tmpdir(), "miadi-presence-"))
  try {
    if (beat !== undefined) writeFileSync(join(dir, `${EPISODE}.listening.json`), typeof beat === "string" ? beat : JSON.stringify(beat))
    return run(dir)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const ago = (ms) => new Date(NOW - ms).toISOString()

test("no heartbeat: away", () => {
  withBeat(undefined, (dir) => assert.equal(readCompanionPresence(dir, EPISODE, { now: NOW, alive }), "away"))
})

test("a fresh listening beat from a live process: listening", () => {
  withBeat({ state: "listening", pid: 4242, at: ago(30_000) }, (dir) => assert.equal(readCompanionPresence(dir, EPISODE, { now: NOW, alive }), "listening"))
})

test("a listening beat whose process is gone: away", () => {
  withBeat({ state: "listening", pid: 4242, at: ago(30_000) }, (dir) => assert.equal(readCompanionPresence(dir, EPISODE, { now: NOW, alive: dead }), "away"))
})

test("a listening beat older than two minutes: away", () => {
  withBeat({ state: "listening", pid: 4242, at: ago(LISTENER_STALE_MS + 1) }, (dir) => assert.equal(readCompanionPresence(dir, EPISODE, { now: NOW, alive }), "away"))
})

test("answering holds for fifteen minutes, without a process check", () => {
  withBeat({ state: "answering", takes: ["261019233000"], at: ago(10 * 60_000) }, (dir) => assert.equal(readCompanionPresence(dir, EPISODE, { now: NOW, alive: dead }), "answering"))
  withBeat({ state: "answering", takes: [], at: ago(ANSWERING_STALE_MS + 1) }, (dir) => assert.equal(readCompanionPresence(dir, EPISODE, { now: NOW, alive }), "away"))
})

test("answered holds for two minutes, without a process check", () => {
  withBeat({ state: "answered", takes: [], at: ago(60_000) }, (dir) => assert.equal(readCompanionPresence(dir, EPISODE, { now: NOW, alive: dead }), "answered"))
  withBeat({ state: "answered", takes: [], at: ago(LISTENER_STALE_MS + 1) }, (dir) => assert.equal(readCompanionPresence(dir, EPISODE, { now: NOW, alive }), "away"))
})

test("an unreadable heartbeat, or one without a time: away", () => {
  withBeat("{not json", (dir) => assert.equal(readCompanionPresence(dir, EPISODE, { now: NOW, alive }), "away"))
  withBeat({ state: "listening", pid: 4242 }, (dir) => assert.equal(readCompanionPresence(dir, EPISODE, { now: NOW, alive }), "away"))
})

test("an episode name that is not a folder name reads nothing", () => {
  withBeat({ state: "listening", pid: 4242, at: ago(1000) }, (dir) => {
    assert.equal(readCompanionPresence(dir, `../${EPISODE}`, { now: NOW, alive }), "away")
    assert.equal(readCompanionPresence(dir, "", { now: NOW, alive }), "away")
  })
})

test("the live process check: this process is alive, pid 0 and nonsense are not", () => {
  withBeat({ state: "listening", pid: process.pid, at: new Date().toISOString() }, (dir) => assert.equal(readCompanionPresence(dir, EPISODE), "listening"))
  withBeat({ state: "listening", pid: 0, at: new Date().toISOString() }, (dir) => assert.equal(readCompanionPresence(dir, EPISODE), "away"))
  withBeat({ state: "listening", pid: "4242", at: new Date().toISOString() }, (dir) => assert.equal(readCompanionPresence(dir, EPISODE), "away"))
})

test("the state folder: the variable, else XDG_STATE_HOME, else ~/.local/state", () => {
  assert.equal(companionStateDir({ MIADI_MIA_COMPANION_STATE_DIR: "/srv/state" }, "/home/x"), "/srv/state")
  assert.equal(companionStateDir({ XDG_STATE_HOME: "/xdg" }, "/home/x"), "/xdg/miadi-mia-companion")
  assert.equal(companionStateDir({}, "/home/x"), "/home/x/.local/state/miadi-mia-companion")
})
