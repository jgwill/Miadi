import assert from "node:assert/strict"
import { mkdtemp, readFile, rm, writeFile, stat } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"

import {
  TakeDigestMismatchError,
  copyTakeVerified,
  measureFile,
  sha256Bytes,
  sha256File,
  verifyFileDigest,
} from "../dist/hash.js"

// sha256("hello") — an anchor from outside this codebase.
const HELLO = "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"

async function scratch() {
  const dir = await mkdtemp(join(tmpdir(), "miadi-hash-"))
  return { dir, cleanup: () => rm(dir, { recursive: true, force: true }) }
}

test("the digest matches the world's answer for the same bytes", async () => {
  const s = await scratch()
  try {
    const f = join(s.dir, "a.txt")
    await writeFile(f, "hello")
    assert.equal(await sha256File(f), HELLO)
    assert.equal(sha256Bytes("hello"), HELLO)
  } finally { await s.cleanup() }
})

test("measureFile reports size and digest in one pass", async () => {
  const s = await scratch()
  try {
    const f = join(s.dir, "a.bin")
    await writeFile(f, Buffer.alloc(200_000, 7))
    const m = await measureFile(f)
    assert.equal(m.bytes, 200_000)
    assert.equal(m.sha256, sha256Bytes(Buffer.alloc(200_000, 7)))
  } finally { await s.cleanup() }
})

test("a copy reports the bytes that actually landed", async () => {
  const s = await scratch()
  try {
    const src = join(s.dir, "take.m4a")
    const dst = join(s.dir, "copy.m4a")
    await writeFile(src, Buffer.alloc(50_000, 3))

    const result = await copyTakeVerified(src, dst)
    assert.equal(result.bytes, 50_000)
    assert.equal(result.sha256, await sha256File(src))
    assert.deepEqual(await readFile(dst), await readFile(src))
  } finally { await s.cleanup() }
})

test("a copy that disagrees with its promise leaves no destination", async () => {
  const s = await scratch()
  try {
    const src = join(s.dir, "take.m4a")
    const dst = join(s.dir, "copy.m4a")
    await writeFile(src, "the real bytes")

    await assert.rejects(
      () => copyTakeVerified(src, dst, { expectedSha256: HELLO }),
      TakeDigestMismatchError,
    )
    await assert.rejects(() => stat(dst), /ENOENT/, "a wrong copy is removed, not left behind")
  } finally { await s.cleanup() }
})

test("no temp file survives a failed copy", async () => {
  const s = await scratch()
  try {
    const dst = join(s.dir, "copy.m4a")
    await assert.rejects(() => copyTakeVerified(join(s.dir, "missing.m4a"), dst))
    const { readdir } = await import("node:fs/promises")
    assert.deepEqual(await readdir(s.dir), [], "nothing left behind, not even a .tmp")
  } finally { await s.cleanup() }
})

test("verification of an absent file answers false rather than throwing", async () => {
  assert.equal(await verifyFileDigest(join(tmpdir(), "miadi-absent-260909"), HELLO), false)
})

test("verification catches a file edited after it was recorded", async () => {
  const s = await scratch()
  try {
    const f = join(s.dir, "a.txt")
    await writeFile(f, "hello")
    const recorded = await sha256File(f)
    assert.equal(await verifyFileDigest(f, recorded), true)

    await writeFile(f, "hello.")
    assert.equal(await verifyFileDigest(f, recorded), false)
  } finally { await s.cleanup() }
})
