import assert from "node:assert/strict"
import test from "node:test"

import { JSDOM } from "jsdom"

import { AbcjsLoadError, defaultAbcjsCdnUrl, getDefaultAbcjsSource, loadAbcjs, resetAbcjsCache, setDefaultAbcjsSource } from "../dist/index.js"
import { createFakeAbcjs } from "./helpers/fake-abcjs.mjs"

const dom = new JSDOM("<!doctype html><html><body></body></html>")
globalThis.window = dom.window
globalThis.document = dom.window.document

const head = dom.window.document.head
const realAppendChild = head.appendChild.bind(head)

/** How many <script> tags the loader actually injected. */
let appended = 0
/** What the "network" does when a script is appended. */
let outcome = { kind: "load", module: null }

head.appendChild = (node) => {
  appended += 1
  realAppendChild(node)
  queueMicrotask(() => {
    if (outcome.kind === "load") {
      dom.window.ABCJS = outcome.module
      node.dispatchEvent(new dom.window.Event("load"))
    } else {
      node.dispatchEvent(new dom.window.Event("error"))
    }
  })
  return node
}

function freshCdnEnv() {
  resetAbcjsCache()
  delete dom.window.ABCJS
  appended = 0
}

test("two concurrent loads of the same CDN source inject one <script> and share one module", async () => {
  const fake = createFakeAbcjs()
  freshCdnEnv()
  outcome = { kind: "load", module: fake }

  const url = "https://example.test/abcjs-concurrent.js"
  const [first, second] = await Promise.all([
    loadAbcjs({ strategy: "cdn", url }),
    loadAbcjs({ strategy: "cdn", url }),
  ])

  assert.equal(appended, 1, "the second concurrent call must join the in-flight load, not start another")
  assert.equal(first, second)
  assert.equal(first, fake)

  const third = await loadAbcjs({ strategy: "cdn", url })
  assert.equal(appended, 1, "a later call is served from the settled cache")
  assert.equal(third, fake)
})

test("a rejected load carries its strategy and does not poison the cache", async () => {
  freshCdnEnv()
  outcome = { kind: "error" }

  const url = "https://example.test/abcjs-flaky.js"
  const failed = await Promise.all([
    loadAbcjs({ strategy: "cdn", url }).catch((err) => err),
    loadAbcjs({ strategy: "cdn", url }).catch((err) => err),
  ])

  assert.equal(appended, 1, "both callers shared the one failing load")
  for (const err of failed) {
    assert.ok(err instanceof AbcjsLoadError, `expected AbcjsLoadError, got ${err}`)
    assert.equal(err.strategy, "cdn")
    assert.match(err.message, /abcjs-flaky\.js/)
  }

  // The retry: the same source, now succeeding, must be attempted again.
  const fake = createFakeAbcjs()
  outcome = { kind: "load", module: fake }
  const recovered = await loadAbcjs({ strategy: "cdn", url })
  assert.equal(appended, 2, "a rejected load must be evicted so a later call retries")
  assert.equal(recovered, fake)
})

test("a CDN load short-circuits when window.ABCJS is already there", async () => {
  const fake = createFakeAbcjs()
  freshCdnEnv()
  dom.window.ABCJS = fake

  const loaded = await loadAbcjs({ strategy: "cdn", url: "https://example.test/never-fetched.js" })
  assert.equal(appended, 0)
  assert.equal(loaded, fake)
})

test("the default CDN url carries the pinned version, not the prototype's 6.2.2", () => {
  assert.match(defaultAbcjsCdnUrl, /^https:\/\/cdn\.jsdelivr\.net\/npm\/abcjs@6\.6\.4\/dist\/abcjs-basic-min\.js$/)
})

test("strategy:'global' reads window.ABCJS and reports itself when it is missing", async () => {
  resetAbcjsCache()
  const fake = createFakeAbcjs()
  dom.window.ABCJS = fake
  assert.equal(await loadAbcjs({ strategy: "global" }), fake)

  resetAbcjsCache()
  delete dom.window.ABCJS
  const err = await loadAbcjs({ strategy: "global" }).catch((e) => e)
  assert.ok(err instanceof AbcjsLoadError)
  assert.equal(err.strategy, "global")
})

test("strategy:'inject' hands back the very object it was given, once per object", async () => {
  resetAbcjsCache()
  const fake = createFakeAbcjs()
  const [a, b] = await Promise.all([
    loadAbcjs({ strategy: "inject", abcjs: fake }),
    loadAbcjs({ strategy: "inject", abcjs: fake }),
  ])
  assert.equal(a, fake)
  assert.equal(b, fake)

  const other = createFakeAbcjs()
  assert.equal(await loadAbcjs({ strategy: "inject", abcjs: other }), other, "a different object is a different cache entry")

  const err = await loadAbcjs({ strategy: "inject", abcjs: { nope: true } }).catch((e) => e)
  assert.ok(err instanceof AbcjsLoadError)
  assert.equal(err.strategy, "inject")
})

test("strategy:'module' imports the pinned npm abcjs and yields a real renderer", async () => {
  resetAbcjsCache()
  const abcjs = await loadAbcjs({ strategy: "module" })
  assert.equal(typeof abcjs.renderAbc, "function")
  assert.equal(typeof abcjs.synth.CreateSynth, "function")
  assert.equal(typeof abcjs.synth.getMidiFile, "function")

  const again = await loadAbcjs({ strategy: "module" })
  assert.equal(again, abcjs, "the module load is cached like every other strategy")
})

test("setDefaultAbcjsSource changes what an argument-less load means", async () => {
  resetAbcjsCache()
  assert.deepEqual(getDefaultAbcjsSource(), { strategy: "module" })

  const fake = createFakeAbcjs()
  setDefaultAbcjsSource({ strategy: "inject", abcjs: fake })
  assert.equal(await loadAbcjs(), fake)

  setDefaultAbcjsSource({ strategy: "module" })
  const abcjs = await loadAbcjs()
  assert.notEqual(abcjs, fake)
  assert.equal(typeof abcjs.renderAbc, "function")
})
