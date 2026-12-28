/**
 * A film's book beside its film (jgwill/Miadi#1309): the command that puts it there, the film an address names for the
 * person who asks, and the document and the headers the page draws it with. What the frame holds back is tried in
 * browsers by tests/film-book-frame.test.mjs.
 *
 *   node --experimental-transform-types --test tests/film-book.test.mjs
 */

import { after, test } from "node:test"
import assert from "node:assert/strict"
import { execFile } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"
import { REPO_ROOT, importRoute, registerRouteTestHooks } from "./helpers/next-route-harness.mjs"

const lab = mkdtempSync(join(tmpdir(), "miadi-film-book-"))
after(() => rmSync(lab, { recursive: true, force: true }))
const chronicle = join(lab, "chronicle")
const books = join(lab, "books")
process.env.MIADI_CHRONICLE_ROOT = chronicle
process.env.MIADI_FILM_BOOKS_DIR = books
delete process.env.MIADI_MEDIA_DOOR_URL

registerRouteTestHooks({ stubs: { "@/lib/chronicle-audience": "chronicle-audience.mjs" } })
const { filmAtAddress } = await importRoute("app/chronicle/lib/filmAtAddress.ts")
const { FILM_BOOK_MAX_BYTES, FILM_BOOK_POLICY, FILM_BOOK_SANDBOX, filmBookFile, filmBookHeaders, filmOfBook, framedFilmBook, readFilmBook } = await importRoute("lib/film-book.mjs")

const DOOR = "https://media.sanctuaireagentique.com"
const sha = (letter) => letter.repeat(64)
const version = (name, letter) => ({ version: name, media: `miadi-media:${sha(letter)}` })
function episode(number, films, day = "01") {
  const name = `2026-05-${day}-episode-${number}-a-test`
  for (const [folder, film] of Object.entries(films)) {
    mkdirSync(join(chronicle, name, "film", folder), { recursive: true })
    writeFileSync(join(chronicle, name, "film", folder, "film.json"), JSON.stringify({ schema: "miadi.film.v1", name: folder, title: `The film ${folder}`, ...film }))
  }
  writeFileSync(join(chronicle, name, "episode.yaml"), `episode: ${number}\n`)
  return { name, number, title: `Episode ${number}` }
}
const seven = episode(7, { rain: { short: "r", in_force: { version: "v2" }, versions: [version("v1", "1"), version("v2", "2")] }, later: { in_force: { version: "v1" }, versions: [{ version: "v1" }] } })
const eight = episode(8, { snow: { in_force: { version: "v1" }, versions: [version("v1", "8")] } })
globalThis.__visibleEpisodes = [seven, eight]

const bookOf = (letter, words = "A page") => `<!doctype html><html><head><title>${words}</title></head><body><tw-storydata><tw-passagedata pid="1" name="companion-data" tags="generated">${JSON.stringify({ film: { sha256: letter && sha(letter) }, says: `"${words}" & <more>` }).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</tw-passagedata></tw-storydata></body></html>`
const file = (name, text) => { const at = join(lab, name); writeFileSync(at, text); return at }
const run = promisify(execFile)
const place = (...args) => run(process.execPath, [join(REPO_ROOT, "scripts/ops/film-book.mjs"), ...args], { env: process.env }).then((r) => ({ code: 0, said: r.stdout }), (e) => ({ code: e.code, said: e.stderr }))

test("a film has no book until one is given with the film's address, and then its card and its page have it", async () => {
  assert.equal((await filmAtAddress("7", "rain")).versions[0].book, undefined)
  const given = file("rain.html", bookOf("2"))
  const dry = await place(given, `${DOOR}/7/rain`, "--dry-run")
  assert.deepEqual([dry.code, existsSync(books)], [0, false], dry.said)
  const done = await place(given, `${DOOR}/7/rain`)
  assert.equal(done.code, 0, done.said)
  assert.match(done.said, /opens {2}\/chronicle\/film\/7\/rain\/book/)
  const film = await filmAtAddress("7", "rain")
  assert.deepEqual(film.versions.map((v) => [v.version, v.book]), [["v2", "/chronicle/film/7/rain/book"], ["v1", undefined]])
  assert.equal(await readFilmBook(sha("2")), bookOf("2"))
  assert.equal((await filmAtAddress("7", "r")).versions[0].book, "/chronicle/film/7/rain/book", "a film's short name opens it too")
  assert.equal((await filmAtAddress("8", "snow")).versions[0].book, undefined, "another film has none")
})

test("a newer book takes the place of the first, whole, and the same one again changes nothing", async () => {
  const again = await place(file("rain.html", bookOf("2")), `${DOOR}/7/rain`)
  assert.match(again.said, /already there/)
  const newer = await place(file("newer.html", bookOf("2", "A better page")), `${DOOR}/7/r`)
  assert.match(newer.said, new RegExp(`Replaced the book ${createHash("sha256").update(bookOf("2")).digest("hex")}`))
  assert.equal(await readFilmBook(sha("2")), bookOf("2", "A better page"))
  assert.deepEqual(readdirSync(join(books, sha("2"))), ["book.html"], "nothing is left beside it")
  assert.equal(statSync(filmBookFile(sha("2"))).mode & 0o777, 0o664, "the next seat of the group may replace it")
})

test("the command refuses a book of another file, one that names no film, and an address that is no film's", async () => {
  const good = file("good.html", bookOf("2"))
  await Promise.all([
    [[file("v1.html", bookOf("1")), `${DOOR}/7/rain`], /made for another file/],
    [[file("none.html", bookOf(null)), `${DOOR}/7/rain`], /does not say which film/],
    [[file("plain.html", "<p>hello</p>"), `${DOOR}/7/rain`], /does not say which film/],
    [[good, `${DOOR}/7/rain/v2`], /not a film's address/],
    [[good, `${DOOR}/m/a-share`], /not a film's address/],
    [[good, `${DOOR}/7/later`], /no film that opens/],
    [[good, `${DOOR}/7/nothing`], /no film that opens/],
    [[good, `${DOOR}/99/rain`], /No episode carries the number 99/],
    [[join(lab, "absent.html"), `${DOOR}/7/rain`], /ENOENT/],
    [[file("big.html", bookOf("2") + " ".repeat(FILM_BOOK_MAX_BYTES)), `${DOOR}/7/rain`], /at most/],
    [[good], /Usage/],
  ].map(async ([args, says]) => {
    const r = await place(...args)
    assert.equal(r.code, 1, args[1])
    assert.match(r.said, says)
  }))
  assert.deepEqual(readdirSync(books), [sha("2")])
})

test("a film whose name cannot be an address: the command says so and says which name can, and with that name the book is there", async () => {
  const nine = episode(9, { "un-été": { short: "ete", in_force: { version: "v1" }, versions: [version("v1", "9")] } })
  globalThis.__visibleEpisodes = [seven, eight, nine]
  const book = file("ete.html", bookOf("9"))
  for (const name of ["un-été", "un-e\u0301te\u0301", encodeURIComponent("un-été"), "ete"]) {
    const r = await place(book, `${DOOR}/9/${name}`)
    assert.equal(r.code, 1, name)
    assert.match(r.said.normalize("NFC"), /cannot hold the name "un-été".*Write "name": "un-ete" in the film's film\.json/, name)
  }
  assert.match((await place(book, `${DOOR}/9/${encodeURIComponent("Le Cœur, 2e")}`)).said, /Write "name": "le-coeur-2e"/)
  assert.match((await place(book, `${DOOR}/9/日本`)).said, /Give the film such a name/)
  assert.equal(existsSync(join(books, sha("9"))), false)
  episode(9, { "un-été": { name: "un-ete", in_force: { version: "v1" }, versions: [version("v1", "9")] } })
  assert.equal((await place(book, `${DOOR}/9/un-ete`)).code, 0)
  assert.equal((await filmAtAddress("9", "un-ete")).versions[0].book, "/chronicle/film/9/un-ete/book")
  rmSync(join(books, sha("9")), { recursive: true })
  globalThis.__visibleEpisodes = [seven, eight]
})

test("a film whose episode the reader may not open is not found, as one that does not exist", async () => {
  globalThis.__visibleEpisodes = [eight]
  assert.equal(await filmAtAddress("7", "rain"), null)
  assert.equal(await filmAtAddress("7", "nothing"), null)
  globalThis.__visibleEpisodes = [seven, eight]
  assert.ok(await filmAtAddress("7", "rain"))
})

test("an address has one spelling, and no other opens anything", async () => {
  for (const [number, name] of [["07", "rain"], ["7", "rain/v1"], ["7", "rain?x=1"], ["7", "rain/"], ["7", "Rain"], ["7", ".."], ["7", "%72ain"], ["seven", "rain"], ["7 ", "rain"], ["7", "later"]]) {
    assert.equal(await filmAtAddress(number, name), null, `${number}/${name}`)
  }
})

test("when another version comes in force, the book of the earlier one is not shown beside it", async () => {
  episode(7, { rain: { short: "r", in_force: { version: "v3" }, versions: [version("v2", "2"), version("v3", "3")] } })
  assert.deepEqual((await filmAtAddress("7", "rain")).versions.map((v) => v.book), [undefined, undefined])
  episode(7, { rain: { short: "r", in_force: { version: "v2" }, versions: [version("v1", "1"), version("v2", "2")] } })
})

test("a link, a folder and an empty file are no book", async () => {
  mkdirSync(join(books, sha("8")), { recursive: true })
  symlinkSync(filmBookFile(sha("2")), filmBookFile(sha("8")))
  assert.equal(await readFilmBook(sha("8")), null)
  rmSync(filmBookFile(sha("8")))
  writeFileSync(filmBookFile(sha("8")), "")
  assert.equal((await filmAtAddress("8", "snow")).versions[0].book, undefined)
  rmSync(filmBookFile(sha("8")))
  mkdirSync(filmBookFile(sha("8")))
  assert.equal(await readFilmBook(sha("8")), null)
  assert.throws(() => filmBookFile("../../etc/passwd"))
})

test("a book says which film it was made for, and a text that is not one says nothing", () => {
  assert.equal(filmOfBook(bookOf("a", "Rain & “snow”")), sha("a"))
  for (const text of ["", "<p>", bookOf(null), `<tw-passagedata name="companion-data">{</tw-passagedata>`, `<tw-passagedata name="companion-data">null</tw-passagedata>`]) assert.equal(filmOfBook(text), null)
})

test("the policy stands before anything the book holds", () => {
  for (const book of [bookOf("2"), "<script>first()</script><!doctype html>", "\uFEFF <!DOCTYPE HTML PUBLIC \"x\">\n<html><head>", "<!-- a word --><html>", "plain words"]) {
    const framed = framedFilmBook(book)
    assert.ok(framed.startsWith(`<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${FILM_BOOK_POLICY}">`))
    assert.equal(framed.indexOf("first()") > 0, book.includes("first()"))
  }
  assert.ok(FILM_BOOK_POLICY.startsWith("default-src 'none'"))
  assert.ok(!/unsafe-eval|https?:|\*/.test(FILM_BOOK_POLICY))
  assert.ok(!/same-origin|top-navigation|forms|modals|downloads/.test(FILM_BOOK_SANDBOX))
})

test("the page of a book frames no other site, also where the companion's phone page may frame it", () => {
  assert.deepEqual(filmBookHeaders({}).map((h) => [h.source, h.has, h.headers[0].value]), [["/chronicle/film/:episode/:film/book", undefined, "frame-src 'none'"]])
  const both = filmBookHeaders({ MIADI_PHONE_CAPTURE_PUBLIC_URL: "https://phone.example:8443/", MIADI_URL_BASE_INTERNAL: "https://miadi.example" })
  assert.equal(both.length, 2)
  assert.equal(both[1].headers[0].value, "frame-ancestors 'self' https://phone.example:8443; frame-src 'none'")
  assert.deepEqual(both[1].has, [{ type: "host", value: "miadi\\.example" }])
})
