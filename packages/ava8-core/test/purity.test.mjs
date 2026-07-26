import assert from "node:assert/strict"
import { readFile, readdir } from "node:fs/promises"
import { createRequire } from "node:module"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const here = path.dirname(fileURLToPath(import.meta.url))
const distDir = path.join(here, "..", "dist")
const require = createRequire(import.meta.url)

/** Prose may name the globals this package refuses to use; executable code may not. */
function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1")
}

async function distSources() {
  const files = []
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) await walk(full)
      else if (entry.name.endsWith(".js")) files.push(full)
    }
  }
  await walk(distDir)
  return Promise.all(
    files.map(async (file) => ({ file, code: stripComments(await readFile(file, "utf8")) })),
  )
}

test("no DOM or browser-only global reaches the built output", async () => {
  const banned = [
    /\bdocument\b/,
    /\bwindow\b/,
    /\bnavigator\b/,
    /\bBlob\b/,
    /URL\.createObjectURL/,
    /\bAudioContext\b/,
    /\blocalStorage\b/,
  ]

  for (const { file, code } of await distSources()) {
    for (const pattern of banned) {
      assert.equal(pattern.test(code), false, `${path.relative(distDir, file)} references ${pattern}`)
    }
  }
})

test("midi-writer-js is the only runtime dependency the output imports", async () => {
  const allowed = new Set(["midi-writer-js"])

  for (const { file, code } of await distSources()) {
    for (const match of code.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      const specifier = match[1]
      if (specifier.startsWith(".")) continue
      assert.ok(allowed.has(specifier), `${path.relative(distDir, file)} imports "${specifier}"`)
    }
  }
})

test("package.json declares exactly the dependency the code uses", () => {
  const pkg = require("../package.json")

  assert.equal(pkg.name, "@miadi/ava8-core")
  assert.equal(pkg.version, "0.1.0")
  assert.equal(pkg.type, "module")
  assert.deepEqual(Object.keys(pkg.dependencies), ["midi-writer-js"])
  assert.equal(pkg.dependencies["midi-writer-js"].startsWith("^3."), true)
  assert.equal(pkg.peerDependencies, undefined, "no react, no abcjs")
  assert.equal(pkg.main, "./dist/index.js")
  assert.equal(pkg.types, "./dist/index.d.ts")
  assert.equal(pkg.exports["."].types, "./dist/index.d.ts")
  assert.equal(pkg.exports["."].import, "./dist/index.js")
  assert.equal(pkg.exports["./package.json"], "./package.json")
  assert.equal(pkg.publishConfig.access, "public")
  assert.deepEqual(pkg.files, ["dist", "README.md", "rispecs"])
  assert.equal(pkg.repository.directory, "packages/ava8-core")
})

test("the cosmology JSON ships in dist so the built package is self-contained", async () => {
  const shipped = JSON.parse(await readFile(path.join(distDir, "data", "music-data.json"), "utf8"))

  assert.deepEqual(Object.keys(shipped.glyphs), ["spiral", "puzzle", "feather", "crystal"])
  assert.deepEqual(Object.keys(shipped.instruments), ["sine", "triangle", "square", "sawtooth", "custom"])
  assert.deepEqual(Object.keys(shipped.glyphInstrumentSettings), ["spiral", "puzzle", "feather", "crystal"])
})

test("every name the absorption contract freezes is reachable from the package root", async () => {
  const api = await import("../dist/index.js")

  const expected = [
    // abc.ts
    "parseAbcHeaders", "abcTitle", "setAbcHeader", "normalizeAbc", "validateAbc",
    "splitAbcTunes", "joinAbcTunes",
    // notes.ts
    "noteToMidiNumber", "midiNumberToNote", "noteToFrequency", "transposeNote",
    // midi.ts
    "notesToMidiBytes",
    // instruments.ts
    "instruments", "getInstrumentById", "instrumentMidiProgram",
    // tempo.ts
    "tempoLimits", "tempoName", "clampTempo",
    // glyphs.ts
    "glyphs", "getGlyph", "glyphIds", "nextGlyph", "glyphInstrumentSettings",
    // config.ts
    "loadMusicData", "resetMusicData", "ava8Config",
    // symphony.ts
    "buildSymphony", "symphonyToAbc", "symphonyDurationBeats",
  ]

  for (const name of expected) {
    assert.ok(name in api, `missing export: ${name}`)
    assert.notEqual(api[name], undefined, `export ${name} is undefined`)
  }

  assert.equal(typeof api.InvalidNoteError, "function", "the typed note error is exported")
})
