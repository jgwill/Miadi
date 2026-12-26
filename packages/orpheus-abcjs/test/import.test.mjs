import assert from "node:assert/strict"
import { execFile } from "node:child_process"
import { readFile, readdir } from "node:fs/promises"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"

const run = promisify(execFile)
const here = path.dirname(fileURLToPath(import.meta.url))
const packageDir = path.join(here, "..")
const distDir = path.join(packageDir, "dist")

/** Prose may name the globals this package guards; executable code may not touch them bare. */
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
  return Promise.all(files.map(async (file) => ({ file, code: stripComments(await readFile(file, "utf8")) })))
}

test("the package imports in bare node, with no DOM and no jsdom in play", async () => {
  const { stdout } = await run(
    process.execPath,
    ["-e", "import('@miadi/orpheus-abcjs').then(m=>console.log(JSON.stringify(Object.keys(m))))"],
    { cwd: packageDir },
  )

  const exported = JSON.parse(stdout.trim())
  const contract = [
    "loadAbcjs",
    "setDefaultAbcjsSource",
    "renderScore",
    "renderScoreToSvgString",
    "createPlayer",
    "stopAllAudio",
    "abcToMidiBytes",
    "getAudioContext",
    "unlockAudio",
    "isIOSDevice",
  ]
  for (const name of contract) {
    assert.ok(exported.includes(name), `${name} is part of the absorption contract and must be exported`)
  }
})

test("importing the package defines no DOM global and starts no synth", async () => {
  const probe = [
    "import('@miadi/orpheus-abcjs').then((m) => {",
    "  console.log(JSON.stringify({",
    "    render: typeof m.renderScore,",
    "    window: typeof globalThis.window,",
    "    document: typeof globalThis.document,",
    "    navigator: typeof globalThis.navigator,",
    "    context: m.getAudioContext(),",
    "    ios: m.isIOSDevice(),",
    "  }));",
    "});",
  ].join("\n")

  const { stdout } = await run(process.execPath, ["-e", probe], { cwd: packageDir })
  const result = JSON.parse(stdout.trim())

  assert.equal(result.render, "function")
  assert.equal(result.window, "undefined", "importing must not define a window")
  assert.equal(result.document, "undefined", "importing must not define a document")
  assert.equal(result.context, null, "getAudioContext returns null off-browser rather than throwing")
  assert.equal(result.ios, false)
})

test("jsdom is never a static import — a browser bundle must not follow it", async () => {
  const sources = await distSources()
  for (const { file, code } of sources) {
    assert.doesNotMatch(code, /from\s*["']jsdom["']/, `${file} statically imports jsdom`)
    assert.doesNotMatch(code, /import\(\s*["']jsdom["']\s*\)/, `${file} hard-codes a jsdom dynamic import`)
    assert.doesNotMatch(code, /require\(\s*["']jsdom["']\s*\)/, `${file} requires jsdom`)
  }
  const env = sources.find((s) => s.file.endsWith("env.js"))
  assert.ok(env, "env.js is where the jsdom specifier lives")
  assert.match(env.code, /specifier\s*=\s*["']jsdom["']/, "held in a variable, on purpose")
})

test("abcjs is never imported at module scope either — loading it is a call, not an import", async () => {
  for (const { file, code } of await distSources()) {
    assert.doesNotMatch(code, /^import[^\n]*["']abcjs["']/m, `${file} imports abcjs eagerly`)
  }
})

/** Message text may name a DOM global; executable code may not dereference one. */
function stripStrings(code) {
  return code
    .replace(/`(?:\\.|[^`\\])*`/g, "``")
    .replace(/'(?:\\.|[^'\\\n])*'/g, "''")
    .replace(/"(?:\\.|[^"\\\n])*"/g, '""')
}

test("every DOM reach in the built output goes through env.js", async () => {
  const offenders = []
  for (const { file, code } of await distSources()) {
    if (file.endsWith("env.js")) continue // env.js is the guard itself
    const lines = stripStrings(code).split("\n")
    lines.forEach((line, i) => {
      if (/(^|[^.\w])(document|window)\s*\./.test(line)) {
        offenders.push(`${path.basename(file)}:${i + 1}: ${line.trim()}`)
      }
    })
  }
  assert.deepEqual(offenders, [], "these lines dereference a DOM global without a guard")
})

test("a jsdom that is installed and does not load is not reported as missing", async () => {
  // What node 18 does with jsdom 29: the package is there, and evaluating it throws.
  const hooks = `
    export async function resolve(specifier, context, next) {
      return specifier === "jsdom" ? { url: "stub:jsdom", shortCircuit: true } : next(specifier, context)
    }
    export async function load(url, context, next) {
      if (url !== "stub:jsdom") return next(url, context)
      return { format: "module", shortCircuit: true, source: "throw new Error('needs another node')" }
    }`
  const probe = [
    "const { register } = await import('node:module')",
    `register('data:text/javascript,' + encodeURIComponent(${JSON.stringify(hooks)}))`,
    "const { renderScoreToSvgString } = await import('@miadi/orpheus-abcjs')",
    "await renderScoreToSvgString('X:1\\nT:t\\nM:4/4\\nK:C\\nC|').catch((e) => console.log(e.name + ' ' + e.message))",
  ].join("\n")
  const { stdout } = await run(process.execPath, ["--input-type=module", "-e", probe], { cwd: packageDir })

  assert.match(stdout, /^MissingDomError .*does not load on this version of node \(v\d+/)
  assert.match(stdout, /needs another node/)
  assert.doesNotMatch(stdout, /install the optional/)
})
