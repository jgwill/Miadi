// Shared browser defaults (jgwill/Miadi#1435). Set up Next's server globals for node --test.
import "next/dist/server/node-environment-baseline.js"
import { unstable_getResponseFromNextConfig } from "next/experimental/testing/server.js"
import assert from "node:assert/strict"
import { test } from "node:test"
import nextConfig from "../next.config.mjs"

test("Next omits the framework identification header", () => {
  assert.equal(nextConfig.poweredByHeader, false)
})

for (const path of ["/", "/chronicle/598/chapter-02", "/api/health", "/favicon.ico", "/v/asset/story.html"]) {
  test(`browser protections apply to ${path}`, async () => {
    const { headers } = await unstable_getResponseFromNextConfig({
      url: `https://miadi.test${path}`,
      nextConfig,
    })
    assert.equal(headers.get("X-Content-Type-Options"), "nosniff")
    assert.equal(headers.get("X-Frame-Options"), "SAMEORIGIN")
  })
}
