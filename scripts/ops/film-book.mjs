#!/usr/bin/env node
/**
 * Puts a film's book beside its film in the Chronicle (jgwill/Miadi#1309).
 *
 *   node scripts/ops/film-book.mjs <book.html> <the film's address> [--dry-run]
 *   node scripts/ops/film-book.mjs a/book.html https://media.sanctuaireagentique.com/587/heard
 *
 * The book then opens at `/chronicle/film/<episode>/<name>/book`, for whoever may open the film. Nothing is restarted.
 * Run again with a newer file, it replaces the book. To take a book away, remove the file it names.
 *
 * It refuses a book that does not say which film it was made for, or that names another file than the version in force:
 * its times would be wrong. MIADI_CHRONICLE_ROOT and MIADI_FILM_BOOKS_DIR name the two folders.
 */

import { createHash } from "node:crypto"
import { chmod, mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import { parseArgs } from "node:util"
import { PIECE_NAME, readPiecesOf } from "../../app/chronicle/lib/pieces.ts"
import { FILM_BOOK_MAX_BYTES, filmBookFile, filmBookPath, filmOfBook } from "../../lib/film-book.mjs"
import { parsePieceAddress, plainPieceName } from "../../lib/piece-address.ts"

class Refused extends Error {}
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex")

/** The name in an address that has the form of a film's and is not one, as a person reads it: "un-été". */
function nameWritten(address) {
  const m = /^https:\/\/\S+?\/\d{1,5}\/([^/?#]+)\/?$/.exec(address.trim())
  try {
    return m && decodeURIComponent(m[1])
  } catch {
    return m[1]
  }
}

/** Why a film with this name has no address and no book, and the name that gives it both. */
const noAddress = (name) => {
  const plain = plainPieceName(name)
  return `An address cannot hold the name "${name}". It holds lowercase letters without accents, digits and hyphens, 80 at most. ${plain ? `Write "name": "${plain}" in the film's film.json` : "Give the film such a name in its film.json"}, then give the address that ends with that name.`
}

/** The film an address names in the Chronicle at `root`, with the SHA-256 of its version in force. */
async function filmNamed(root, address) {
  const named = parsePieceAddress(address)
  const written = named ? null : nameWritten(address)
  if (written && !PIECE_NAME.test(written)) throw new Refused(noAddress(written))
  if (!named || "digest" in named || named.version) throw new Refused(`${address} is not a film's address. It has the form https://media.sanctuaireagentique.com/587/heard.`)
  const folder = new RegExp(`^\\d{4}-\\d{2}-\\d{2}-episode-0*${named.episode}-`)
  const folders = (await readdir(root)).filter((name) => folder.test(name))
  if (folders.length !== 1) throw new Refused(`${folders.length === 0 ? "No episode carries" : "Several episodes carry"} the number ${named.episode} in ${root}.`)
  const dir = path.join(root, folders[0])
  const yaml = await readFile(path.join(dir, "episode.yaml"), "utf8").catch(() => undefined)
  const films = (await readPiecesOf(dir, yaml, named.episode)).filter((piece) => piece.kind === "film" && (piece.name === named.name || piece.shortName === named.name))
  if (films.length === 1 && !PIECE_NAME.test(films[0].name)) throw new Refused(noAddress(films[0].name))
  if (films.length !== 1 || !films[0].href) throw new Refused(`Episode ${named.episode} has no film that opens at ${address}.`)
  const [inForce] = films[0].versions
  return { episode: named.episode, name: films[0].name, title: films[0].title, version: inForce.version, digest: inForce.address.replace("miadi-media:", "") }
}

export async function placeFilmBook({ book, address, dryRun = false, root = process.env.MIADI_CHRONICLE_ROOT || "/srv/miadi/episodes/miadi-chronicle" }) {
  const film = await filmNamed(root, address)
  const bytes = await readFile(book)
  if (bytes.length > FILM_BOOK_MAX_BYTES) throw new Refused(`The book is ${bytes.length} bytes, and a page draws at most ${FILM_BOOK_MAX_BYTES}.`)
  const said = filmOfBook(bytes.toString("utf8"))
  if (!said) throw new Refused(`${book} does not say which film it was made for. A book built by the command \`companion\` does.`)
  if (said !== film.digest) throw new Refused(`This book was made for another file: it names ${said}, and ${film.version ?? "the version"} in force of "${film.title}" is ${film.digest}. Build the book again from the version in force.`)
  const file = filmBookFile(film.digest)
  const before = await readFile(file).then(sha256, () => null)
  const placed = { film, file, opens: filmBookPath(film.episode, film.name), sha256: sha256(bytes), bytes: bytes.length, before, dryRun }
  if (dryRun || before === placed.sha256) return placed
  await mkdir(path.dirname(file), { recursive: true })
  // Written whole beside it, then put in its place: a page never reads half a book.
  const next = `${file}.${process.pid}`
  try {
    await writeFile(next, bytes, { flag: "wx" })
    await chmod(next, 0o664)
    await rename(next, file)
  } catch (error) {
    await rm(next, { force: true })
    throw error
  }
  return placed
}

if (process.argv[1] && import.meta.filename === path.resolve(process.argv[1])) {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { "dry-run": { type: "boolean" } } })
    if (positionals.length !== 2) throw new Refused("Usage: node scripts/ops/film-book.mjs <book.html> <the film's address> [--dry-run]")
    const p = await placeFilmBook({ book: positionals[0], address: positionals[1], dryRun: values["dry-run"] })
    console.log(`${p.film.title}${p.film.version ? `, ${p.film.version}` : ""}`)
    console.log(p.before === p.sha256 ? "This book is already there." : p.dryRun ? `Would ${p.before ? "replace the book" : "put the book"} there.` : p.before ? `Replaced the book ${p.before}.` : "The book is in its place.")
    console.log(`  file   ${p.file}\n  sha256 ${p.sha256}, ${p.bytes} bytes\n  opens  ${p.opens}`)
  } catch (error) {
    if (!(error instanceof Refused) && !error?.code) throw error
    console.error(error.message)
    process.exitCode = 1
  }
}
