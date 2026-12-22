import assert from "node:assert/strict"
import test from "node:test"
import { validateConfig, resolvePlacement, renderPath, mimeClassOf, MediaError } from "../dist/index.js"

// Guillaume's example of 2026-12-22, as the specification writes it.
const G = "person:guillaume"
export const example = {
  providers: [
    { id: "gaia-disk", kind: "host", scope: "factory", settings: { root: "/srv/miadi/media" } },
    { id: "factory-r2", kind: "r2", scope: "factory", credential_ref: "MIADI_MEDIA_R2_FACTORY", signed_read_seconds: 300, settings: { bucket: "miadi-media" } },
    { id: "guillaume-dropbox", kind: "dropbox", scope: "person", owner: G, credential_ref: "MIADI_MEDIA_DROPBOX_GUILLAUME", settings: { access: "full", write_roots: ["/Apps/Miadi", "/Medias/Miadi"] } },
  ],
  placement: [
    { id: "default", scope: "factory", mode: "hold", layout: "digest", providers: ["gaia-disk"] },
    { id: "takes", scope: "person", owner: G, stage: "working", nature: "take", mode: "reference", providers: ["guillaume-dropbox"] },
    { id: "working", scope: "person", owner: G, stage: "working", mode: "hold", layout: "named", path: "/Apps/Miadi/episodes/{episode}/{name}", providers: ["guillaume-dropbox"] },
    { id: "produced", scope: "person", owner: G, stage: "produced", mode: "hold", layout: "digest", providers: ["factory-r2"] },
    { id: "distributed", scope: "person", owner: G, stage: "distributed", mode: "hold", layout: "named", path: "/Medias/Miadi/{production}/{title}.{ext}", providers: ["guillaume-dropbox"] },
  ],
}

const problems = (input) => {
  try {
    validateConfig(input)
    return []
  } catch (e) {
    assert.ok(e instanceof MediaError && e.code === "invalid_config", String(e))
    return e.details
  }
}

test("Guillaume's example validates", () => {
  assert.deepEqual(problems(example), [])
})

test("placement chooses by stage, nature and scope", () => {
  const { placement } = validateConfig(example)
  assert.equal(resolvePlacement(placement, { owner: G, stage: "working", nature: "take" }, "reference").id, "takes")
  assert.equal(resolvePlacement(placement, { owner: G, stage: "working", nature: "take" }, "hold").id, "working")
  assert.equal(resolvePlacement(placement, { owner: G, stage: "produced", nature: "rendering", mimeType: "video/mp4" }, "hold").id, "produced")
  assert.equal(resolvePlacement(placement, { owner: G, stage: "distributed" }, "hold").id, "distributed")
  assert.equal(resolvePlacement(placement, { owner: "person:iggy", stage: "produced" }, "hold").id, "default", "another person's media falls to the factory rule")
})

test("the narrowest scope wins, then the rule matching more fields", () => {
  const rules = [
    { id: "f", scope: "factory", mode: "hold", providers: ["a"] },
    { id: "fv", scope: "factory", mime_class: "video", mode: "hold", providers: ["a"] },
    { id: "p", scope: "person", owner: G, mode: "hold", providers: ["a"] },
    { id: "e", scope: "episode", episode: "591", mode: "hold", providers: ["a"] },
    { id: "s", scope: "set", set: "eva8", mode: "hold", providers: ["a"] },
  ]
  assert.equal(resolvePlacement(rules, { stage: "produced", mimeType: "video/mp4" }).id, "fv")
  assert.equal(resolvePlacement(rules, { owner: G, stage: "produced", mimeType: "video/mp4" }).id, "p")
  assert.equal(resolvePlacement(rules, { owner: G, episode: "591", stage: "produced" }).id, "e")
  assert.equal(resolvePlacement(rules, { owner: G, episode: "591", set: "eva8", stage: "produced" }).id, "s")
})

test("the configuration lists every problem it finds", () => {
  const bad = {
    providers: [
      { id: "Disk", kind: "host", scope: "factory" },
      { id: "r2", kind: "r2", scope: "factory", credential_ref: "sk-live-123" },
      { id: "dbx", kind: "dropbox", scope: "person" },
    ],
    placement: [
      { scope: "person", owner: G, stage: "working", mode: "hold", providers: ["r2"] },
      { scope: "person", owner: G, nature: "take", mode: "hold", providers: ["r2"] },
      { scope: "factory", mode: "hold", layout: "named", providers: ["nowhere"] },
    ],
  }
  const p = problems(bad)
  const has = (s) => assert.ok(p.some((x) => x.includes(s)), `expected a problem containing: ${s}\n${p.join("\n")}`)
  has("id is lowercase")
  has("credential_ref is a variable name")
  has("names its owner")
  has("needs a path template")
  has("provider nowhere is not configured")
  has("neither would win")
})

test("a person's provider serves only that person's rules", () => {
  const p = problems({
    providers: [
      { id: "disk", kind: "host", scope: "factory" },
      { id: "dbx", kind: "dropbox", scope: "person", owner: G },
    ],
    placement: [
      { scope: "factory", mode: "hold", providers: ["disk", "dbx"] },
      { scope: "person", owner: "person:iggy", mode: "hold", providers: ["dbx"] },
    ],
  })
  assert.ok(p.some((x) => x.includes("only a rule for that person")))
  assert.ok(p.some((x) => x.includes("belongs to another person")))
})

test("a named key is built from safe segments and never climbs", () => {
  assert.equal(renderPath("/Medias/Miadi/{production}/{title}.{ext}", { production: "Eva Eight", title: "Part 2", ext: "mp4" }), "/Medias/Miadi/Eva Eight/Part 2.mp4")
  assert.equal(renderPath("/Apps/Miadi/episodes/{episode}/{name}", { episode: "591", name: "../../etc/passwd" }), "/Apps/Miadi/episodes/591/..-..-etc-passwd")
  assert.throws(() => renderPath("/x/{production}", { production: ".." }), (e) => e.code === "invalid_key")
  assert.throws(() => renderPath("/x/{production}", {}), (e) => e.code === "invalid_key")
  assert.equal(mimeClassOf("video/mp4"), "video")
  assert.equal(mimeClassOf("application/octet-stream"), undefined)
})
