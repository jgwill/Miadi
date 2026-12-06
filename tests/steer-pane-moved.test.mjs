// A tmux pane number names a pane only within one account's server, and tmux gives a number again
// after it restarts. The cockpit names the session the person chose (`expect_session`), and the steer
// route types nothing, not even a preview, unless the pane's own tmux says it sits there now.
// Reported 2026-12-04 by Guillaume: the composer of the `backup` pane steered another session.
import { test, before } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, writeFileSync, chmodSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({ stubs: { "@/lib/tracer": "tracer.mjs", "@/lib/stc/steering": "stc-steering.mjs" } })

const WRITER = "test-writer-token-jgwill-miadi-607-writer00"
let tide
const dir = mkdtempSync(join(tmpdir(), "steer-pane-moved-"))
function fakeTmux(answer) {
  const bin = join(dir, `tmux-${answer || "none"}`)
  writeFileSync(bin, answer ? `#!/bin/sh\necho ${answer}\n` : "#!/bin/sh\nexit 1\n")
  chmodSync(bin, 0o755)
  return bin
}
function request(body) {
  return new Request("http://localhost:3335/api/tide/steer", {
    method: "POST",
    headers: { host: "localhost:3335", "content-type": "application/json", authorization: `Bearer ${WRITER}` },
    body: JSON.stringify(body),
  })
}

before(async () => {
  process.env.NODE_ENV = "development"
  process.env.MIADI_GATE_TRUST_LOOPBACK_HOST = "1"
  process.env.MIADI_API_TOKEN_WRITER = WRITER
  delete process.env.MIADI_STEER_DEV_BYPASS
  tide = await importRoute("app/api/tide/steer/route.ts")
})

test("tide/steer: a pane now in another session is refused with 409, nothing typed", async () => {
  process.env.TIDE_TMUX_BIN = fakeTmux("kherix-hermenia")
  const res = await tide.POST(request({ pane: "12", message: "hello", preview: true, expect_session: "backup" }))
  assert.equal(res.status, 409)
  const data = await res.json()
  assert.equal(data.code, "pane_moved")
  assert.equal(data.current_session, "kherix-hermenia")
  assert.match(data.error, /Nothing was typed: pane %12 is now in session kherix-hermenia, not backup/)
})

test("tide/steer: a pane that is gone is refused with 409", async () => {
  process.env.TIDE_TMUX_BIN = fakeTmux("")
  const res = await tide.POST(request({ pane: "12", key: "Enter", expect_session: "backup" }))
  assert.equal(res.status, 409)
  assert.equal((await res.json()).current_session, null)
})

test("tide/steer: the pane still in the chosen session goes on to the preview", async () => {
  process.env.TIDE_TMUX_BIN = fakeTmux("backup")
  const res = await tide.POST(request({ pane: "12", message: "hello", preview: true, expect_session: "backup" }))
  assert.equal(res.status, 200)
  assert.equal((await res.json()).mode, "preview")
})
