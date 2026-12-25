import assert from "node:assert/strict"
import { execFile } from "node:child_process"
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"
import { dirname, resolve } from "node:path"
import { test } from "node:test"

const run = promisify(execFile)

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
  assert.equal(pkg.name, "@miadi/orpheus-measure")
  assert.equal(pkg.type, "module")
  assert.equal(pkg.sideEffects, false)
  assert.equal(pkg.license, "MIT")
  assert.equal(pkg.publishConfig?.access, "public")
  assert.equal(pkg.repository?.directory, "packages/orpheus-measure")
  assert.match(pkg.repository?.url ?? "", /github\.com\/jgwill\/Miadi/)
  assert.equal(pkg.homepage, "https://www.npmjs.com/package/@miadi/orpheus-measure")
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

test("the law is the only thing this package depends on", () => {
  assert.deepEqual(
    Object.keys(pkg.dependencies ?? {}),
    ["@miadi/orpheus-atelier"],
    "the law is the only thing this package is allowed to depend on",
  )
  assert.deepEqual(pkg.peerDependencies ?? {}, {})
  assert.deepEqual(pkg.optionalDependencies ?? {}, {})
})

test("the TARBALL a consumer receives carries no workspace protocol", async (t) => {
  // `workspace:*` is CORRECT in this worktree and fatal in a tarball: npm
  // answers `Unsupported URL Type "workspace:"` and the install dies before a
  // file is written. pnpm resolves the protocol at pack time; `npm publish`
  // copies it through untouched, which is how @miadi/voice-mcp@0.3.3 shipped
  // and broke `npm i -g` for four packages.
  //
  // So the assertion cannot be made against package.json — the source is
  // supposed to say `workspace:`. It has to be made against the artefact,
  // which is the one thing a consumer actually receives. That is the same
  // reason this whole package exists: read the rendered thing, not the intent.
  const dest = await mkdtemp(join(tmpdir(), "orpheus-measure-pack-"))
  t.after(() => rm(dest, { recursive: true, force: true }))

  await run("pnpm", ["pack", "--pack-destination", dest], {
    cwd: resolve(here, ".."),
    maxBuffer: 32 * 1024 * 1024,
  })
  const [tarball] = (await readdir(dest)).filter((f) => f.endsWith(".tgz"))
  assert.ok(tarball, "pnpm pack wrote no tarball")

  const { stdout } = await run(
    "tar",
    ["-xzOf", join(dest, tarball), "package/package.json"],
    { maxBuffer: 32 * 1024 * 1024 },
  )
  const shipped = JSON.parse(stdout)
  assert.equal(shipped.name, "@miadi/orpheus-measure")

  for (const field of ["dependencies", "peerDependencies", "optionalDependencies"]) {
    for (const [name, range] of Object.entries(shipped[field] ?? {})) {
      assert.equal(
        String(range).startsWith("workspace:"),
        false,
        `${field}.${name} would reach npm as "${range}" — npm cannot install that`,
      )
      // Not merely "not workspace:". An empty or wildcard range passes the
      // check above and still hands a consumer a package set nobody can reason
      // about.
      assert.match(
        String(range),
        /\d+\.\d+\.\d+/,
        `${field}.${name} resolved to "${range}", which pins nothing`,
      )
    }
  }
})

test("the built entry points exist where the manifest says", async () => {
  for (const [, entry] of Object.entries(pkg.exports)) {
    if (typeof entry === "string") continue
    for (const target of [entry.types, entry.import]) {
      await readFile(resolve(here, "..", target), "utf8")
    }
  }
})
