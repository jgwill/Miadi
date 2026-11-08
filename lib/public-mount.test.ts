/**
 * Where the app puts its public mount, and where it leaves a URL alone.
 *
 * Run:
 *   node --experimental-strip-types --experimental-specifier-resolution=node --test lib/public-mount.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import { getPublicMountPrefix, mountChunkUrls, withMount, withoutMount } from "./public-mount.ts";

const origin = "https://gmusicassembly.com";
const under = (url: string) => withMount(url, "/miadi", origin);

test("a pathname is under the mount only at a path boundary", () => {
  assert.equal(getPublicMountPrefix("/miadi"), "/miadi");
  assert.equal(getPublicMountPrefix("/miadi/research"), "/miadi");
  assert.equal(getPublicMountPrefix("/miadianything"), "");
  assert.equal(getPublicMountPrefix("/research"), "");
  assert.equal(getPublicMountPrefix("/"), "");
});

test("a path on this site gains the mount, with its query and fragment", () => {
  assert.equal(under("/research"), "/miadi/research");
  assert.equal(under("/"), "/miadi/");
  assert.equal(under("/search?q=a&b=/x#top"), "/miadi/search?q=a&b=/x#top");
  assert.equal(under(`${origin}/research?_rsc=abc`), `${origin}/miadi/research?_rsc=abc`);
});

test("a URL already under the mount is left alone", () => {
  assert.equal(under("/miadi/research"), "/miadi/research");
  assert.equal(under("/miadi"), "/miadi");
  assert.equal(under("/miadi?x=1"), "/miadi?x=1");
  assert.equal(under(`${origin}/miadi/api/identity/me`), `${origin}/miadi/api/identity/me`);
});

test("anything not a path on this site is left alone", () => {
  for (const url of ["https://example.com/research", "//cdn.example.com/a.js", "relative/path", "?page=2", "#top", "data:text/plain,x", "blob:https://gmusicassembly.com/id", "mailto:a@b.c", `${origin}evil.com/x`]) {
    assert.equal(under(url), url);
  }
});

test("with no mount nothing changes", () => {
  assert.equal(withMount("/research", "", origin), "/research");
});

test("the app's own pathname has no mount", () => {
  assert.equal(withoutMount("/miadi/research"), "/research");
  assert.equal(withoutMount("/miadi"), "/");
  assert.equal(withoutMount("/miadi/"), "/");
  assert.equal(withoutMount("/research"), "/research");
  assert.equal(withoutMount("/miadianything"), "/miadianything");
});

async function throughStream(pieces: string[]): Promise<string> {
  const source = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const piece of pieces) controller.enqueue(new TextEncoder().encode(piece));
      controller.close();
    },
  });
  return new Response(source.pipeThrough(mountChunkUrls("/miadi"))).text();
}

test("chunk URLs in a stream gain the mount, even across pieces", async () => {
  assert.equal(await throughStream(['["/_next/static/a.js"]']), '["/miadi/_next/static/a.js"]');
  assert.equal(await throughStream(['["/_ne', 'xt/static/a.js","/', '_next/b.js"]']), '["/miadi/_next/static/a.js","/miadi/_next/b.js"]');
  assert.equal(await throughStream(['"', '/', '_', 'n', 'e', 'x', 't', '/', 'c']), '"/miadi/_next/c');
});

test("a stream with nothing to change comes through whole", async () => {
  const text = 'a "/research" \\"/_next é ✓ tail"/_nex';
  assert.equal(await throughStream([text]), text);
  assert.equal(await throughStream(['"/miadi/_next/a.js"']), '"/miadi/_next/a.js"');
  assert.equal(await throughStream(['']), '');
});
