// A finished piece entering an episode's record (jgwill/Miadi#1390): one record, one field, one commit.
import assert from "node:assert/strict"
import { mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { test } from "node:test"
import { parse } from "yaml"
import { attachEpisodeMedia, mediaRefusal, planEpisodeMedia, resolveDoorContext } from "../dist/index.js"
import { git, makeChronicleRepos } from "./door-fixtures.mjs"

const EP = "2026-12-20-episode-700-a-film"
const [A, B, C] = ["a", "b", "c"].map((c) => c.repeat(64))
// As film.py writes it: one space of indent, a float kept as a float, accents kept.
const FILM = `{
 "schema": "miadi.film.v1",
 "name": "un-film",
 "short": "film",
 "title": "Un film à voir",
 "in_force": {
  "version": "v2"
 },
 "versions": [
  {
   "version": "v1",
   "state": "rendered",
   "render": "exports/v1.mp4",
   "seconds": 202.0
  },
  {
   "version": "v2",
   "state": "checked",
   "render": "exports/v2.mp4",
   "media": "miadi-media:${B}",
   "seconds": 99.01
  },
  {
   "version": "v3",
   "render": "exports/v3.mp4"
  }
 ],
 "made": [
  {
   "path": "exports/v1.mp4",
   "sha256": "${A}"
  }
 ]
}
`
const YAML = `# the episode, by hand
episode: 700
title: 'A film'   # said once
goal: >-
  A long line that a library would fold otherwise if it wrote the whole file again, which it does not do here at all.
media:
  - address: "miadi-media:${B.replaceAll("b", "e")}"
    name: old-song
    title: Old song
  # after the list
references: [jgwill/Miadi#1390]
`

async function chronicle(t, { yaml = YAML, film = FILM } = {}) {
  const repos = await makeChronicleRepos()
  t.after(() => rm(repos.base, { recursive: true, force: true }))
  const dir = join(repos.chronicleRoot, EP)
  await mkdir(join(dir, "film/261220-un-film"), { recursive: true })
  await writeFile(join(dir, "episode.yaml"), yaml)
  await writeFile(join(dir, "film/261220-un-film/film.json"), film)
  git(repos.gitRoot, "add", "--", `miadi-chronicle/${EP}`)
  git(repos.gitRoot, "commit", "-q", "-m", "fixture: episode")
  git(repos.gitRoot, "push", "-q", "origin", "main")
  const context = resolveDoorContext({ chronicleRoot: repos.chronicleRoot })
  return { ...repos, dir, context, read: (f) => readFile(join(dir, f), "utf8"), commits: () => Number(git(repos.origin, "rev-list", "--count", "main")) }
}
const piece = (over = {}) => ({ target: { kind: "piece", name: "song" }, title: "La chanson : « finie »", sha256: C, bytes: 12, mime_type: "audio/mpeg", requested_by: "Agent", approved_by: "Person", request: "media_delivery_request:1", ...over })
const v = (version, sha256, over = {}) => ({ target: { kind: "film_version", film: "un-film", version }, title: "t", sha256, bytes: 5, mime_type: "video/mp4", ...over })
const code = (c, says) => (e) => e.code === c && (!says || says.test(e.message))

test("a film's version takes its address as one added line, in one pushed commit that holds that file alone", async (t) => {
  const c = await chronicle(t)
  await writeFile(join(c.dir, "notes.md"), "somebody else's, not committed\n")
  const n = c.commits()
  const r = await attachEpisodeMedia(c.context, "700", v("v1", A))
  assert.deepEqual([r.file, r.opens, r.address, r.already], ["film/261220-un-film/film.json", "700/un-film/v1", `miadi-media:${A}`, false])
  assert.equal(await c.read(r.file), FILM.replace('"render": "exports/v1.mp4",\n', `"render": "exports/v1.mp4",\n   "media": "miadi-media:${A}",\n`))
  assert.equal(r.landing.push.state, "pushed", JSON.stringify(r.landing.push))
  assert.equal(c.commits(), n + 1)
  assert.equal(git(c.gitRoot, "show", "--name-only", "--format=", "HEAD"), `miadi-chronicle/${EP}/film/261220-un-film/film.json`)
  assert.equal(await c.read("episode.yaml"), YAML, "never both records")
  const again = await attachEpisodeMedia(c.context, "700", v("v1", A, { target: { kind: "film_version", film: "film", version: "v1" } }))
  assert.equal(again.already, true)
  assert.equal(c.commits(), n + 1, "the same piece twice is one line and one commit")
})

test("a version's last field, and a version with no recorded file, take it too", async (t) => {
  const c = await chronicle(t)
  await attachEpisodeMedia(c.context, EP, v("v3", C))
  assert.equal(await c.read("film/261220-un-film/film.json"), FILM.replace('"render": "exports/v3.mp4"\n', `"render": "exports/v3.mp4",\n   "media": "miadi-media:${C}"\n`))
})

test("another piece is an entry under media:, and every other character of episode.yaml stays", async (t) => {
  const c = await chronicle(t)
  const n = c.commits()
  const r = await attachEpisodeMedia(c.context, "ep700", piece())
  assert.deepEqual([r.file, r.opens], ["episode.yaml", "700/song"])
  const text = await c.read("episode.yaml")
  const at = text.indexOf('  - address: "miadi-media:ccc')
  const end = text.indexOf("  # after the list")
  assert.ok(at > 0 && end > at, text)
  assert.equal(text.slice(0, at) + text.slice(end), YAML)
  const entry = parse(text).media[1]
  assert.deepEqual({ ...entry, added: "" }, { address: `miadi-media:${C}`, name: "song", title: "La chanson : « finie »", mime: "audio/mpeg", bytes: 12, stage: "distributed", nature: "rendering", by: "Agent", approved_by: "Person", request: "media_delivery_request:1", added: "" })
  assert.equal(c.commits(), n + 1)
  assert.match(git(c.gitRoot, "log", "-1", "--format=%B"), /Asked by Agent, approved by Person\.\nRequest: media_delivery_request:1/)
  await Promise.all([1, 2].map(() => attachEpisodeMedia(c.context, "700", piece())))
  assert.equal(parse(await c.read("episode.yaml")).media.length, 2)
  assert.equal(c.commits(), n + 1)
})

test("media: absent, empty or written with nothing under it", async (t) => {
  for (const yaml of ["episode: 700\ntitle: x\n", "episode: 700\nmedia: []\ntitle: x\n", "episode: 700\nmedia:\ntitle: x", "episode: 700\nmedia:\n- {address: \"miadi-media:" + B + "\"}\ntitle: x\n"]) {
    const c = await chronicle(t, { yaml })
    await attachEpisodeMedia(c.context, "700", piece({ target: { kind: "piece" } }))
    const after = parse(await c.read("episode.yaml"))
    assert.equal(after.media.at(-1).address, `miadi-media:${C}`, yaml)
    assert.deepEqual({ ...after, media: 0 }, { ...parse(yaml), media: 0 })
  }
})

test("what does not fit is refused before anything is written", async (t) => {
  const c = await chronicle(t)
  const n = c.commits()
  for (const [input, check] of [
    [v("v2", A), code("media_conflict", /already has another file/)],
    [v("v1", C), code("media_conflict", /SHA-256 differs/)],
    [v("v9", A), code("invalid_media", /no version v9/)],
    [v("v1", A, { target: { kind: "film_version", film: "other", version: "v1" } }), code("invalid_media", /no film named/)],
    [piece({ target: { kind: "piece", name: "old-song" } }), code("media_conflict", /already opens another piece/)],
    [piece({ target: { kind: "piece", name: "film" } }), code("media_conflict", /already opens another piece/)],
    [piece({ sha256: B }), code("media_conflict", /already a version of un-film/)],
    [piece({ target: { kind: "piece", name: "../x" } }), code("invalid_media")],
    [piece({ mime_type: "text/html" }), code("invalid_media", /not delivered here/)],
    [piece({ mime_type: "image/svg+xml" }), code("invalid_media", /not delivered here/)],
    [piece({ sha256: "A".repeat(64) }), code("invalid_media")],
    [piece({ bytes: 0 }), code("invalid_media")],
    [piece({ title: "one\nRef: another" }), code("invalid_media")],
  ]) await assert.rejects(attachEpisodeMedia(c.context, "700", input), check, JSON.stringify(input))
  const odd = await chronicle(t, { film: JSON.stringify(JSON.parse(FILM)) })
  await assert.rejects(attachEpisodeMedia(odd.context, "700", v("v1", A)), code("media_conflict", /one field a line/))
  assert.equal(c.commits(), n)
  assert.equal(await c.read("episode.yaml"), YAML)
  assert.equal(git(c.gitRoot, "status", "--porcelain"), "")
})

test("a film whose name cannot be an address is refused before anything is written, with a name that can", async (t) => {
  for (const [name, says] of [["un-été", /names this film "un-été".*Write "name": "un-ete" there/], ["Le Cœur, 2e", /Write "name": "le-coeur-2e" there/], ["日本", /Give it such a name there/]]) {
    const film = FILM.replace('"name": "un-film"', `"name": "${name}"`)
    const c = await chronicle(t, { film })
    const n = c.commits()
    for (const asked of [name, "film"]) await assert.rejects(attachEpisodeMedia(c.context, "700", v("v1", A, { target: { kind: "film_version", film: asked, version: "v1" } })), code("invalid_media", says))
    assert.equal(await c.read("film/261220-un-film/film.json"), film)
    assert.equal(c.commits(), n)
    // The version it already holds is answered as it is.
    assert.equal((await attachEpisodeMedia(c.context, "700", v("v2", B, { target: { kind: "film_version", film: "film", version: "v2" } }))).already, true)
  }
})

test("a dry run says what would be written, and a record somebody is editing is left alone", async (t) => {
  const c = await chronicle(t)
  const dry = await attachEpisodeMedia(c.context, "700", piece(), { dryRun: true })
  assert.deepEqual([dry.dry_run, dry.opens, dry.landing], [true, "700/song", undefined])
  assert.equal(await c.read("episode.yaml"), YAML)
  await writeFile(join(c.dir, "episode.yaml"), YAML.replace("Old song", "Old song, being renamed"))
  await assert.rejects(attachEpisodeMedia(c.context, "700", piece()), code("chronicle_busy", /nobody committed/))
  assert.match(await c.read("episode.yaml"), /being renamed/)
  assert.doesNotMatch(await c.read("episode.yaml"), /ccc/)
})

test("a record written whose commit did not go through is landed when asked again", async (t) => {
  const c = await chronicle(t)
  const n = c.commits()
  const plan = await planEpisodeMedia({ name: EP, path: EP, dir: c.dir, number: 700 }, piece())
  await writeFile(join(c.dir, "episode.yaml"), plan.after)
  const r = await attachEpisodeMedia(c.context, "700", piece())
  assert.equal(r.already, true)
  assert.equal(r.landing.push.state, "pushed")
  assert.equal(c.commits(), n + 1)
})

test("a take, a capture, a ceremony file and a companion's voice are refused by what they say they are and by name", () => {
  assert.equal(mediaRefusal({ nature: "rendering", names: ["song.mp3", "Une session, v4", undefined] }), null)
  for (const nature of [undefined, "take", "capture", "voice"]) assert.match(mediaRefusal({ nature }), /finished piece/)
  for (const name of ["captures/261223142537/x.m4a", "a/ceremonies/note.mp3", "companion\\voice.mp3", "261223142537.m4a", "take-261223142537.wav", "261223142537"]) assert.ok(mediaRefusal({ nature: "rendering", names: [name] }), name)
})

test("one wrong film record, or a linked one, stops no other piece of its episode", async (t) => {
  const c = await chronicle(t)
  const identity = { name: EP, path: EP, dir: c.dir, number: 700 }
  const other = (over) => JSON.stringify({ schema: "miadi.film.v1", name: "autre", versions: [], ...over })
  await mkdir(join(c.dir, "film/x"))
  for (const versions of [{ v1: {} }, [null, 7, "v1"], "v1", null, undefined]) {
    await writeFile(join(c.dir, "film/x/film.json"), other({ versions }))
    assert.equal((await planEpisodeMedia(identity, piece())).already, false, JSON.stringify(versions))
    assert.equal((await planEpisodeMedia(identity, v("v1", A))).file, "film/261220-un-film/film.json")
  }
  // A record elsewhere that says it holds these bytes, reached by a link: it is not this episode's.
  await mkdir(join(c.base, "outside/z"), { recursive: true })
  await writeFile(join(c.base, "outside/z/film.json"), other({ versions: [{ version: "v1", media: `miadi-media:${C}` }] }))
  await rm(join(c.dir, "film/x/film.json"))
  await symlink(join(c.base, "outside/z/film.json"), join(c.dir, "film/x/film.json"))
  assert.equal((await planEpisodeMedia(identity, piece())).already, false)
  await rm(join(c.dir, "film"), { recursive: true })
  await symlink(join(c.base, "outside"), join(c.dir, "film"))
  assert.equal((await planEpisodeMedia(identity, piece())).already, false)
  await rm(join(c.dir, "film"))
  await writeFile(join(c.dir, "film"), "a file, not a folder")
  assert.equal((await planEpisodeMedia(identity, piece())).already, false)
})
