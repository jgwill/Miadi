// node --test scripts/ops/miadi-watchdog.test.mjs — jgwill/Miadi#1021
//
// The watchdog runs as it does in service, against a stub server on a free port.
// `systemctl` and `logger` are stubs that write down what they were asked. Its
// waits are shortened by the settings it reads, so no case takes minutes.
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { createServer } from "node:http"
import { tmpdir, userInfo } from "node:os"
import { dirname, join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

const HERE = dirname(fileURLToPath(import.meta.url))
const WATCHDOG = join(HERE, "miadi-watchdog.sh")
const read = (path) => (existsSync(path) ? readFileSync(path, "utf8") : "")
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function run(command, args, env, input = "") {
  return new Promise((resolve) => {
    const started = Date.now()
    const child = spawn(command, args, { env })
    let output = ""
    child.stdout.on("data", (d) => (output += d))
    child.stderr.on("data", (d) => (output += d))
    child.stdin.end(input)
    child.on("close", (code) => resolve({ code, output, seconds: (Date.now() - started) / 1000 }))
  })
}

/** A host of its own: mode file, lock, log, stub commands, and a server the case drives. */
async function host(t, { mode = "prod", answer = (_, res) => res.end("{}"), up = true, onRestart = () => {} } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "miadi-watchdog-"))
  const bin = join(dir, "bin")
  mkdirSync(bin)
  const lock = join(dir, "lock", "server-switch.lock")
  const stub = (name, body) => {
    writeFileSync(join(bin, name), `#!/bin/bash\n${body}\n`)
    chmodSync(join(bin, name), 0o755)
  }

  const site = { answer, requests: 0 }
  const server = createServer((req, res) => {
    site.requests += 1
    site.answer(req, res)
  })
  const listen = (port) => new Promise((resolve, reject) => server.once("error", reject).listen(port, "127.0.0.1", resolve))
  await listen(0)
  const { port } = server.address()
  const stop = () =>
    new Promise((resolve) => {
      server.close(resolve)
      server.closeAllConnections()
    })
  site.start = () => listen(port)
  if (!up) await stop()

  // What systemd would do on a restart is what the case says it does.
  const control = createServer(async (_, res) => {
    await onRestart(site)
    res.end()
  })
  await new Promise((resolve) => control.listen(0, "127.0.0.1", resolve))

  stub(
    "systemctl",
    `held=free; [[ -e "$MIADI_SERVER_LOCK" ]] && ! flock -n "$MIADI_SERVER_LOCK" true && held=held
     echo "$* lock=$held next=$(cat "\${STUB_PROJECT:-/nowhere}/.next/BUILD_ID" 2>/dev/null)" >> ${dir}/systemctl.log
     case " $* " in *" restart "*|*" start "*) curl -s http://127.0.0.1:${control.address().port}/ ;; esac; exit 0`,
  )
  stub("logger", `cat >> ${dir}/journal.log`)
  // sudo -n -u someone NAME=value command → the command, as this account
  stub("sudo", `while [[ "$1" == -* ]]; do [[ "$1" == -u ]] && shift; shift; done; exec env "$@"`)
  writeFileSync(join(dir, "mode"), `${mode}\n`)

  t.after(() => {
    control.close()
    control.closeAllConnections()
    server.close()
    server.closeAllConnections()
    rmSync(dir, { recursive: true, force: true })
  })
  const env = {
    PATH: `${bin}:${process.env.PATH}`,
    HOME: dir,
    MIADI_USER: userInfo().username,
    MIADI_PORT: String(port),
    MIADI_MODE_FILE: join(dir, "mode"),
    MIADI_SERVER_LOCK: lock,
    MIADI_BUILD_LOCK: join(dir, "lock", "next-build.lock"),
    MIADI_WATCHDOG_LOG: join(dir, "watchdog.log"),
    MIADI_WATCHDOG_FIRST_WAIT: "1",
    MIADI_WATCHDOG_STOPPED_AFTER: "3",
    MIADI_WATCHDOG_DOWN_AFTER: "7",
    MIADI_WATCHDOG_READY_WAIT: "4",
  }
  return {
    dir, bin, stub, site, env, lock,
    watch: (...args) => run("bash", [WATCHDOG, ...args], env),
    log: () => read(env.MIADI_WATCHDOG_LOG),
    journal: () => read(join(dir, "journal.log")),
    asked: () => read(join(dir, "systemctl.log")).trim().split("\n").filter(Boolean),
  }
}
const words = (log) => [...log.matchAll(/\[([A-Z]+)\]/g)].map((m) => m[1])
const never = () => {}

test("an answer ends the run, and the log says how fast it was", async (t) => {
  const h = await host(t)
  const { code } = await h.watch()
  assert.equal(code, 0)
  assert.match(h.log(), /^\S+ \S+ \[OK\] Miadi healthy \(\d+\.\d+s\)\n$/)
  assert.deepEqual(h.asked(), [])
})

test("slow then fast: a server that is late for every request is heard, and not restarted", async (t) => {
  const h = await host(t, { answer: (_, res) => setTimeout(() => res.end("{}"), 3000) })
  await h.watch()
  assert.deepEqual(words(h.log()), ["SLOW"])
  assert.deepEqual(h.asked(), [])
})

test("silent: restarted when the whole wait has passed, not before, and the reason is in the server's journal", async (t) => {
  const h = await host(t, { answer: never, onRestart: (site) => (site.answer = (_, res) => res.end("{}")) })
  const { seconds } = await h.watch()
  assert.ok(seconds >= 6.5, `${seconds}s`)
  assert.deepEqual(words(h.log()), ["RESTART", "RECOVERED"])
  assert.match(h.asked().join(), /--user restart miadi-server lock=held/)
  assert.match(h.journal(), /MESSAGE=\[RESTART\] the watchdog restarts miadi-server: no answer from :\d+ for \d+s \(load /)
  assert.match(h.journal(), /USER_UNIT=miadi-server\.service/)
})

test("stopped: restarted, and a server that takes its time to come back is recovered, not critical", async (t) => {
  const h = await host(t, { up: false, onRestart: (site) => void setTimeout(site.start, 2000) })
  await h.watch()
  assert.deepEqual(words(h.log()), ["RESTART", "RECOVERED"])
  assert.match(h.log(), /nobody listened on :\d+ for \d+s/)
  assert.equal(h.asked().length, 1)
})

test("a server that does not come back is critical, once the wait is over", async (t) => {
  const h = await host(t, { up: false })
  const { seconds } = await h.watch()
  assert.ok(seconds >= 6.5, `${seconds}s`)
  assert.deepEqual(words(h.log()), ["RESTART", "CRITICAL"])
  assert.match(h.journal(), /PRIORITY=3/)
})

test("a server away for a moment, as when a person restarts it, is left alone", async (t) => {
  const h = await host(t, { up: false })
  const watched = h.watch()
  await pause(1000)
  await h.site.start()
  await watched
  assert.deepEqual(words(h.log()), ["SLOW"])
  assert.deepEqual(h.asked(), [])
})

test("a server that answers only errors is restarted", async (t) => {
  const h = await host(t, {
    answer: (_, res) => ((res.statusCode = 500), res.end()),
    onRestart: (site) => (site.answer = (_, res) => res.end("{}")),
  })
  await h.watch()
  assert.deepEqual(words(h.log()), ["RESTART", "RECOVERED"])
  assert.match(h.log(), /the last one was HTTP 500/)
})

test("a server that drops every connection is asked about once a second, then restarted", async (t) => {
  const h = await host(t, { answer: (req) => req.socket.destroy(), onRestart: (site) => (site.answer = (_, res) => res.end("{}")) })
  await h.watch()
  assert.deepEqual(words(h.log()), ["RESTART", "RECOVERED"])
  assert.ok(h.site.requests <= 12, `${h.site.requests} requests`)
})

for (const mode of ["dev", ""]) {
  test(`mode ${mode || "not written"}: it writes what it saw and restarts nothing`, async (t) => {
    const h = await host(t, { mode, up: false })
    await h.watch()
    assert.deepEqual(words(h.log()), ["SEEN"])
    assert.match(h.log(), new RegExp(`nothing restarted, the mode is ${mode || "unknown"}`))
    assert.deepEqual(h.asked(), [])
  })
}

test("a swap in progress: the server is left alone and the log names who holds it", async (t) => {
  const h = await host(t, { up: false })
  // It holds the lock until its input closes.
  const swap = spawn("bash", ["-c", `source ${HERE}/miadi-server-lock.sh; miadi_server_lock_acquire a-swap; read -r _`], { env: h.env })
  t.after(() => swap.kill())
  while (!read(h.lock)) await pause(50)
  await h.watch()
  assert.deepEqual(words(h.log()), ["HELD"])
  assert.match(h.log(), /being switched by a-swap \(/)
  assert.deepEqual(h.asked(), [])
})

test("a swap that ended just before the watchdog took the lock left a server that answers: no restart", async (t) => {
  let h
  h = await host(t, { answer: (_, res) => ((res.statusCode = existsSync(h.lock) ? 200 : 500), res.end("{}")) })
  await h.watch()
  assert.deepEqual(words(h.log()), ["SLOW"])
  assert.deepEqual(h.asked(), [])
})

test("a curl that does not run says nothing about the server: no restart", async (t) => {
  const h = await host(t, { up: false })
  h.stub("curl", "exit 127")
  await h.watch()
  assert.deepEqual(words(h.log()), ["SEEN"])
  assert.deepEqual(h.asked(), [])
})

test("--look says what a run would do, and writes and restarts nothing", async (t) => {
  const h = await host(t, { up: false })
  const { output } = await h.watch("--look")
  assert.match(output, /\[RESTART\] would restart miadi-server: nobody listened/)
  assert.equal(h.log() + h.journal(), "")
  assert.deepEqual(h.asked(), [])
})

test("the installed file finds the lock and the mode where the sourced helpers put them", async (t) => {
  const text = read(WATCHDOG)
  const h = await host(t)
  const helpers = `source ${HERE}/miadi-server-lock.sh; echo "$MIADI_SERVER_LOCK"; source ${HERE}/miadi-paths.sh; echo "$MIADI_MODE_FILE"`
  const { output } = await run("bash", ["-c", helpers], { PATH: "/usr/bin:/bin", HOME: h.dir, MIADI_ETC: h.dir })
  const [lock, mode] = output.trim().split("\n")
  assert.ok(text.includes(`LOCK="\${MIADI_SERVER_LOCK:-${lock}}"`), lock)
  assert.equal(mode, join(h.dir, "mode"))
  const { MIADI_MODE_FILE: _, ...env } = h.env
  h.site.answer = never
  writeFileSync(join(h.dir, "mode"), "from-the-prefix")
  await run("bash", [WATCHDOG], { ...env, MIADI_ETC: h.dir })
  assert.match(h.log(), /the mode is from-the-prefix/)
})

test("miadi-refresh.sh holds the lock from its stop to its start, with the new build in place", async (t) => {
  const h = await host(t)
  const project = join(h.dir, "project")
  mkdirSync(join(project, ".next"), { recursive: true })
  mkdirSync(join(project, "packages"))
  writeFileSync(join(project, ".next", "BUILD_ID"), "old")
  h.stub("pnpm", `[[ "$1" == build ]] && mkdir -p "$MIADI_NEXT_DIST_DIR" && printf new > "$MIADI_NEXT_DIST_DIR/BUILD_ID"; exit 0`)
  const { code, output } = await run("bash", [join(HERE, "miadi-refresh.sh"), "--in-place", "--no-update", "--build", "--project-dir", project], { ...h.env, STUB_PROJECT: project })
  assert.equal(code, 0, output)
  assert.deepEqual(h.asked(), ["--user stop miadi-server lock=held next=old", "--user start miadi-server lock=held next=new"])
  // Free again once the script has ended.
  assert.equal((await run("flock", ["-n", h.lock, "true"], h.env)).code, 0)
})

test("miadi-mode.sh dev holds the lock while it changes the mode and restarts the server", async (t) => {
  const h = await host(t)
  const { code, output } = await run("bash", [join(HERE, "miadi-mode.sh"), "dev"], h.env)
  assert.equal(code, 0, output)
  assert.equal(read(h.env.MIADI_MODE_FILE).trim(), "dev")
  assert.deepEqual(h.asked().slice(0, 2).map((line) => line.replace(/ next=$/, "")), ["--user stop miadi-server lock=held", "--user start miadi-server lock=held"])
})

test("the install keeps the present script beside the new one, and goes back to it byte for byte", async (t) => {
  const h = await host(t)
  const dest = join(h.dir, "etc")
  mkdirSync(dest)
  const present = join(dest, "miadi-watchdog.sh")
  const previous = join(dest, "miadi-watchdog.previous.sh")
  const install = (command) => run("bash", [join(HERE, "miadi-watchdog-install.sh"), command, "--dest", dest], h.env)
  const first = read(join(HERE, "etc", "miadi-watchdog.legacy-jgwill-260601.sh"))
  assert.ok(first)
  writeFileSync(present, first)

  assert.equal((await install("back")).code, 1, "nothing is kept yet")
  assert.equal(read(present), first)

  assert.equal((await install("install")).code, 0)
  assert.equal(read(present), read(WATCHDOG))
  assert.equal(read(previous), first)
  assert.match((await install("status")).output, /the version of this checkout/)

  // A second install must not replace the kept script with the new one.
  assert.match((await install("install")).output, /already in service/)
  assert.equal(read(previous), first)

  assert.equal((await install("back")).code, 0)
  assert.equal(read(present), first)
  assert.match((await install("status")).output, /the previous script/)
})
