import assert from "node:assert/strict"
import test from "node:test"
import { mkdtemp, mkdir, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { HostProvider, MediaError } from "../dist/index.js"
import { conformanceCases } from "../dist/conformance.js"

const root = await mkdtemp(path.join(tmpdir(), "media-provider-host-"))
const captures = path.join(root, "episode", "captures")
await mkdir(captures, { recursive: true })
const host = new HostProvider({ id: "test-disk", root: path.join(root, "store"), referenceRoots: [captures] })

for (const c of conformanceCases(() => host)) test(`host: ${c.name}`, c.run)

test("host: references a file where it is, inside its reference roots only", async () => {
  const take = path.join(captures, "take-01.m4a")
  await writeFile(take, "a take shot on the phone")
  const c = await host.reference(take)
  assert.equal(c.origin, "referenced")
  assert.equal(c.key, take)
  assert.equal(c.bytes, 24)
  assert.match(c.digest, /^[0-9a-f]{64}$/)
  await assert.rejects(() => host.reference(path.join(root, "elsewhere.m4a")), (e) => e instanceof MediaError && e.code === "refused_key")
  await assert.rejects(() => host.delete(take), (e) => e.code === "refused_key")
})

test("host: a key cannot leave the root", async () => {
  await assert.rejects(() => host.head("../../etc/passwd"), (e) => e.code === "invalid_key")
})
