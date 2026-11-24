/**
 * The return a sign-in carries stays on this site.
 *
 * Run:
 *   node --experimental-strip-types --test lib/community/return-path.test.ts
 *
 * Ref: jgwill/Miadi#709
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { isPlaceToReturnTo, registerHref, returnPathFrom, safeReturnPath, signInHref } from "./return-path.ts"

test("a path on this site is kept whole, with its query and fragment", () => {
  assert.equal(safeReturnPath("/ceremony/abc"), "/ceremony/abc")
  assert.equal(safeReturnPath("/e?p=%2Fsrv%2Fmiadi%2Fa.md&mode=source"), "/e?p=%2Fsrv%2Fmiadi%2Fa.md&mode=source")
  assert.equal(safeReturnPath("/chronicle/ep709?file=notes.md#top"), "/chronicle/ep709?file=notes.md#top")
})

test("anything that could leave the site is dropped", () => {
  for (const value of [
    "https://evil.example/x",
    "//evil.example/x",
    "/\\evil.example",
    "\\\\evil.example",
    "javascript:alert(1)",
    "ceremony/abc",
    "/ceremony\n/abc",
    "",
    null,
    undefined,
    42,
  ]) {
    assert.equal(safeReturnPath(value), null, String(value))
  }
})

test("the sign-in and register pages are never a return, so nothing loops", () => {
  for (const value of ["/me", "/me/", "/me?next=/x", "/register", "/register?code=ABCDEFGH"]) {
    assert.equal(safeReturnPath(value), null, value)
  }
  assert.equal(safeReturnPath("/members"), "/members")
})

test("the doors carry the return, and only a good one", () => {
  assert.equal(signInHref("/ceremony/abc"), "/me?next=%2Fceremony%2Fabc")
  assert.equal(signInHref("https://evil.example"), "/me")
  assert.equal(signInHref(undefined), "/me")
  assert.equal(registerHref("/ceremony/abc"), "/register?next=%2Fceremony%2Fabc")
  assert.equal(registerHref("/ceremony/abc", "ABCDEFGH"), "/register?code=ABCDEFGH&next=%2Fceremony%2Fabc")
  assert.equal(registerHref(null), "/register")
})

test("a page reads its return back from its own address", () => {
  assert.equal(returnPathFrom("?next=%2Fceremony%2Fabc"), "/ceremony/abc")
  assert.equal(returnPathFrom("?next=%2F%2Fevil.example"), null)
  assert.equal(returnPathFrom(new URLSearchParams("code=X")), null)
})

test("someone already signed in is offered a way back to a page, never to the site's first page", () => {
  assert.equal(isPlaceToReturnTo("/circles/abc"), true)
  assert.equal(isPlaceToReturnTo("/tide?mux=tmux&session=t8"), true)
  assert.equal(isPlaceToReturnTo("/"), false)
  assert.equal(isPlaceToReturnTo("/?from=mail"), false)
  assert.equal(isPlaceToReturnTo(null), false)
  assert.equal(isPlaceToReturnTo("https://evil.example/"), false)
  // Signing in from the first page still returns there: only the offer to someone signed in is dropped.
  assert.equal(signInHref("/"), "/me?next=%2F")
})
