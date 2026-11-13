/**
 * A door's Location reaches its page behind a prefix and at the root.
 *
 * Run:
 *   node --experimental-strip-types --test lib/door-location.test.ts
 *
 * Ref: jgwill/Miadi#879, jgwill/Miadi#968
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { doorRelative } from "./door-location.ts"

const at = (door: string, location: string) => new URL(doorRelative(location), door).href

test("behind /miadi the page keeps the prefix; at the root it is the same path", () => {
  const route = "/research?ref=inquiry%3Af6938a49-d7d5-4d64-bd47-fd2004f38865"
  assert.equal(at("https://gmusicassembly.com/miadi/api/chronicle/open?uri=x", route), `https://gmusicassembly.com/miadi${route}`)
  assert.equal(at("http://127.0.0.1:3335/api/chronicle/open?uri=x", route), `http://127.0.0.1:3335${route}`)
  assert.equal(at("https://gmusicassembly.com/miadi/api/chronicle/open?uri=x", "/chronicle/564#s5"), "https://gmusicassembly.com/miadi/chronicle/564#s5")
})

test("an absolute URL and a scheme-relative one are kept", () => {
  for (const url of ["https://github.com/jgwill/Miadi/blob/main/SPEC.md", "//example.test/x"]) assert.equal(doorRelative(url), url)
})
