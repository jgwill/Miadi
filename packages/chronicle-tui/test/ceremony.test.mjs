/**
 * `mct new … --ceremony <id>` (jgwill/Miadi#1124): the launch names the ceremony, Miadi says whether a session of
 * this account may take part in it, and the agent's environment carries it. Miadi is a stub on a local port.
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { createServer } from "node:http"
import { ceremonyIdOf, planAnswer, planNewSession, teamsMain } from "../dist/index.js"

const OPEN = "00000000-0000-4000-8000-000000001124"
const ALSO = "00000000-0000-4000-8000-000000001125"
const KEY = "mwt_the-account-key"
const LIST = { teams: [{ id: "T8", name: "Teams" }] }
let server
let dir
let asked = []

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "mct-ceremony-"))
  fs.writeFileSync(path.join(dir, "teams.json"), JSON.stringify(LIST))
  server = createServer((request, response) => {
    asked.push({ path: request.url, bearer: request.headers.authorization, writer: request.headers["x-miadi-person-token"] })
    const send = (status, body) => response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body))
    if (request.headers.authorization !== `Bearer ${KEY}`) return send(401, { error: "Sign in first" })
    if ([OPEN, ALSO].some((id) => request.url === `/api/ceremony/${id}/participations`)) return send(200, { participations: [], count: 0, can: { join: true } })
    if (request.url === "/api/ceremony/closed-one/participations") return send(200, { participations: [], count: 0, can: { join: false, why: "This ceremony is closed, and takes no new session." } })
    if (request.url === "/api/ceremony/older/participations") return send(200, { participations: [], count: 0 })
    if (request.url === "/api/ceremony/private/participations") return send(403, { error: "Forbidden" })
    send(404, { error: "Ceremony not found" })
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
})

after(async () => {
  await new Promise((resolve) => server.close(resolve))
  fs.rmSync(dir, { recursive: true, force: true })
})

async function mct(args, more = {}) {
  asked = []
  const out = []
  const err = []
  const env = { MIADI_TEAMS_FILE: path.join(dir, "teams.json"), TMUX_TMPDIR: dir, HOME: dir, SHELL: "/bin/bash", MIADI_API_URL: `http://127.0.0.1:${server.address().port}`, MIADI_ACCOUNT_TOKEN: KEY, MIADI_PERSON_TOKEN: "mwt_someone-else", MIADI_API_TOKEN_WRITER: "writer", ...more }
  const code = await teamsMain(["new", "T8", "t8-a-seat", "-d", "--dry-run", ...args], { out: (t) => out.push(t), err: (t) => err.push(t), env, cwd: dir, tty: false })
  return { code, out: out.join(""), err: err.join("") }
}

test("the agent alone carries the ceremony and its role, and Miadi was asked with the account's own key", async () => {
  const { code, out, err } = await mct(["--ceremony", `miadi-ceremony://${OPEN}`])
  assert.equal(code, 0, err)
  assert.match(out, new RegExp(`export MIADI_CEREMONY=${OPEN}; export MIADI_CEREMONY_ROLE=worker; claude -n t8-a-seat; unset MIADI_CEREMONY MIADI_CEREMONY_ROLE;`))
  assert.deepEqual(asked, [{ path: `/api/ceremony/${OPEN}/participations`, bearer: `Bearer ${KEY}`, writer: undefined }])
  assert.match((await mct(["--ceremony", OPEN, "--role", "witness"])).out, /MIADI_CEREMONY_ROLE=witness/)
})

test("several ceremonies, for a new session and for one that is resumed: each is asked once, and the agent carries them all", async () => {
  const both = ["--ceremony", OPEN, "--ceremony", `miadi-ceremony://${ALSO}`, "--ceremony", OPEN, "--role", "witness"]
  const { code, out, err } = await mct(both)
  assert.equal(code, 0, err)
  assert.match(out, new RegExp(`export MIADI_CEREMONY=${OPEN},${ALSO}; export MIADI_CEREMONY_ROLE=witness; claude `))
  assert.deepEqual(asked.map((one) => one.path).sort(), [OPEN, ALSO].map((id) => `/api/ceremony/${id}/participations`))
  const resumed = await mct([...both, "--launch", "claude --resume 0aa7ff3b-0000-4000-8000-000000000001"])
  assert.match(resumed.out, new RegExp(`export MIADI_CEREMONY=${OPEN},${ALSO}; .*claude --resume 0aa7ff3b-0000-4000-8000-000000000001 -n t8-a-seat; unset MIADI_CEREMONY MIADI_CEREMONY_ROLE;`))
  const plan = planNewSession({ file: null, teams: LIST.teams }, { team: "T8", session: "s", cwd: "/", launch: "claude", shell: "bash", ceremonies: [{ id: OPEN, role: "worker" }, { id: ALSO, role: "worker" }] })
  assert.deepEqual(planAnswer("ready", plan, null, false).ceremonies, [{ id: OPEN, role: "worker" }, { id: ALSO, role: "worker" }])
})

test("one ceremony that refuses starts nothing, and each reason is said", async () => {
  const { code, out, err } = await mct(["--ceremony", OPEN, "--ceremony", "private", "--ceremony", "closed-one"])
  assert.equal(code, 1)
  assert.equal(out, "")
  assert.match(err, /may not read miadi-ceremony:\/\/private.*\n.*closed, and takes no new session\. \(miadi-ceremony:\/\/closed-one\)/)
})

test("a ceremony this account cannot take part in is refused in plain words, before anything starts", async () => {
  for (const [id, env, words] of [
    ["private", {}, /This account may not read miadi-ceremony:\/\/private: its circle is not open to it\. Nothing was started\./],
    ["nowhere", {}, /There is no ceremony miadi-ceremony:\/\/nowhere\. Give its whole id\./],
    ["closed-one", {}, /This ceremony is closed, and takes no new session\./],
    ["older", {}, /is older than sessions in ceremonies/],
    [OPEN, { MIADI_ACCOUNT_TOKEN: "mwt_old", MIADI_PERSON_TOKEN: "" }, /Miadi does not know this account's key/],
    [OPEN, { MIADI_ACCOUNT_TOKEN: "", MIADI_PERSON_TOKEN: KEY }, /This account holds no key to Miadi \(MIADI_ACCOUNT_TOKEN\)/],
    [OPEN, { MIADI_API_URL: "http://127.0.0.1:9" }, /did not answer about miadi-ceremony/],
    [OPEN, { MIADI_API_URL: "http://miadi.example.org" }, /plain http on another host/],
  ]) {
    const { code, out, err } = await mct(["--ceremony", id], env)
    assert.equal(code, 1, `${id} ${err}`)
    assert.match(err, words)
    assert.match(err, /Nothing was started\./)
    assert.equal(out, "")
  }
  assert.equal(asked.length, 0, "a key never travels in plain http to another host")
})

test("a name that is no id, or a role that is none of the four, is a mistake in the command", async () => {
  assert.match((await mct(["--ceremony", "the welcome of a guest"])).err, /takes a ceremony's whole id/)
  assert.match((await mct(["--ceremony", OPEN, "--role", "boss"])).err, /--role is one of worker, witness, coordinator, companion/)
  const alone = await mct(["--role", "worker"])
  assert.equal(alone.code, 2)
  assert.match(alone.err, /--role goes with --ceremony/)
  assert.equal(ceremonyIdOf(`miadi-ceremony:${OPEN}`), OPEN)
})

test("a launch that names no ceremony is what it was: nothing is asked, and the plan is unchanged", async () => {
  const { code, out } = await mct([])
  assert.equal(code, 0)
  assert.doesNotMatch(out, /MIADI_CEREMONY/)
  assert.equal(asked.length, 0)
  const plan = planNewSession({ file: null, teams: LIST.teams }, { team: "T8", session: "s", cwd: "/", launch: "claude", shell: "bash" })
  assert.equal("ceremonies" in plan, false)
})
