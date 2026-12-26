// The one other address that may frame Miadi (jgwill/Miadi#1435). Set up Next's server globals for node --test.
import "next/dist/server/node-environment-baseline.js"
import { unstable_getResponseFromNextConfig } from "next/experimental/testing/server.js"
import assert from "node:assert/strict"
import { test } from "node:test"
import { phonePageFrameHeaders } from "../lib/phone-page-frame.mjs"
import nextConfig from "../next.config.mjs"

const env = { MIADI_PHONE_CAPTURE_PUBLIC_URL: "https://phone.example:8443/", MIADI_URL_BASE_INTERNAL: "https://miadi.internal.example" }
const shared = (await nextConfig.headers()).filter(({ has }) => !has)
const answer = async (url, given = env) => (await unstable_getResponseFromNextConfig({
  url, headers: { host: new URL(url).host }, nextConfig: { ...nextConfig, headers: async () => [...shared, ...phonePageFrameHeaders(given)] },
})).headers

for (const path of ["/", "/chronicle/598", "/chronicle/598/chapter-02", "/ceremony/5a60", "/v?p=/srv/a.md", "/me"]) {
  test(`the phone page may frame ${path} at the private address`, async () => {
    const headers = await answer(`https://miadi.internal.example${path}`)
    assert.equal(headers.get("Content-Security-Policy"), "frame-ancestors 'self' https://phone.example:8443")
    assert.equal(headers.get("X-Frame-Options"), "SAMEORIGIN")
  })
}

for (const path of ["/api/health", "/api/chronicle/episodes/598/files/a.html", "/v/asset/story.html", "/chronicle/books/first", "/chronicle/598/book/first"]) {
  test(`${path} keeps its own rule`, async () => {
    const headers = await answer(`https://miadi.internal.example${path}`)
    assert.equal(headers.get("Content-Security-Policy"), null)
    assert.equal(headers.get("X-Frame-Options"), "SAMEORIGIN")
  })
}

test("the public address, and one that only resembles the private one, name no private machine", async () => {
  for (const url of ["https://miadi.example/chronicle/598", "https://miadi-internal-example.test/chronicle/598", "https://miadi.internal.example.test/chronicle/598"]) {
    const headers = await answer(url)
    assert.equal(headers.get("Content-Security-Policy"), null, url)
    assert.equal(headers.get("X-Frame-Options"), "SAMEORIGIN", url)
  }
})

test("a host that names neither, one, or an address that is not https adds nothing", () => {
  assert.deepEqual(phonePageFrameHeaders({}), [])
  assert.deepEqual(phonePageFrameHeaders({ MIADI_PHONE_CAPTURE_PUBLIC_URL: env.MIADI_PHONE_CAPTURE_PUBLIC_URL }), [])
  assert.deepEqual(phonePageFrameHeaders({ MIADI_URL_BASE_INTERNAL: env.MIADI_URL_BASE_INTERNAL }), [])
  assert.deepEqual(phonePageFrameHeaders({ ...env, MIADI_PHONE_CAPTURE_PUBLIC_URL: "http://phone.example" }), [])
  assert.deepEqual(phonePageFrameHeaders({ ...env, MIADI_PHONE_CAPTURE_PUBLIC_URL: "phone.example; script-src *" }), [])
})
