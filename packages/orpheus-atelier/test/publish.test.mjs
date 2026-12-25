import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"
import { dirname, resolve } from "node:path"
import { test } from "node:test"

/**
 * What has to be true before `pnpm publish` can succeed at all.
 *
 * Two of these are not style. `@miadi/ava8@0.1.0` never published because of
 * one string in its README: the Cloudflare WAF in front of the registry matches
 * a path-traversal signature in the plaintext README sent in the publish body,
 * and returns a bare 403 that names nothing. And a relative markdown link 404s
 * on the package page, because the repository behind it is private.
 *
 * The whole of that diagnosis is encoded here so nobody has to rediscover it.
 */

const require = createRequire(import.meta.url)
const pkg = require("../package.json")
const here = dirname(fileURLToPath(import.meta.url))
const readReadme = () => readFile(resolve(here, "..", "README.md"), "utf8")

test("the README carries no path-traversal string", async () => {
  const readme = await readReadme()
  for (const needle of ["etc/pass" + "wd", "../../../"]) {
    assert.equal(
      readme.includes(needle),
      false,
      `this kind of string cost @miadi/ava8@0.1.0 its publish, with a 403 that named nothing`,
    )
  }
})

test("the README carries no relative markdown link", async () => {
  const readme = await readReadme()
  const relative = [...readme.matchAll(/\]\(([^)]+)\)/g)]
    .map((m) => m[1])
    .filter((href) => !/^(https?:|mailto:|#)/.test(href))
  assert.deepEqual(relative, [], "a relative link 404s on the package page; the repo is private")
})

test("the manifest carries the metadata the house asserts", () => {
  assert.equal(pkg.name, "@miadi/orpheus-atelier")
  assert.equal(pkg.type, "module")
  assert.equal(pkg.sideEffects, false)
  assert.equal(pkg.license, "MIT")
  assert.equal(pkg.publishConfig?.access, "public")
  assert.equal(pkg.repository?.directory, "packages/orpheus-atelier")
  assert.match(pkg.repository?.url ?? "", /github\.com\/jgwill\/Miadi/)
  assert.equal(pkg.homepage, "https://www.npmjs.com/package/@miadi/orpheus-atelier")
  assert.match(pkg.engines?.node ?? "", /^>=/)
  assert.ok(Array.isArray(pkg.files) && pkg.files.includes("dist"))
})

test("every export names its types first, and package.json is reachable", () => {
  for (const [subpath, entry] of Object.entries(pkg.exports)) {
    if (subpath === "./package.json") continue
    const keys = Object.keys(entry)
    assert.equal(keys[0], "types", `${subpath} must resolve types before import`)
    assert.ok(entry.import, `${subpath} has no import condition`)
  }
  assert.equal(pkg.exports["./package.json"], "./package.json")
})

test("no dependency range survives as a workspace protocol", () => {
  // The failure this prevents shipped once: @miadi/voice-mcp@0.3.3 published
  // literal `workspace:*` through `npm publish`, and `npm i -g` broke for four
  // packages. This package has no dependencies at all, and that is asserted so
  // adding one is a deliberate act with a test to update.
  const all = {
    ...(pkg.dependencies ?? {}),
    ...(pkg.peerDependencies ?? {}),
    ...(pkg.optionalDependencies ?? {}),
  }
  for (const [name, range] of Object.entries(all)) {
    assert.equal(
      String(range).startsWith("workspace:"),
      false,
      `${name} would publish a workspace range`,
    )
  }
  assert.deepEqual(pkg.dependencies ?? {}, {}, "this package is meant to stay dependency-free")
})

test("the built entry points exist where the manifest says", async () => {
  for (const [, entry] of Object.entries(pkg.exports)) {
    if (typeof entry === "string") continue
    for (const target of [entry.types, entry.import]) {
      await readFile(resolve(here, "..", target), "utf8")
    }
  }
})
