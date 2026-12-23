// What people record in private never becomes a delivered piece, whatever its file is called (jgwill/Miadi#1218, jgwill/Miadi#1390).
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import fsp from "node:fs/promises"
import { syncBuiltinESMExports } from "node:module"
import { chmod, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { privateMediaPlaces, refusePrivateMedia } from "../dist/private-media.js"

const sha = (b) => createHash("sha256").update(b).digest("hex")
const EP = "2026-12-20-episode-700-a-film"

async function ground(t) {
  const base = await mkdtemp(join(tmpdir(), "private-media-"))
  t.after(() => rm(base, { recursive: true, force: true }))
  const chronicleRoot = join(base, "chronicle")
  const keep = async (path, text) => {
    await mkdir(join(base, path, ".."), { recursive: true })
    await writeFile(join(base, path), text)
    return Buffer.from(text)
  }
  await mkdir(join(chronicleRoot, EP), { recursive: true })
  const ask = (bytes, over = {}, places = {}) => refusePrivateMedia({ nature: "rendering", names: ["song.mp3"], sha256: sha(bytes), bytes: bytes.length, ...over }, { chronicleRoot, ...places })
  return { base, chronicleRoot, keep, ask }
}

test("a recording is refused by its bytes, under its own name or another, wherever its folder is and however it is written", async (t) => {
  const g = await ground(t)
  const kept = [
    await g.keep(`chronicle/${EP}/captures/mia-reply-20261223T142537.mp3`, "a companion's reply"),
    await g.keep(`chronicle/${EP}/captures/261223142537/take-7.m4a`, "a take in its own folder"),
    await g.keep(`chronicle/${EP}/chapters/02/CEREMONIES/voice.m4a`, "what was said in a ceremony"),
    await g.keep(`chronicle/${EP}/Companion/p1.mp3`, "a companion's voice"),
  ]
  for (const bytes of kept) assert.equal((await g.ask(bytes))?.code, "private", String(bytes))
  assert.equal(await g.ask(Buffer.from("a finished song")), null)
  assert.equal(await g.ask(Buffer.from("A companion's reply")), null, "the same size alone is no reason")
})

test("a folder whose name holds the word captures is one, and a file named as a take is compared wherever it lies", async (t) => {
  const g = await ground(t)
  await mkdir(join(g.chronicleRoot, "2026-12-21-episode-701-the-captures-of-june"), { recursive: true })
  const kept = [
    await g.keep(`chronicle/${EP}/04-captures/261223142537.m4a`, "a take in a numbered folder"),
    await g.keep(`chronicle/${EP}/Captures-261012/phone.m4a`, "a take in a dated folder"),
    await g.keep(`chronicle/${EP}/261223142538.m4a`, "a take beside the episode's files"),
    await g.keep("disk/261223142539.m4a", "a take on another disk"),
  ]
  await symlink(join(g.base, "disk/261223142539.m4a"), join(g.chronicleRoot, EP, "voice.m4a"))
  for (const bytes of kept) assert.equal((await g.ask(bytes))?.code, "private", String(bytes))
  const dated = await g.keep(`chronicle/${EP}/2026-10-12-captures/a.m4a`, "a take in a folder named by its day")
  assert.equal((await g.ask(dated))?.code, "private")
  for (const name of ["captures-261012/phone.m4a", "x/04-captures/a.m4a"]) assert.equal((await g.ask(Buffer.from("cut"), { names: [name] }))?.code, "private", name)

  const film = await g.keep("chronicle/2026-12-21-episode-701-the-captures-of-june/film/final.mp4", "a finished film")
  assert.equal(await g.ask(film, { names: ["2026-12-21-episode-701-the-captures-of-june/film/final.mp4"] }), null, "an episode's own folder is not one")
  for (const name of ["Screen captures of a finished film", "Ava / captures de mai / fin", "recaptures/final.mp4", "capture-lineage/final.mp4"]) assert.equal(await g.ask(film, { names: [name] }), null, name)
})

test("questions that come together share a reading, and one that comes during a reading sees what was there when it came", async (t) => {
  const g = await ground(t)
  const take = await g.keep(`chronicle/${EP}/captures/a.m4a`, "a take")
  let readings = 0
  const real = fsp.readdir
  t.mock.method(fsp, "readdir", (path, ...rest) => { if (path === g.chronicleRoot) readings++; return real(path, ...rest) })
  syncBuiltinESMExports()
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports() })
  const answers = await Promise.all(Array.from({ length: 30 }, (_, i) => g.ask(i % 2 ? take : Buffer.from("a song"))))
  assert.deepEqual(answers.map((a) => a?.code), Array.from({ length: 30 }, (_, i) => (i % 2 ? "private" : undefined)))
  assert.ok(readings <= 2, `${readings} readings for 30 questions`)

  const first = g.ask(Buffer.from("a song"))
  while (readings < 3) await new Promise((r) => setImmediate(r))
  const late = await g.keep(`chronicle/${EP}/captures/b.m4a`, "recorded during the first reading")
  assert.equal((await g.ask(late))?.code, "private")
  assert.equal(await first, null)
  // The same path, the same size, other words: what was read of it before is not kept.
  const again = await g.keep(`chronicle/${EP}/captures/b.m4a`, "recorded during the FIRST reading")
  assert.equal((await g.ask(again))?.code, "private")
  assert.equal(await g.ask(late), null)
})

test("a link leads to the recording it names", async (t) => {
  const g = await ground(t)
  const outside = await g.keep("disk/261223/a.m4a", "a take kept on another disk")
  const one = await g.keep("disk/one.m4a", "one take kept on another disk")
  const named = await g.keep("phone/captures/b.m4a", "a take of the phone's own folder")
  await symlink(join(g.base, "disk/261223"), join(g.chronicleRoot, EP, "captures"))
  await mkdir(join(g.chronicleRoot, EP, "ceremonies"))
  await symlink(join(g.base, "disk/one.m4a"), join(g.chronicleRoot, EP, "ceremonies", "voice.m4a"))
  await symlink(join(g.base, "phone/captures"), join(g.chronicleRoot, EP, "sounds"))
  await symlink(g.chronicleRoot, join(g.chronicleRoot, EP, "ceremonies", "round"))
  for (const bytes of [outside, one, named]) assert.equal((await g.ask(bytes))?.code, "private", String(bytes))
  assert.equal(await g.ask(Buffer.from("a finished song")), null, "a link that leads back does not turn forever")
})

test("a setting names more private folders", async (t) => {
  const g = await ground(t)
  const voice = await g.keep("phone-page/replies/c.mp3", "a voice kept outside the Chronicle")
  assert.equal(await g.ask(voice), null)
  const places = privateMediaPlaces({ MIADI_CHRONICLE_ROOT: g.chronicleRoot, MIADI_PRIVATE_MEDIA_DIRS: ` ${join(g.base, "phone-page")} : ` })
  assert.deepEqual(places, { chronicleRoot: g.chronicleRoot, folders: [join(g.base, "phone-page")] })
  assert.equal((await g.ask(voice, {}, places))?.code, "private")
})

test("a comparison that cannot run refuses the piece, says why, and gives no path", async (t) => {
  const g = await ground(t)
  const song = Buffer.from("a finished song")
  await g.keep(`chronicle/${EP}/captures/a.m4a`, "a take")
  const captures = join(g.chronicleRoot, EP, "captures")
  const cases = {
    "a folder nobody may read": async () => { await chmod(captures, 0); return g.ask(song).finally(() => chmod(captures, 0o700)) },
    "a folder of the setting that is not there": () => g.ask(song, {}, { folders: [join(g.base, "gone")] }),
    "a chronicle that is not there": () => g.ask(song, {}, { chronicleRoot: join(g.base, "gone") }),
    "no chronicle at all": () => g.ask(song, {}, { chronicleRoot: undefined }),
    "a private folder that is a link to nothing": async () => { await symlink(join(g.base, "gone"), join(g.chronicleRoot, EP, "ceremonies")); return g.ask(song).finally(() => rm(join(g.chronicleRoot, EP, "ceremonies"))) },
  }
  for (const [what, run] of Object.entries(cases)) {
    const r = await run()
    assert.equal(r?.code, "not_compared", what)
    assert.match(r.reason, /could not be compared with the private recordings/, what)
    assert.ok(!r.reason.includes(g.base), what)
  }
  assert.equal(await g.ask(song), null)
})

test("a file on this host is read through its links, and its name and nature still count", async (t) => {
  const g = await ground(t)
  await g.keep(`chronicle/${EP}/captures/261223142537.m4a`, "a take")
  await g.keep("elsewhere/CEREMONIES/voice.m4a", "said in a ceremony of another place")
  await g.keep("song.mp3", "a finished song")
  await g.keep("261223142538.m4a", "another take, copied beside")
  await symlink(join(g.chronicleRoot, EP, "captures"), join(g.base, "sounds"))
  await symlink(join(g.base, "elsewhere/CEREMONIES/voice.m4a"), join(g.base, "voice.m4a"))
  const file = (f, nature = "rendering") => refusePrivateMedia({ nature, file: join(g.base, f) }, { chronicleRoot: g.chronicleRoot })
  for (const f of ["sounds/261223142537.m4a", "voice.m4a", "elsewhere/CEREMONIES/voice.m4a", "261223142538.m4a"]) assert.equal((await file(f))?.code, "private", f)
  assert.equal(await file("song.mp3"), null)
  assert.equal((await file("song.mp3", "take"))?.code, "private")
  assert.equal((await file("song.mp3", null))?.code, "private")
})
