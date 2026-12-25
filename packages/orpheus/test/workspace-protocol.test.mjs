import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { promisify } from 'node:util'

const run = promisify(execFile)

/**
 * `workspace:*` must never reach the registry.
 *
 * These four packages depend on each other with pnpm's workspace protocol, and
 * that string is meaningless to a consumer: npm rejects it outright with
 * `Unsupported URL Type "workspace:"`, so an install of the umbrella fails
 * before a single file is written. The protocol is resolved to a concrete
 * version at pack time — by pnpm. `npm publish` copies it through untouched.
 *
 * That difference has already shipped a broken release: 0.3.0 went out via
 * `npm publish` and three of the four packages carried `workspace:*` into their
 * published manifests. Nothing in the repository noticed, because every test
 * ran against the worktree, where the protocol resolves fine.
 *
 * This test packs each package the way a release does and reads the manifest
 * that would actually reach a consumer. It is the only assertion in the suite
 * that inspects the *artifact* rather than the source, which is precisely why
 * it exists — the artifact is the part a consumer receives.
 */

/**
 * Every package the umbrella can drag onto a consumer's disk. `orpheus-atelier`
 * and `orpheus-measure` joined in 0.4.0, and `orpheus-measure` depends on
 * `orpheus-atelier` with the same protocol — so the failure this test exists for
 * is now reachable one hop away from the umbrella as well as directly under it.
 */
const PACKAGES = ['orpheus-core', 'orpheus-abcjs', 'orpheus-react', 'orpheus-atelier', 'orpheus-measure', 'orpheus']

/** The siblings the umbrella pins, and must pin at the versions on disk here. */
const SIBLINGS = ['orpheus-core', 'orpheus-abcjs', 'orpheus-react', 'orpheus-atelier', 'orpheus-measure']
const PACKAGES_DIR = new URL('../../', import.meta.url).pathname
const DEP_FIELDS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']

/** Every dependency entry of a manifest, flattened to `field/name -> range`. */
function everyDependency(manifest) {
  const entries = []
  for (const field of DEP_FIELDS) {
    for (const [name, range] of Object.entries(manifest[field] ?? {})) {
      entries.push({ where: `${field}.${name}`, range })
    }
  }
  return entries
}

for (const pkg of PACKAGES) {
  test(`the tarball a consumer receives carries no workspace protocol — ${pkg}`, async (t) => {
    const dest = await mkdtemp(join(tmpdir(), `orpheus-pack-${pkg}-`))
    t.after(() => rm(dest, { recursive: true, force: true }))

    // pnpm, not npm: this is the whole subject of the test. If the release
    // process ever changes to a tool that does not resolve the protocol, the
    // assertion below is what says so.
    await run('pnpm', ['pack', '--pack-destination', dest], {
      cwd: join(PACKAGES_DIR, pkg),
      maxBuffer: 32 * 1024 * 1024,
    })

    const [tarball] = (await readdir(dest)).filter((f) => f.endsWith('.tgz'))
    assert.ok(tarball, `pnpm pack wrote no tarball for ${pkg}`)

    const { stdout } = await run('tar', ['-xzOf', join(dest, tarball), 'package/package.json'], {
      maxBuffer: 32 * 1024 * 1024,
    })
    const manifest = JSON.parse(stdout)

    assert.equal(manifest.name, `@miadi/${pkg === 'orpheus' ? 'orpheus' : pkg}`)

    for (const { where, range } of everyDependency(manifest)) {
      assert.ok(
        !String(range).startsWith('workspace:'),
        `${manifest.name} would publish ${where} as "${range}" — npm cannot install that`,
      )
    }

    // Resolution is not merely "not workspace:" — a sibling must land on a real
    // version. An empty or wildcard range would satisfy the check above and
    // still give a consumer a package set that cannot be reasoned about.
    for (const { where, range } of everyDependency(manifest)) {
      if (!where.includes('@miadi/')) continue
      assert.match(
        String(range),
        /^\d+\.\d+\.\d+/,
        `${manifest.name} would publish ${where} as "${range}"; expected a concrete version`,
      )
    }
  })
}

test('the sibling versions a release pins are the versions this worktree holds', async (t) => {
  const dest = await mkdtemp(join(tmpdir(), 'orpheus-pack-umbrella-'))
  t.after(() => rm(dest, { recursive: true, force: true }))

  await run('pnpm', ['pack', '--pack-destination', dest], {
    cwd: join(PACKAGES_DIR, 'orpheus'),
    maxBuffer: 32 * 1024 * 1024,
  })
  const [tarball] = (await readdir(dest)).filter((f) => f.endsWith('.tgz'))
  const { stdout } = await run('tar', ['-xzOf', join(dest, tarball), 'package/package.json'], {
    maxBuffer: 32 * 1024 * 1024,
  })
  const manifest = JSON.parse(stdout)

  // A consumer installing the umbrella must land on ONE copy of core. Two
  // instances is a duplication of state, not of bytes — loadMusicData() applied
  // to one is invisible to the other, so a cosmology swap would take effect in
  // the CLI and not in the component, silently.
  for (const sibling of SIBLINGS) {
    const local = JSON.parse(
      await run('node', ['-p', `JSON.stringify(require('${join(PACKAGES_DIR, sibling, 'package.json')}'))`])
        .then((r) => r.stdout),
    )
    assert.equal(
      manifest.dependencies[`@miadi/${sibling}`],
      local.version,
      `the umbrella would pin @miadi/${sibling}@${manifest.dependencies[`@miadi/${sibling}`]} while this worktree holds ${local.version}`,
    )
  }
})
