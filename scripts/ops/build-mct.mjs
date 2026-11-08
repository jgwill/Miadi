#!/usr/bin/env node
// The cockpit starts a session on a team through `mct new --json` from this checkout
// (resolveMct in @miadi/tide), and packages/chronicle-tui/dist is not in git, so a build of the app
// builds it too (jgwill/Miadi#936). It is built aside and swapped in, because the service is running
// the one that is there. A failure is said, never stops the app's build, and leaves the last dist.
import { spawnSync } from "node:child_process"
import { existsSync, renameSync, rmSync } from "node:fs"
import { fileURLToPath } from "node:url"

const pkg = fileURLToPath(new URL("../../packages/chronicle-tui/", import.meta.url))
const tsc = fileURLToPath(new URL("../../node_modules/.bin/tsc", import.meta.url))
const aside = `${pkg}dist.building`
const old = `${pkg}dist.old`
const dist = `${pkg}dist`

rmSync(aside, { recursive: true, force: true })
const built = spawnSync(tsc, ["-p", "tsconfig.build.json", "--outDir", "dist.building"], { cwd: pkg, stdio: "inherit" })
if (built.status !== 0 || !existsSync(`${aside}/mct.js`)) {
  rmSync(aside, { recursive: true, force: true })
  console.warn(`[build-mct] @miadi/chronicle-tui did not build (exit ${built.status}); the New session tab keeps the last dist`)
} else {
  rmSync(old, { recursive: true, force: true })
  if (existsSync(dist)) renameSync(dist, old)
  renameSync(aside, dist)
  rmSync(old, { recursive: true, force: true })
}
