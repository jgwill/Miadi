// A scholarly work is cited by its own identifier (Episode 560 PT4, academic writing at the desk).
import { test } from "node:test"
import assert from "node:assert/strict"
import { addCard, cite, parseCitationAddress, validateDesk } from "../dist/index.js"
import { sampleDesk } from "./fixtures.mjs"

test("a DOI, in either spelling, is one work", () => {
  for (const a of ["doi:10.1080/14623528.2014.936701", "https://doi.org/10.1080/14623528.2014.936701"]) {
    assert.deepEqual(parseCitationAddress(a), { kind: "work", canonical: "doi:10.1080/14623528.2014.936701", work: { scheme: "doi", id: "10.1080/14623528.2014.936701" } })
  }
})

test("an ISBN is cited only when its check digit holds", () => {
  // Open Library holds this ISBN under two Fernwood books of 2008 (Wilson's, Diab's): the
  // parser checks the digit; which work it names is the registry's to answer (works.ts).
  assert.equal(parseCitationAddress("isbn:978-1-55266-281-6")?.canonical, "isbn:9781552662816")
  assert.equal(parseCitationAddress("isbn:0-596-10016-7")?.canonical, "isbn:0596100167")
  assert.equal(parseCitationAddress("isbn:978-1-55266-281-7"), null)
})

test("any other URL stays refused, the factory's own pages first among them", () => {
  assert.equal(parseCitationAddress("https://www.fernwoodpublishing.ca/book/research-is-ceremony"), null)
  assert.equal(parseCitationAddress("https://miadi-review-service.vercel.app/review/d7dcde0c-8ab2-4cd7-98d6-a2a937ff28fd"), null)
  assert.equal(parseCitationAddress("http://doi.org/10.1080/14623528.2014.936701"), null)
})

test("a card cites a work as it cites the chronicle, by address only", () => {
  let desk = addCard(sampleDesk(), { id: "claim-1", surface: "my-take", at: "2026-10-31T10:00:00-04:00", text: "Research is ceremony." })
  desk = cite(desk, "claim-1", { address: "isbn:9781552662816", claimStatus: "verified" })
  assert.deepEqual(validateDesk(desk).errors, [])
  const refused = structuredClone(desk)
  refused.cards.find((c) => c.id === "claim-1").cites.push({ address: "Wilson 2008, p. 7" })
  assert.deepEqual(validateDesk(refused).errors.map((e) => e.code), ["invalid_address"])
})
