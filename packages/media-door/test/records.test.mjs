import { test } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { appendFileSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { HTML, WRITER, film, h1, setup } from "./fixture.mjs"

const EP = "2026-12-20-episode-700-a-film"
const reader = { authorization: "Bearer reader" }

test("one wrong record in an episode closes that record alone, and no answer carries the host's own words", async (t) => {
  t.mock.method(console, "error", () => {})
  const s = await setup(); t.after(s.close)
  const a = await s.put(Buffer.from("AAAA"), "video/mp4", "a.mp4", EP)
  const v1 = { version: "v1", media: a.address }
  for (const [what, record, opens] of [
    ["versions is an object", film(a.address, { versions: { v1 } }), 404],
    ["versions holds null, a number and a text", film(a.address, { versions: [null, 7, "v1", v1] }), 200],
    ["versions is a text", film(a.address, { versions: "v1" }), 404],
    ["versions is null", film(a.address, { versions: null }), 404],
    ["the name is a number and the title an object", film(a.address, { name: 7, short: "un-film", title: {} }), 200],
  ]) {
    s.episode(EP, { films: { x: record, y: film(a.address, { name: "bon" }) } })
    for (const headers of [reader, { ...HTML, ...reader }]) assert.equal((await s.get("/700/un-film", headers)).status, opens, what)
    assert.equal((await s.get("/700/bon", reader)).status, 200, `${what}: the other film opens`)
  }
  s.episode("2026-12-21-episode-701-b", { yaml: `episode: 701\nmedia:\n  - address: ${a.address}\n    name: song\n` })
  writeFileSync(path.join(s.root, "2026-12-21-episode-701-b", "film"), "a file, not a folder")
  assert.equal((await s.get("/701/song", reader)).text, "AAAA")
  assert.equal((await s.get("/701/other", reader)).status, 404)

  // Whatever else fails inside, a person reads what happened and what to do.
  s.state.findRecord = () => { throw new Error(`ENOENT ${s.dir}/records.jsonl`) }
  const page = await s.get(`/o/${a.digest}`, { ...HTML, ...reader })
  assert.equal(page.status, 500)
  assert.match(page.headers.get("content-type"), /text\/html/)
  const agent = await s.get(`/o/${a.digest}`, reader)
  for (const r of [page, agent]) assert.ok(!r.text.includes(s.dir) && !r.text.includes("ENOENT"), r.text)
})

test("a torn line in the records closes nothing but what it holds, and the next line is kept", async (t) => {
  const said = []
  t.mock.method(console, "error", (...a) => said.push(a.join(" ")))
  const s = await setup(); t.after(s.close)
  const a = await s.put(Buffer.from("AAAA"))
  const [live, gone] = [1, 2].map(() => s.state.addShare({ digest: a.digest, purpose: "stream", by: "G" }))
  const whole = readFileSync(s.state.shares, "utf8")
  appendFileSync(s.state.shares, '{"id":"a-share-being-made')
  appendFileSync(s.state.records, '{"digest":"abc')
  assert.equal((await s.get(`/m/${live.id}`)).text, "AAAA")
  assert.equal((await s.get(`/m/${"A".repeat(22)}`)).status, 404)
  assert.equal((await s.get(`/o/${a.digest}`, reader)).text, "AAAA")
  // What is written after a torn line stands on its own.
  const next = s.state.addShare({ digest: a.digest, purpose: "stream", by: "G" })
  const b = await s.put(Buffer.from("BBBB"))
  assert.equal((await s.get(`/m/${next.id}`)).text, "AAAA")
  assert.equal((await s.get(`/o/${b.digest}`, reader)).text, "BBBB")
  // A share's second line is its revocation: torn, it still closes that share, and only that one.
  writeFileSync(s.state.shares, whole + JSON.stringify({ ...gone, revoked: { at: "t", by: "G" } }).slice(0, 60))
  assert.deepEqual([(await s.get(`/m/${gone.id}`)).status, (await s.get(`/m/${live.id}`)).status], [404, 200])
  assert.ok(said.length > 0 && said.length < 8, `${said.length} lines in the log`)
  assert.ok(!said.join("\n").includes(gone.id), "the log names no share")
})

test("a share keeps the title and the type it was made with", async (t) => {
  const s = await setup(); t.after(s.close)
  const a = await s.put(Buffer.from("AAAA"), "video/mp4", "a.mp4")
  s.state.addRecord({ ...a, title: "Un film" })
  const share = s.state.addShare({ digest: a.digest, purpose: "stream", by: "G" })
  const before = await s.get(`/m/${share.id}`, HTML)
  assert.match(before.text, /<h1>Un film<\/h1><video /)
  const again = await s.get("/o", { authorization: `Bearer ${WRITER}`, "content-type": "application/pdf", "x-miadi-nature": "rendering", "x-miadi-title": "Another%20title", "x-miadi-name": "b.pdf" }, { method: "PUT", body: "AAAA" })
  assert.equal(again.status, 201)
  assert.equal((await s.get(`/m/${share.id}`, HTML)).text, before.text)
  const bytes = await s.get(`/m/${share.id}?raw=1`)
  assert.deepEqual([bytes.headers.get("content-type"), bytes.headers.get("content-disposition")], ["video/mp4", "inline; filename*=UTF-8''a.mp4"])
  assert.match((await s.get(`/m/${share.id}/embed`)).text, /<title>Un film<\/title>[\s\S]*<video /)
  // The storage keeps the type of the first put, and so does the piece's own page.
  assert.match((await s.get(`/o/${a.digest}`, { ...HTML, ...reader })).text, /<video /)

  const c = await s.put(Buffer.from("CCCC"), "application/octet-stream", "c")
  s.state.addRecord({ ...c, mimeType: "video/mp4" })
  assert.equal(s.state.findRecord(c.digest).mimeType, "video/mp4", "a type nobody knew is learned later")
})

test("a name that two films carry opens neither, and a linked folder is not a film's", async (t) => {
  const s = await setup(); t.after(s.close)
  const a = await s.put(Buffer.from("AAAA")), b = await s.put(Buffer.from("BBBB"))
  s.episode(EP, { films: { x: film(a.address, { name: "one", short: "f" }), y: film(b.address, { name: "two", short: "f" }) } })
  assert.equal((await s.get("/700/f?raw=1", reader)).status, 404)
  const page = await s.get("/700/f", { ...HTML, ...reader })
  assert.equal(page.status, 404)
  assert.match(page.text, /Two films of Episode 700 are named f/)
  assert.deepEqual([(await s.get("/700/one", reader)).text, (await s.get("/700/two", reader)).text], ["AAAA", "BBBB"])

  const outside = path.join(s.dir, "outside", "z")
  mkdirSync(outside, { recursive: true })
  writeFileSync(path.join(outside, "film.json"), JSON.stringify(film(b.address, { name: "dehors" })))
  const E2 = "2026-12-22-episode-702-y", E3 = "2026-12-23-episode-703-z", E4 = "2026-12-23-episode-704-z"
  for (const e of [E2, E3, E4]) s.episode(e)
  mkdirSync(path.join(s.root, E2, "film"))
  symlinkSync(outside, path.join(s.root, E2, "film", "z"))
  symlinkSync(path.dirname(outside), path.join(s.root, E3, "film"))
  mkdirSync(path.join(s.root, E4, "film", "z"), { recursive: true })
  symlinkSync(path.join(outside, "film.json"), path.join(s.root, E4, "film", "z", "film.json"))
  for (const n of [702, 703, 704]) assert.equal((await s.get(`/${n}/dehors`, reader)).status, 404, String(n))
})

test("a revoked share stays closed after the records are restored from their last copy", async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "media-restore-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const at = (...p) => path.join(dir, ...p)
  mkdirSync(at("chronicle"))
  writeFileSync(at("providers.json"), JSON.stringify({ providers: [{ id: "disk", kind: "host", scope: "factory", settings: { root: at("bytes") } }], placement: [{ id: "d", scope: "factory", mode: "hold", providers: ["disk"] }] }))
  writeFileSync(at("chapter.mp3"), "a finished chapter")
  const env = { ...process.env, MIADI_MEDIA_STATE: at("state"), MIADI_MEDIA_PROVIDERS: at("providers.json"), MIADI_CHRONICLE_ROOT: at("chronicle"), MIADI_PRIVATE_MEDIA_DIRS: "" }
  const cli = (...args) => execFileSync(process.execPath, [fileURLToPath(new URL("../dist/cli.js", import.meta.url)), ...args], { env, encoding: "utf8" })
  const { digest } = JSON.parse(cli("put", at("chapter.mp3"), "--nature", "rendering", "--json"))
  const id = cli("share", digest, "--by", "G").split("\n")[0].split("/").at(-1)
  cli("backup")
  // A copy is named by its second.
  await new Promise((r) => setTimeout(r, 1100))
  cli("unshare", id, "--by", "G")
  const copies = readdirSync(at("bytes", "miadi-media-state")).filter((f) => f.endsWith("-shares.jsonl")).sort()
  copyFileSync(at("bytes", "miadi-media-state", copies.at(-1)), at("state", "shares.jsonl"))
  const { MediaState } = await import("../dist/index.js")
  assert.equal(new MediaState(at("state")).findShare(id), undefined)
  assert.ok(new MediaState(at("state")).findShare(id, new Date(), true)?.revoked)
})

test("bytes the door streams itself run nothing in the host that serves them", async (t) => {
  const s = await setup({ door: { prefixes: ["/media"] } }); t.after(s.close)
  for (const [body, type] of [["<script>1</script>", "text/html"], ["<svg xmlns='http://www.w3.org/2000/svg'/>", "image/svg+xml"]]) {
    const r = await s.put(Buffer.from(body), type, "x")
    const page = await s.get(`/media/o/${r.digest}?raw=1`, { ...HTML, ...reader })
    assert.deepEqual([page.status, page.headers.get("content-security-policy")], [200, "sandbox"])
  }
  assert.ok(h1("<h1>x</h1>"))
})

test("the page of a film links to its book when one is kept for the version in force, and to nothing else", async (t) => {
  const books = mkdtempSync(path.join(tmpdir(), "media-books-"))
  const s = await setup({ door: { appUrl: "https://app.example", filmBooksDir: books } })
  t.after(() => { s.close(); rmSync(books, { recursive: true, force: true }) })
  const [a, b] = [await s.put(Buffer.from("AAAA"), "video/mp4", "a.mp4", EP), await s.put(Buffer.from("BBBB"), "video/mp4", "b.mp4", EP)]
  s.episode(EP, { films: { x: film(a.address, { short: "x", in_force: { version: "v2" }, versions: [{ version: "v1", media: a.address }, { version: "v2", media: b.address }] }) } })
  const linked = async (at) => /href="([^"]*\/book)"/.exec((await s.get(at, { ...HTML, ...reader })).text)?.[1]
  assert.equal(await linked("/700/un-film"), undefined)
  for (const { digest } of [a, b]) { mkdirSync(path.join(books, digest)); writeFileSync(path.join(books, digest, "book.html"), "a book") }
  const book = "https://app.example/chronicle/film/700/un-film/book"
  assert.deepEqual([await linked("/700/un-film"), await linked("/700/x"), await linked("/700/un-film/v2")], [book, book, book])
  assert.equal(await linked("/700/un-film/v1"), undefined, "the book's page is that of the version in force")
  assert.equal(await linked(`/o/${b.digest}`), undefined)
  // Whoever holds a share, and whoever is not signed in, is not told that there is a book.
  const share = s.state.addShare({ digest: b.digest, purpose: "stream", by: "G" })
  assert.equal(await linked(`/m/${share.id}`), undefined)
  assert.ok(!(await s.get("/700/un-film", HTML)).text.includes("/book"))
})
