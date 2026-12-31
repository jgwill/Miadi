// Prompts copied to their system path, every version in order, with a ledger (jgwill/Miadi#1206).
// Offline: the provider is a stub that numbers versions and moves labels as the real one does.

import test from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { birthMessage, birthOf, migratePrompts } from "../dist/migrate.js"

const sha = (t) => createHash("sha256").update(t, "utf8").digest("hex")
const now = () => new Date("2026-12-30T12:00:00Z")

function fake(store, options = {}) {
  const writes = []
  const list = (prefix) => Object.entries(store).filter(([n]) => n.startsWith(prefix)).map(([name, vs]) => ({ name, versions: vs.map((v) => v.version), labels: vs.flatMap((v) => v.labels), tags: vs[0]?.tags ?? [], type: vs[0]?.type ?? "text" }))
  return {
    writes,
    deps: {
      now,
      provider: { promptsUnder: async (_d, prefix) => list(prefix) },
      writer: {
        async promptText(_d, name, sel) {
          const v = store[name]?.find((x) => x.version === sel.version)
          return v ? { name, type: "text", tags: [], ...v, labels: [...v.labels, ...(v === store[name].at(-1) ? ["latest"] : [])], text: options.corrupt?.(name, v) ?? v.text } : null
        },
        async createPrompt(_d, draft) {
          if (options.failAt && writes.length === options.failAt) throw new Error("the provider answered 500")
          const vs = (store[draft.name] ??= [])
          for (const l of draft.labels ?? []) for (const o of vs) o.labels = o.labels.filter((x) => x !== l)
          const version = (vs.at(-1)?.version ?? 0) + 1
          vs.push({ version, text: draft.text, labels: [...(draft.labels ?? [])], tags: draft.tags ?? [], config: draft.config, commitMessage: draft.commitMessage })
          writes.push(draft)
          return { name: draft.name, version }
        },
      },
    },
  }
}

const iggy = () => ({
  "guillaume/iggy/soul": [
    { version: 1, text: "soul one", labels: [], tags: ["iggy"], config: { a: 1, b: 2 }, commitMessage: "first" },
    { version: 2, text: "soul two", labels: ["production", "read-back"], tags: ["iggy"] },
    { version: 3, text: "soul three", labels: ["draft"], tags: ["iggy"] },
  ],
  "guillaume/scratchpads/261114": [{ version: 2, text: "the pad", labels: ["production"] }],
  "guillaume/mia/tests/proof": [{ version: 1, text: "a proof that stays", labels: [] }],
  "miadi/voice": [{ version: 1, text: "institutional", labels: ["production"] }],
})
const options = { domain: "ceremony", prefix: "guillaume/", exclude: ["guillaume/mia/tests/"] }

test("a plan writes nothing, and names every version with the number it will have", async () => {
  const { deps, writes } = fake(iggy())
  const r = await migratePrompts(deps, options)
  assert.equal(writes.length, 0)
  assert.equal(r.prompts, 2)
  assert.deepEqual(r.rows.map((x) => [x.old, x.oldVersion, x.newVersion, x.state]), [
    ["guillaume/iggy/soul", 1, 1, "to-copy"],
    ["guillaume/iggy/soul", 2, 2, "to-copy"],
    ["guillaume/iggy/soul", 3, 3, "to-copy"],
    ["guillaume/scratchpads/261114", 2, 1, "to-copy"],
  ])
})

test("every version is copied in order with its text, config, tags and labels, and the old names are untouched", async () => {
  const store = iggy()
  const before = structuredClone(store)
  const { deps } = fake(store)
  const seen = []
  const r = await migratePrompts(deps, { ...options, send: true, onRow: (row) => void seen.push(row) })
  assert.deepEqual(r.stopped, [])
  assert.deepEqual(seen, r.rows)
  const soul = store["u/guillaume/iggy/soul"]
  assert.deepEqual(soul.map((v) => [v.version, v.text, v.labels]), [[1, "soul one", []], [2, "soul two", ["production", "read-back"]], [3, "soul three", ["draft"]]])
  assert.deepEqual(soul[0].config, { a: 1, b: 2 })
  assert.deepEqual(soul[0].tags, ["iggy"])
  assert.equal(soul[0].commitMessage, "migrated from guillaume/iggy/soul@v1 (2026-12-30): first")
  assert.deepEqual(birthOf(store["u/guillaume/scratchpads/261114"][0]), { name: "guillaume/scratchpads/261114", version: 2 })
  for (const row of r.rows) {
    assert.equal(row.state, "copied")
    assert.equal(row.systemPath, `/${row.new}`)
    assert.equal(row.sha256, sha(before[row.old].find((v) => v.version === row.oldVersion).text))
  }
  for (const name of Object.keys(before)) assert.deepEqual(store[name], before[name], `${name} is as it was`)
  assert.equal("u/guillaume/mia/tests/proof" in store, false)
  assert.equal("u/miadi/voice" in store, false)
})

test("a run that stopped is finished by the next one, which copies nothing twice", async () => {
  const store = iggy()
  const first = await migratePrompts(fake(store, { failAt: 2 }).deps, { ...options, send: true })
  assert.equal(first.stopped[0].name, "guillaume/iggy/soul")
  assert.match(first.stopped[0].reason, /500/)
  assert.equal(store["u/guillaume/iggy/soul"].length, 2)
  const again = fake(store)
  const second = await migratePrompts(again.deps, { ...options, send: true })
  assert.deepEqual(second.stopped, [])
  assert.deepEqual(second.rows.filter((r) => r.old.endsWith("soul")).map((r) => r.state), ["already-copied", "already-copied", "copied"])
  const third = fake(store)
  assert.equal((await migratePrompts(third.deps, { ...options, send: true })).rows.every((r) => r.state === "already-copied"), true)
  assert.equal(third.writes.length, 0)
})

test("a version written at the old name after the move is copied, unless the new name went on without it", async () => {
  const store = iggy()
  await migratePrompts(fake(store).deps, { ...options, send: true })
  store["guillaume/iggy/soul"].push({ version: 4, text: "soul four", labels: ["production"], tags: ["iggy"] })
  await migratePrompts(fake(store).deps, { ...options, send: true })
  assert.equal(store["u/guillaume/iggy/soul"].at(-1).text, "soul four")
  store["u/guillaume/iggy/soul"].push({ version: 5, text: "written here", labels: [], tags: ["iggy"], commitMessage: "Iggy's own" })
  store["guillaume/iggy/soul"].push({ version: 5, text: "written there", labels: [], tags: ["iggy"] })
  const { deps, writes } = fake(store)
  const r = await migratePrompts(deps, { ...options, send: true })
  assert.match(r.stopped[0].reason, /a person's to say/)
  assert.equal(writes.length, 0)
})

test("a copy that does not read back the same stops that name and leaves it out of the ledger; a chat prompt is not copied", async () => {
  const store = iggy()
  const r = await migratePrompts(fake(store, { corrupt: (name, v) => (name === "u/guillaume/iggy/soul" && v.version === 2 ? "changed" : undefined) }).deps, { ...options, send: true })
  assert.match(r.stopped[0].reason, /the two texts differ/)
  assert.deepEqual(r.rows.map((x) => [x.old, x.oldVersion]), [["guillaume/iggy/soul", 1], ["guillaume/scratchpads/261114", 2]])
  const chat = fake({ "guillaume/iggy/chat": [{ version: 1, text: "x", labels: [], type: "chat" }] })
  assert.match((await migratePrompts(chat.deps, { ...options, send: true })).stopped[0].reason, /chat/)
  assert.equal(chat.writes.length, 0)
})

test("only a person's folder is moved, and a long message keeps where it came from", async () => {
  for (const prefix of ["", "guillaume", "u/guillaume/", "/u/guillaume/", "Guillaume/"]) await assert.rejects(migratePrompts(fake({}).deps, { ...options, prefix }), /folder/)
  const long = birthMessage("guillaume/iggy/soul", 12, "2026-12-30", "x".repeat(900))
  assert.equal(long.length, 500)
  assert.deepEqual(birthOf({ commitMessage: long }), { name: "guillaume/iggy/soul", version: 12 })
  assert.equal(birthOf({ commitMessage: "Written through the factory (Iggy, on Miadi)" }), null)
})
