import test from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

import {
  SESSION_RELATIVE_PATH,
  WebweaveSessionError,
  hasSession,
  resolveSession,
  sessionSearchPath,
} from "../dist/index.js"

const RECORD = {
  session_id: "probe-260726",
  search_key: "probe-key",
  ai_assistant: "claude",
  issue_number: 562,
  cdp_endpoint: "http://localhost:9222",
  created_at: "2026-07-26T21:30:00Z",
}

/** Build a temp directory tree holding a session record at its root. */
async function withSession(body, record = RECORD) {
  const dir = await mkdtemp(join(tmpdir(), "ww-session-"))
  const sessionDir = join(dir, ".miadi", "webweave")
  await mkdir(sessionDir, { recursive: true })
  const contents = typeof record === "string" ? record : JSON.stringify(record)
  await writeFile(join(sessionDir, "session.json"), contents, "utf8")
  try {
    return await body(dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

test("resolves a session in the directory holding it", async () => {
  await withSession(async (dir) => {
    const resolved = resolveSession(dir)
    assert.ok(resolved, "expected a resolved session")
    assert.equal(resolved.session.session_id, "probe-260726")
    assert.equal(resolved.session.issue_number, 562)
    assert.equal(resolved.sessionRoot, dir)
    assert.equal(resolved.sessionFile, join(dir, SESSION_RELATIVE_PATH))
  })
})

test("walks up from a nested directory, matching the CLI's rule", async () => {
  await withSession(async (dir) => {
    const deep = join(dir, "a", "b", "c")
    await mkdir(deep, { recursive: true })
    const resolved = resolveSession(deep)
    assert.ok(resolved, "expected the session to be found from a nested directory")
    assert.equal(resolved.sessionRoot, dir)
    assert.equal(resolved.searchedFrom, deep)
  })
})

test("prefers the nearest session when parent and child both have one", async () => {
  await withSession(async (dir) => {
    const inner = join(dir, "inner")
    await mkdir(join(inner, ".miadi", "webweave"), { recursive: true })
    await writeFile(
      join(inner, SESSION_RELATIVE_PATH),
      JSON.stringify({ ...RECORD, session_id: "inner-session" }),
      "utf8",
    )
    const resolved = resolveSession(inner)
    assert.equal(resolved.session.session_id, "inner-session")
    assert.equal(resolved.sessionRoot, inner)
  })
})

test("returns null when no session exists — the CLI's exit-1 condition", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ww-empty-"))
  try {
    // A bare temp dir has no session; home is on the search path, so only assert
    // the negative when the resolver genuinely finds nothing.
    const resolved = resolveSession(dir)
    if (resolved === null) {
      assert.equal(hasSession(dir), false)
    } else {
      // A real session in $HOME is legitimate — assert it did not come from here.
      assert.notEqual(resolved.sessionRoot, dir)
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("preserves unknown keys rather than dropping them", async () => {
  await withSession(
    async (dir) => {
      const resolved = resolveSession(dir)
      assert.equal(resolved.session.future_field_from_a_newer_python, "kept")
    },
    { ...RECORD, future_field_from_a_newer_python: "kept" },
  )
})

test("throws on malformed JSON instead of reporting no session", async () => {
  await withSession(
    async (dir) => {
      assert.throws(() => resolveSession(dir), WebweaveSessionError)
    },
    "{ not json",
  )
})

test("throws when session_id is missing", async () => {
  await withSession(
    async (dir) => {
      assert.throws(() => resolveSession(dir), WebweaveSessionError)
    },
    { search_key: "orphan" },
  )
})

test("search path is nearest-first and free of duplicates", () => {
  const candidates = sessionSearchPath(join(tmpdir(), "x", "y"))
  assert.ok(candidates.length >= 2)
  assert.equal(candidates[0], join(tmpdir(), "x", "y", SESSION_RELATIVE_PATH))
  assert.equal(new Set(candidates).size, candidates.length)
})
