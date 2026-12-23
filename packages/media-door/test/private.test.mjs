import { test } from "node:test"
import assert from "node:assert/strict"
import { execFile } from "node:child_process"
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { WRITER, setup, sha } from "./fixture.mjs"

const EP = "2026-12-20-episode-700-a-film"
const CLI = fileURLToPath(new URL("../dist/cli.js", import.meta.url))

test("the door stores no private recording, whatever it is called, and nothing it could not compare", async (t) => {
  const s = await setup(); t.after(s.close)
  s.episode(EP)
  const captures = path.join(s.root, EP, "captures")
  mkdirSync(captures)
  const voice = Buffer.from("a companion's reply, recorded")
  writeFileSync(path.join(captures, "mia-reply-20261223T142537.mp3"), voice)
  const put = async (body, headers = {}) => {
    const r = await s.get("/o", { authorization: `Bearer ${WRITER}`, "content-type": "audio/mpeg", "x-miadi-nature": "rendering", ...headers }, { method: "PUT", body })
    return [r.status, JSON.parse(r.text).error, r.text]
  }
  const nothing = () => assert.deepEqual([s.state.listRecords().length, existsSync(s.bytes), readdirSync(path.join(s.state.dir, "incoming"))], [0, false, []])

  for (const headers of [{}, { "x-miadi-name": "song.mp3" }, { "x-miadi-title": encodeURIComponent("La chanson finie") }]) assert.deepEqual((await put(voice, headers)).slice(0, 2), [403, "private_media"])
  for (const name of ["261223142537.m4a", "captures/261223142537.m4a", "Ceremonies/voice.mp3"]) assert.deepEqual((await put("other bytes", { "x-miadi-name": encodeURIComponent(name) })).slice(0, 2), [403, "private_media"], name)
  nothing()

  chmodSync(captures, 0)
  const unread = await put("a finished song")
  chmodSync(captures, 0o700)
  assert.deepEqual(unread.slice(0, 2), [503, "not_compared"])
  assert.ok(!unread[2].includes(s.dir), "the answer gives no path of the host")
  nothing()
  assert.equal((await put("a finished song"))[0], 201)
})

test("the command follows links, reads a folder's name in any case, and compares the bytes", async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "media-command-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const at = (...p) => path.join(dir, ...p)
  for (const p of [at("chronicle", EP, "captures"), at("elsewhere", "CEREMONIES"), at("phone")]) mkdirSync(p, { recursive: true })
  writeFileSync(at("providers.json"), JSON.stringify({ providers: [{ id: "disk", kind: "host", scope: "factory", settings: { root: at("bytes") } }], placement: [{ id: "d", scope: "factory", mode: "hold", providers: ["disk"] }] }))
  const take = at("chronicle", EP, "captures", "261223142537.m4a")
  writeFileSync(take, "a take")
  writeFileSync(at("elsewhere", "CEREMONIES", "voice.m4a"), "said in a ceremony")
  writeFileSync(at("phone", "reply.mp3"), "a companion's voice kept by the phone page")
  symlinkSync(take, at("song.m4a"))
  symlinkSync(path.dirname(take), at("sounds"))
  copyFileSync(take, at("261223142537.m4a"))
  copyFileSync(take, at("copied-and-renamed.m4a"))
  copyFileSync(at("phone", "reply.mp3"), at("reply.mp3"))
  writeFileSync(at("chapter-03.mp3"), "a finished chapter")
  const env = { ...process.env, MIADI_MEDIA_STATE: at("state"), MIADI_MEDIA_PROVIDERS: at("providers.json"), MIADI_CHRONICLE_ROOT: at("chronicle"), MIADI_PRIVATE_MEDIA_DIRS: at("phone") }
  const put = (file, ...more) => new Promise((resolve) => execFile(process.execPath, [CLI, "put", file, "--nature", "rendering", ...more], { env }, (error, stdout, stderr) => resolve({ code: error?.code ?? 0, stdout, stderr })))
  const files = [take, at("song.m4a"), at("sounds", "261223142537.m4a"), at("elsewhere", "CEREMONIES", "voice.m4a"), at("261223142537.m4a"), at("copied-and-renamed.m4a"), at("reply.mp3")]
  const said = await Promise.all(files.map((f) => put(f)))
  said.forEach((r, i) => assert.deepEqual([r.code, /private|named as a take/.test(r.stderr)], [1, true], `${files[i]}: ${r.stdout}${r.stderr}`))
  assert.equal(existsSync(at("bytes")), false)
  const done = await put(at("chapter-03.mp3"))
  assert.equal(done.code, 0, done.stderr)
  assert.match(done.stdout, new RegExp(sha(Buffer.from("a finished chapter"))))
})
