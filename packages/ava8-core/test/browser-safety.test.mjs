/**
 * The one dependency, `midi-writer-js@3.2.1`, is pure CommonJS: its
 * `build/index.js` ends in `module.exports = main` and declares no ESM export,
 * even though the package's `exports` map serves that same file under the
 * `import` condition. A static import of it therefore fails to *link* in a
 * browser or an ESM-first bundler — and linking fails before any code runs, so
 * one static import takes down every unrelated export of this package with it.
 *
 * 0.2.0 moved that import inside `notesToMidiBytes`. These tests hold the line:
 * evaluating the package's module graph must never reach `midi-writer-js`, and
 * the only thing that does must be the function that needs it.
 *
 * `node --test` runs each file in its own process, so the resolve hook
 * registered here cannot affect the other suites.
 */
import assert from "node:assert/strict"
import { readFile, readdir } from "node:fs/promises"
import { registerHooks } from "node:module"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const here = path.dirname(fileURLToPath(import.meta.url))
const distDir = path.join(here, "..", "dist")

const SENTINEL = "midi-writer-js was resolved — this test forbids reaching it"
let resolutions = 0

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "midi-writer-js") {
      resolutions++
      throw new Error(SENTINEL)
    }
    return nextResolve(specifier, context)
  },
})

test("no built module statically imports midi-writer-js", async () => {
  const files = []
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) await walk(full)
      else if (entry.name.endsWith(".js")) files.push(full)
    }
  }
  await walk(distDir)
  assert.ok(files.length > 0, "expected a built dist to scan — run npm run build first")

  // `import ... from "x"`, `export ... from "x"`, and the bare `import "x"`.
  const statik = /(?:^|[\s;}])(?:import|export)\s+(?:[^;]*?\sfrom\s*)?['"]midi-writer-js['"]/m

  for (const file of files) {
    const code = await readFile(file, "utf8")
    assert.equal(
      statik.test(code),
      false,
      `${path.relative(distDir, file)} statically imports midi-writer-js — a browser cannot link it`,
    )
  }
})

test("the whole module graph evaluates without resolving midi-writer-js", async () => {
  const api = await import("../dist/index.js")

  assert.equal(resolutions, 0, "importing the package must not touch the CommonJS dependency")

  // Everything that does not make MIDI works with the dependency unreachable.
  assert.equal(api.noteToMidiNumber("C4"), 60)
  assert.equal(api.parseAbcHeaders("X:1\nT:t\nK:C\nCDEF|").title, "t")
  assert.deepEqual(api.abcBodyToNotes("X:1\nL:1/8\nK:C\nCE|").map((n) => n.pitch), ["C4", "E4"])
  assert.equal(api.glyphIds().length, 4)
  assert.equal(typeof api.symphonyToAbc(api.buildSymphony()), "string")
  assert.equal(typeof api.notesToMidiBytes, "function")
})

test("notesToMidiBytes is the only thing that reaches for midi-writer-js", async () => {
  const api = await import("../dist/index.js")

  await assert.rejects(() => api.notesToMidiBytes(["C4"]), new RegExp(SENTINEL))
  assert.equal(resolutions, 1, "exactly one resolution attempt, and only when MIDI bytes were asked for")

  // A resolution failure must not be cached: the next call tries again.
  await assert.rejects(() => api.notesToMidiBytes(["C4"]), new RegExp(SENTINEL))
  assert.equal(resolutions, 2)
})

test("the call-time failure names midi-writer-js and the line that satisfies it", async () => {
  // Deferring the import moves the failure out of module linking and into this
  // one call, where the browser's own words are `Failed to resolve module
  // specifier 'midi-writer-js'` — true, and useless to whoever has to fix it.
  const api = await import("../dist/index.js")
  const error = await api.notesToMidiBytes(["C4"]).then(() => null, (err) => err)

  assert.ok(error instanceof api.MidiWriterUnavailableError, `expected MidiWriterUnavailableError, got ${error}`)
  assert.ok(error instanceof api.Ava8Error, "one catch still covers the package")
  assert.equal(error.specifier, "midi-writer-js")
  assert.match(error.message, /must be resolvable/)
  assert.match(error.message, /import map/)
  assert.match(
    error.message,
    /"midi-writer-js": "https:\/\/cdn\.jsdelivr\.net\/npm\/midi-writer-js@3\.2\.1\/\+esm"/,
    "the documented mapping is quoted verbatim, so it can be pasted",
  )

  // Diagnosing, not swallowing: whatever really went wrong is still readable.
  assert.match(String(error.cause), new RegExp(SENTINEL))
})

test("a bad note name fails before the dependency is ever needed", async () => {
  const api = await import("../dist/index.js")
  const before = resolutions

  await assert.rejects(() => api.notesToMidiBytes(["H9"]), api.InvalidNoteError)
  assert.equal(resolutions, before, "pitch validation happens first, so the error is the note, not the loader")
})
