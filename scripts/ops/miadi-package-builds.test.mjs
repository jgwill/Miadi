// node --test scripts/ops/miadi-package-builds.test.mjs
// The package builds of a refresh (jgwill/Miadi#1363), in throwaway checkouts. pnpm, sudo and curl are
// stand-ins on PATH that log each call: no service, no install and no real build is touched.
import { test } from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir, userInfo } from "node:os"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const OPS = dirname(fileURLToPath(import.meta.url))
const SCRIPT = join(OPS, "miadi-package-builds.mjs")
const BEFORE = new Date("2026-12-20T10:00:00Z"), BUILT = new Date("2026-12-20T11:00:00Z"), CHANGED = new Date("2026-12-21T10:00:00Z")

const put = (file, text, at) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); if (at) { utimesSync(file, at, at); utimesSync(dirname(file), at, at) } }
const read = (file) => readFileSync(file, "utf8")

// What a package's build does here: it copies its source and its siblings' dist into its own, and like
// tsc it writes even when it fails.
const BUILD = `const fs=require("fs");const p=require("./package.json");
fs.mkdirSync("dist",{recursive:true});const src=fs.readFileSync("src/index.js","utf8");
const from=Object.keys(p.dependencies??{}).filter(n=>n.startsWith("@t/")).map(n=>fs.readFileSync("../"+n.slice(3)+"/dist/index.js","utf8"));
fs.writeFileSync("dist/index.js",[src,...from].join("|"));
if(src.includes("BROKEN")){console.error("error TS2304: Cannot find name 'BROKEN'.");process.exit(2)}`

function pkg(root, name, { deps = {}, src = `${name} 1`, dist = `${name} 1`, manifest = {} } = {}) {
  const dir = join(root, "packages", name)
  put(join(dir, "package.json"), JSON.stringify({ name: `@t/${name}`, version: "1.0.0", main: "./dist/index.js", scripts: { build: "node build.cjs" }, dependencies: Object.fromEntries(Object.entries(deps).map(([n, v]) => [`@t/${n}`, v])), ...manifest }), BEFORE)
  put(join(dir, "build.cjs"), BUILD, BEFORE)
  if (src !== null) put(join(dir, "src", "index.js"), src, BEFORE)
  if (dist !== null) put(join(dir, "dist", "index.js"), dist, BUILT)
  return dir
}

function world() {
  const root = mkdtempSync(join(tmpdir(), "miadi-package-builds-"))
  const bin = join(root, "bin"), log = join(root, "calls.log")
  const stub = (name, body) => { put(join(bin, name), `#!/bin/bash\necho "${name} $*  [$PWD]" >> "${log}"\n${body}\n`); chmodSync(join(bin, name), 0o755) }
  // pnpm: \`run build\` in a package runs its script; \`install\` gives a checkout its next; \`build\` is the site's
  stub("pnpm", `case "$1" in
  run) exec node build.cjs ;;
  install) mkdir -p node_modules/next; echo '{"version":"16.0.0"}' > node_modules/next/package.json ;;
  build) mkdir -p "$MIADI_NEXT_DIST_DIR"; cat packages/*/dist/index.js > "$MIADI_NEXT_DIST_DIR/site.txt"; echo new > "$MIADI_NEXT_DIST_DIR/BUILD_ID" ;;
esac`)
  stub("sudo", "exit 0")
  stub("curl", "exit 0")
  stub("sleep", "exit 0")
  const checkout = join(root, "project")
  mkdirSync(checkout)
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, XDG_STATE_HOME: join(root, "state"), MIADI_BUILD_LOCK: join(root, "lock"), MIADI_MODE_FILE: join(root, "mode"), MIADI_PROJECT_DIR: checkout, MIADI_REFRESH_BUILD_DIR: join(root, "build"), GIT_CONFIG_GLOBAL: "/dev/null" }
  writeFileSync(env.MIADI_MODE_FILE, "prod\n")
  const node = (...args) => { const r = spawnSync("node", [SCRIPT, ...args], { env, encoding: "utf8" }); return { ...r, all: r.stdout + r.stderr } }
  const calls = () => (existsSync(log) ? read(log).trim().split("\n") : [])
  const built = () => calls().filter((c) => c.startsWith("pnpm run")).map((c) => c.match(/packages\/([^\]/]+)\]/)[1])
  return { root, checkout, env, node, calls, built, forget: () => rmSync(log, { force: true }), build: join(root, "build") }
}

test("only a package whose source is newer than its dist is built, and it is named with the reason", () => {
  const w = world()
  pkg(w.checkout, "still")
  const moved = pkg(w.checkout, "moved")
  put(join(moved, "src", "deep", "part.js"), "x", CHANGED)
  const r = w.node("--project", w.checkout)
  assert.equal(r.status, 0, r.all)
  assert.deepEqual(w.built(), ["moved"])
  assert.match(r.stdout, /@t\/moved.*src\/deep\/part\.js/)
  assert.doesNotMatch(r.stdout, /@t\/still/)

  w.forget()
  const again = w.node("--project", w.checkout)
  assert.equal(again.status, 0)
  assert.deepEqual(w.built(), [], "nothing changed, nothing is built")
  assert.match(again.stdout, /2 packages.*up to date/)
})

test("a removed source file, a changed tsconfig and a missing dist each make a package stale", () => {
  const w = world()
  const removed = pkg(w.checkout, "removed")
  put(join(removed, "src", "gone.js"), "x", BEFORE)
  put(join(removed, "dist", "gone.js"), "x", BUILT)
  rmSync(join(removed, "src", "gone.js"))
  put(join(pkg(w.checkout, "config"), "tsconfig.build.json"), "{}", CHANGED)
  pkg(w.checkout, "unbuilt", { dist: null })
  const r = w.node("--project", w.checkout)
  assert.equal(r.status, 0, r.all)
  assert.deepEqual(w.built().sort(), ["config", "removed", "unbuilt"])
  assert.match(r.stdout, /@t\/removed: src lost a file/)
  assert.equal(existsSync(join(removed, "dist", "gone.js")), false, "what the removed file had made is gone too")
})

test("a package built from a sibling that changed is built after it, and one from the registry is not its sibling", () => {
  const w = world()
  pkg(w.checkout, "a-user", { deps: { core: "workspace:*" } })
  pkg(w.checkout, "b-user-of-user", { deps: { "a-user": "workspace:^" } })
  pkg(w.checkout, "c-registry", { deps: { core: "^1.0.0" } })
  put(join(pkg(w.checkout, "core"), "src", "index.js"), "core 2", CHANGED)
  const r = w.node("--project", w.checkout)
  assert.equal(r.status, 0, r.all)
  assert.deepEqual(w.built(), ["core", "a-user", "b-user-of-user"])
  assert.equal(read(join(w.checkout, "packages/b-user-of-user/dist/index.js")), "b-user-of-user 1|a-user 1|core 2")
  assert.match(r.stdout, /@t\/a-user.*@t\/core/)
})

test("a package with no source here, no build or no dist to make is left alone", () => {
  const w = world()
  pkg(w.checkout, "no-source", { src: null, dist: null })
  pkg(w.checkout, "no-build", { dist: null, manifest: { scripts: {} } })
  pkg(w.checkout, "runs-from-src", { dist: null, manifest: { main: "./src/index.js" } })
  const r = w.node("--project", w.checkout)
  assert.equal(r.status, 0, r.all)
  assert.deepEqual(w.built(), [])
})

test("a build that fails stops there, says what it said, keeps the earlier dist, and is tried again next time", () => {
  const w = world()
  put(join(pkg(w.checkout, "core"), "src", "index.js"), "BROKEN", CHANGED)
  pkg(w.checkout, "user", { deps: { core: "workspace:*" } })
  for (const run of ["first", "second"]) {
    w.forget()
    const r = w.node("--project", w.checkout)
    assert.equal(r.status, 1, run)
    assert.match(r.stderr, /@t\/core/)
    assert.match(r.stderr, /TS2304: Cannot find name 'BROKEN'/)
    assert.deepEqual(w.built(), ["core"], "what is built from it is not built")
    assert.equal(read(join(w.checkout, "packages/core/dist/index.js")), "core 1")
  }
  put(join(w.checkout, "packages/core/src/index.js"), "core 3", CHANGED)
  assert.equal(w.node("--project", w.checkout).status, 0)
  assert.equal(read(join(w.checkout, "packages/user/dist/index.js")), "user 1|core 3")
})

test("a run cut short in the middle of a build leaves the package to be built again", () => {
  for (const dist of ["core 1", null]) {
    const w = world()
    const dir = pkg(w.checkout, "core", { dist })
    put(join(dir, "src", "index.js"), "core 2", CHANGED)
    put(join(dir, "build.cjs"), `const fs=require("fs");fs.mkdirSync("dist",{recursive:true});fs.writeFileSync("dist/index.js","half");process.kill(process.ppid,"SIGKILL")`, BEFORE)
    // the stand-in execs node, so the build's parent is the script itself
    assert.equal(w.node("--project", w.checkout).signal, "SIGKILL")
    put(join(dir, "build.cjs"), BUILD, BEFORE)
    assert.equal(w.node("--project", w.checkout).status, 0)
    assert.equal(read(join(dir, "dist/index.js")), "core 2")
  }
})

// ---------- the refresh around it ----------

function refreshWorld() {
  const w = world()
  const git = (...a) => { const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd: w.checkout, env: w.env, encoding: "utf8" }); assert.equal(r.status, 0, r.stderr) }
  put(join(w.checkout, ".gitignore"), "dist/\nnode_modules/\n.next*\n.env*\n")
  put(join(w.checkout, "pnpm-workspace.yaml"), "packages: ['packages/*']\n")
  put(join(w.checkout, ".env"), "")
  put(join(w.checkout, ".next", "BUILD_ID"), "live\n")
  pkg(w.checkout, "core")
  pkg(w.checkout, "user", { deps: { core: "workspace:*" } })
  git("init", "-q", "-b", "main")
  git("add", "-A")
  git("commit", "-q", "-m", "one")
  w.commit = (text) => { put(join(w.checkout, "packages/core/src/index.js"), text); git("commit", "-q", "-am", text) }
  w.refresh = (...args) => { w.forget(); const r = spawnSync("bash", [join(OPS, "miadi-refresh.sh"), "--no-update", "--user", userInfo().username, ...args], { env: w.env, encoding: "utf8" }); return { ...r, all: r.stdout + r.stderr } }
  return w
}
const live = (w) => read(join(w.checkout, ".next/BUILD_ID")).trim()

test("a refresh after a merge builds the changed package first, and the site ships it", () => {
  const w = refreshWorld()
  w.commit("core 2")
  const r = w.refresh()
  assert.equal(r.status, 0, r.all)
  const order = w.calls().filter((c) => /^pnpm (run )?build/.test(c)).map((c) => c.replace(/ +\[.*\/([^/]+)\]/, " $1"))
  assert.deepEqual(order, ["pnpm run build core", "pnpm run build user", "pnpm build build"])
  assert.match(read(join(w.checkout, ".next/site.txt")), /core 2/)
  assert.equal(live(w), "new")
  assert.equal(read(join(w.checkout, "packages/core/dist/index.js")), "core 2", "what runs from the project folder has it too")

  const again = w.refresh()
  assert.equal(again.status, 0, again.all)
  assert.deepEqual(w.built(), [], "a second refresh builds no package")
})

test("a package that does not build stops the refresh with the site untouched", () => {
  const w = refreshWorld()
  assert.equal(w.refresh().status, 0)
  writeFileSync(join(w.checkout, ".next/BUILD_ID"), "live\n")
  const before = read(join(w.checkout, "packages/core/dist/index.js"))
  w.commit("BROKEN")
  const r = w.refresh()
  assert.notEqual(r.status, 0)
  assert.match(r.all, /@t\/core/)
  assert.equal(w.calls().some((c) => c.startsWith("pnpm build")), false, "the site's build does not start")
  assert.equal(w.calls().some((c) => /^sudo .*systemctl/.test(c)), false, "no service is stopped or started")
  assert.equal(live(w), "live")
  assert.equal(read(join(w.checkout, "packages/core/dist/index.js")), before)
  assert.equal(read(w.env.MIADI_MODE_FILE), "prod\n")
})

test("uncommitted source is not what a build checkout's package is built from", () => {
  const w = refreshWorld()
  w.commit("core 2")
  put(join(w.checkout, "packages/core/src/index.js"), "not committed")
  put(join(w.checkout, "packages/core/dist/index.js"), "not committed")
  const r = w.refresh()
  assert.equal(r.status, 0, r.all)
  assert.doesNotMatch(read(join(w.checkout, ".next/site.txt")), /not committed/)
})

test("--in-place builds the packages in the project folder, and --no-build builds none", () => {
  const w = refreshWorld()
  w.commit("core 2")
  assert.equal(w.refresh("--no-build").status, 0)
  assert.deepEqual(w.built(), [])
  const r = w.refresh("--in-place")
  assert.equal(r.status, 0, r.all)
  assert.deepEqual(w.built(), ["core", "user"])
  assert.equal(read(join(w.checkout, "packages/core/dist/index.js")), "core 2")
  assert.equal(existsSync(w.build), false)
})
