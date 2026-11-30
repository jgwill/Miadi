import assert from "node:assert/strict"
import test from "node:test"
import {
  canonicalTmuxRef,
  extractTmuxUris,
  findTextReferences,
  isTmuxUri,
  linkBareReferences,
  parseTmuxUri,
  tmuxCitation,
  tmuxCockpitRoute,
  tmuxHostMatches,
  tmuxOpenRoute,
  transformDirectives,
} from "../dist/references.js"
import { resolveTmuxRefForTerminal } from "../dist/chronicle-terminal.js"

const SESSION = "mino-t3-2611071211-fork1-t5-miadi-film-apt-2611071058"
const CITED = `miadi-tmux://mia@gaia:${SESSION}`

test("the address Guillaume cited in e7db5c7f parses, // accepted and dropped", () => {
  assert.equal(isTmuxUri(CITED), true)
  assert.equal(isTmuxUri("miadi-prototype:x"), false)
  const parsed = parseTmuxUri(CITED)
  assert.deepEqual(
    [parsed.account, parsed.host, parsed.session, parsed.id, parsed.canonical],
    ["mia", "gaia", SESSION, `mia@gaia:${SESSION}`, `miadi-tmux:mia@gaia:${SESSION}`],
  )
  assert.equal(tmuxCitation(parsed), CITED)
  assert.equal(canonicalTmuxRef(parsed), `miadi-tmux:mia@gaia:${SESSION}`)
})

test("a / between host and session is the same address: the spelling a URL parser reads after //", () => {
  const clicked = "miadi-tmux://mia@eury/t3-eury-mia-preparer-jamai-261111"
  const parsed = parseTmuxUri(clicked)
  assert.deepEqual(
    [parsed.account, parsed.host, parsed.session, parsed.canonical],
    ["mia", "eury", "t3-eury-mia-preparer-jamai-261111", "miadi-tmux:mia@eury:t3-eury-mia-preparer-jamai-261111"],
  )
  assert.equal(parseTmuxUri("miadi-tmux:mia@eury/t3?mc.show=card#x").canonical, "miadi-tmux:mia@eury:t3?mc.show=card#x")
  for (const bad of ["miadi-tmux://mia@eury/a/b", "miadi-tmux://mia@eury/", "miadi-tmux://eury/t3", "miadi-tmux://t3-eury-mia-preparer-jamai-261111"]) {
    assert.equal(parseTmuxUri(bad), null, bad)
  }
  assert.deepEqual(extractTmuxUris(`see ${clicked}.`), [clicked])
  assert.deepEqual(findTextReferences(`see ${clicked}.`).filter((r) => r.kind === "tmux").map((r) => r.uri), [clicked])
})

test("a full host name is kept and lowercased; options and fragment fold", () => {
  const parsed = parseTmuxUri("miadi-tmux:mia@Gaia.Example.net:t8-a?mc.label=the%20seat&x=1#here")
  assert.equal(parsed.host, "gaia.example.net")
  assert.deepEqual(parsed.options, { label: "the seat" })
  assert.deepEqual(parsed.query, { x: "1" })
  assert.equal(parsed.fragment, "here")
  assert.equal(parsed.canonical, "miadi-tmux:mia@gaia.example.net:t8-a?x=1&mc.label=the%20seat#here")
})

test("only what tmux and a Unix account can spell is an address", () => {
  for (const bad of [
    "miadi-tmux:gaia:session", // no account
    "miadi-tmux:mia@gaia", // no session
    "miadi-tmux:mia@:session", // no host
    "miadi-tmux:@gaia:session",
    "miadi-tmux:mia@gaia:", // an empty session
    "miadi-tmux:mia@gaia:-session", // a flag
    "miadi-tmux:mia@gaia:=session", // tmux's exact-match prefix
    "miadi-tmux:mia@gaia:a:b", // tmux has no : in a name
    "miadi-tmux:mia@gaia:a.b", // nor a .
    "miadi-tmux:mia@gaia:a%3Bb", // encoded, and still not a name
    "miadi-tmux:mia@gaia:a;b",
    "miadi-tmux:mia@gaia:a$(b)",
    "miadi-tmux:mia@gaia:a`b`",
    "miadi-tmux:mia@gaia:a b",
    "miadi-tmux:mia@gaia:a\u001b[0mb",
    "miadi-tmux:-oProxy@gaia:a", // an account that reads as a flag
    "miadi-tmux:mia@-oProxy:a", // a host that reads as a flag
    "miadi-tmux:mia@ga..ia:a",
    "miadi-tmux:mi a@gaia:a",
  ]) {
    assert.equal(parseTmuxUri(bad), null, bad)
  }
})

test("a short name and a full name are one host; another name is another host", () => {
  assert.equal(tmuxHostMatches("gaia", "gaia"), true)
  assert.equal(tmuxHostMatches("gaia", "gaia.example.net"), true)
  assert.equal(tmuxHostMatches("gaia.example.net", "GAIA"), true)
  assert.equal(tmuxHostMatches("ilex", "gaia"), false)
  assert.equal(tmuxHostMatches("", ""), false)
})

test("the cockpit route opens the session full screen, the door carries the address", () => {
  const parsed = parseTmuxUri(CITED)
  assert.equal(tmuxCockpitRoute(parsed), `/tide?mux=tmux&session=${SESSION}&full=1`)
  assert.equal(tmuxOpenRoute(parsed), `/api/chronicle/open?uri=${encodeURIComponent(`miadi-tmux:mia@gaia:${SESSION}`)}`)
})

test("text finds it bare, as a link and as a directive; a sentence's period stays out; code is not a reference", () => {
  const text = `Cited in ${CITED}. [the seat](miadi-tmux:mia@gaia:t8-a) and {{ miadi-tmux:jgi@ilex:t1 | show=card }} and \`miadi-tmux:mia@gaia:inline\``
  const found = findTextReferences(text).filter((r) => r.kind === "tmux")
  assert.deepEqual(found.map((r) => r.uri), [CITED, "miadi-tmux:mia@gaia:t8-a", "miadi-tmux:jgi@ilex:t1"])
  assert.deepEqual(extractTmuxUris(text), [CITED, "miadi-tmux:mia@gaia:t8-a", "miadi-tmux:jgi@ilex:t1"], "a directive's chip needs its answer too; inline code stays out")
  assert.equal(findTextReferences("miadi-tmux:nope").filter((r) => r.kind === "tmux").length, 0)
})

test("a directive folds into a link with the session as its words", () => {
  const folded = transformDirectives("{{ miadi-tmux://mia@gaia:t8-a | show=card }}")
  assert.equal(folded, "[t8-a](miadi-tmux:mia@gaia:t8-a?mc.show=card)")
  assert.match(linkBareReferences(`see ${CITED}.`), new RegExp(`\\]\\(${CITED.replace(/[/]/g, "\\/")}\\)\\.$`))
})

test("inquiry-weave resolve names the door on each front and the address to cite", () => {
  const bases = { local: "http://127.0.0.1:3335", internal: null, public: "https://front.example" }
  const result = resolveTmuxRefForTerminal(CITED, { bases })
  assert.equal(result.citation, CITED)
  assert.deepEqual(result.destinations.map((d) => d.label), ["tmux·local", "tmux·public"])
  assert.equal(result.shareable, `https://front.example/api/chronicle/open?uri=${encodeURIComponent(`miadi-tmux:mia@gaia:${SESSION}`)}`)
  assert.equal(resolveTmuxRefForTerminal("miadi-tmux:nope", { bases }), null)
})
