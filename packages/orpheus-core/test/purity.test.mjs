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
  // Static `from "x"` and dynamic `import("x")` alike — 0.2.0 moved the one
  // dependency to the second form, and the scan has to follow it there.
  const specifiers = [/from\s+['"]([^'"]+)['"]/g, /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g]

  for (const { file, code } of await distSources()) {
    for (const pattern of specifiers) {
      for (const match of code.matchAll(pattern)) {
        const specifier = match[1]
        if (specifier.startsWith(".")) continue
        assert.ok(allowed.has(specifier), `${path.relative(distDir, file)} imports "${specifier}"`)
      }
    }
  }
})

test("package.json declares exactly the dependency the code uses", () => {
  const pkg = require("../package.json")

  assert.equal(pkg.name, "@miadi/orpheus-core")
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/, "a released version, not a literal this test must chase")
  assert.equal(pkg.type, "module")
  assert.equal(pkg.sideEffects, false, "nothing here runs on import, so a bundler may drop what is unused")
  assert.deepEqual(Object.keys(pkg.dependencies), ["midi-writer-js"])
  assert.equal(pkg.dependencies["midi-writer-js"].startsWith("^3."), true)
  assert.equal(pkg.peerDependencies, undefined, "no react, no abcjs")
  assert.equal(pkg.main, "./dist/index.js")
  assert.equal(pkg.types, "./dist/index.d.ts")
  assert.equal(pkg.exports["."].types, "./dist/index.d.ts")
  assert.equal(pkg.exports["."].import, "./dist/index.js")
  assert.equal(pkg.exports["./package.json"], "./package.json")
  assert.equal(pkg.publishConfig.access, "public")
  assert.deepEqual(pkg.files, ["dist", "README.md"], "rispecs/ stays in the repo (jgwill/Miadi#685)")
  assert.equal(pkg.repository.directory, "packages/orpheus-core")
})

test("package.json carries the metadata a consumer looks for on the npm page", () => {
  const pkg = require("../package.json")

  assert.equal(typeof pkg.homepage, "string")
  assert.ok(pkg.homepage.startsWith("https://"), `homepage must be absolute, got ${pkg.homepage}`)
  assert.equal(typeof pkg.bugs?.url, "string")
  assert.ok(pkg.bugs.url.startsWith("https://"), `bugs.url must be absolute, got ${pkg.bugs.url}`)
  assert.equal(typeof pkg.engines?.node, "string", "an ESM-only package has to state its node floor")
  assert.match(pkg.engines.node, /^>=/)
  assert.ok(pkg.description.includes("ESM only"), "the CJS wall belongs in the one line npm shows first")
})

test("README states the ESM-only constraint and links absolutely", async () => {
  const readme = await readFile(path.join(here, "..", "README.md"), "utf8")

  assert.match(readme, /## 0\.2\.0/, "the breaking change is recorded at the top")
  assert.match(readme, /ESM only/i)
  assert.match(readme, /ERR_PACKAGE_PATH_NOT_EXPORTED/, "a CJS consumer deserves the error name in advance")
  assert.equal(
    /]\((?!https:|#)/.test(readme.replace(/^\s*\|.*$/gm, "")),
    false,
    "relative links 404 on npmjs.com — every link must be absolute",
  )
  // Cloudflare's WAF in front of registry.npmjs.org blocks a publish whose
  // README contains a path-traversal string. `@miadi/orpheus` never published for
  // exactly this reason; the tarball is opaque to the WAF but the README is not.
  assert.equal(readme.includes("etc/passwd"), false, "this string blocks `npm publish` with a bare 403")
  assert.equal(
    /(?:\.\.|%2e%2e)(?:\/|%2f)(?:\.\.|%2e%2e)?(?:\/|%2f)?(?:etc|proc|sys|root|windows|winnt)\b/i.test(readme),
    false,
    "a path-traversal sequence into a system directory is what the WAF matches",
  )
  assert.match(readme, /npm i @miadi\/orpheus-core/, "npm users should not have to translate a pnpm command")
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
    // abc-notes.ts
    "abcBodyToNotes", "abcKeyAccidentals",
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
  assert.equal(typeof api.UnsupportedAbcError, "function", "so is the typed ABC error")
})
