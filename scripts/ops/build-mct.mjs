#!/usr/bin/env node
// The cockpit starts a session on a team through `mct new --json` from this checkout
// (resolveMct in @miadi/tide), and packages/chronicle-tui/dist is not in git, so a build of the app
// builds it too (jgwill/Miadi#936). A failure here is said and never stops the app's build: the
// New session tab then answers from the last dist, or names what is missing.
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"

const pkg = fileURLToPath(new URL("../../packages/chronicle-tui", import.meta.url))
const built = spawnSync("npm", ["run", "-s", "build"], { cwd: pkg, stdio: "inherit" })
if (built.status !== 0) console.warn(`[build-mct] @miadi/chronicle-tui did not build (exit ${built.status}); the New session tab keeps the last dist`)
