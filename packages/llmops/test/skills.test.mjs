// The commons and the way to it: the package, what the gate strips, the approvals, the permissions, publication (jgwill/Miadi#1206).
// Offline: the registry, the ledger and the people are stubs. Every name and address below is invented.

import test from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { mkdtemp, readFile, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createAgentService, promptScopeOf } from "../dist/agent-service.js"
import { createSkillService, fileSkillLedger, langfuseSkillRegistry, memorySkillLedger, NO_SKILL_HOLDS, packageDigest, parseSkillFrontmatter, personalIn, providerFileHash, secretsIn, skillPackage, SkillRegistryError, stripText, verifyVersion } from "../dist/skills/index.js"

const sha = (t) => createHash("sha256").update(t, "utf8").digest("hex")
const TRACE = "0123456789abcdef0123456789abcdef"

const LEA = { id: "node:human:1789700000001:aaaaaa", name: "Léa Tremblay", being: "human" }
const ORIN = { id: "node:agent:1789700000002:bbbbbb", name: "Orin", being: "agent", comesFrom: ["Léa Tremblay"] }
const SAM = { id: "node:human:1789700000003:cccccc", name: "Sam Okafor", being: "human" }
const PIA = { id: "node:human:1789700000004:dddddd", name: "Pia Roy", being: "human" }
const KNOWN = [
  { name: LEA.name, being: "human", handles: ["leatrem"] },
  { name: ORIN.name, being: "agent" },
  { name: SAM.name, being: "human" },
  { name: "William’s phone account", being: "human", handles: ["u0_a194"] },
  { name: "Jo (Joanne)", being: "human" },
  { name: "swarm", being: "human" },
]
const holds = (...names) => ({ ...NO_SKILL_HOLDS, ...Object.fromEntries(names.map((n) => [n, true])) })
const actor = (who, ...names) => ({ id: who.id, name: who.name, holds: holds(...names) })

const md = (name, body = "Open the circle. Listen first.", description = "Use when a circle opens") => `---\nname: ${name}\ndescription: ${description}\n---\n\n${body}\n`

/** A registry in memory that numbers versions, moves labels and refuses nothing. */
function fakeRegistry(store = {}) {
  const calls = []
  const at = (d, n) => store[d]?.[n]
  const pick = (vs, sel) => ("version" in sel ? vs.find((v) => v.version === sel.version) : sel.label === "latest" ? vs.at(-1) : vs.find((v) => v.labels.includes(sel.label)))
  const registry = {
    domains: () => ["ceremony", "creative", "eng"],
    list: async (d) => Object.entries(store[d] ?? {}).map(([name, s]) => ({ name, description: s.versions.at(-1).description, tags: s.tags, latestVersion: s.versions.at(-1).version, productionVersion: s.versions.find((v) => v.labels.includes("production"))?.version ?? null })),
    async get(d, name, sel) {
      const s = at(d, name)
      const v = s && pick(s.versions, sel)
      return v ? { ...structuredClone(v), name, tags: [...s.tags], labels: [...v.labels, ...(v === s.versions.at(-1) ? ["latest"] : [])] } : null
    },
    async create(d, files, commitMessage) {
      const { name, description } = parseSkillFrontmatter(files.find((f) => f.path === "SKILL.md").content)
      store[d] ??= {}
      const s = (store[d][name] ??= { tags: [], versions: [] })
      const version = s.versions.length + 1
      s.versions.push({ version, description, labels: [], commitMessage, files: structuredClone(files) })
      calls.push(["create", d, name, version])
      return { name, version }
    },
    async setLabels(d, name, version, labels) {
      if (registry.failLabels) throw new SkillRegistryError(502, "the registry answered 500")
      for (const v of at(d, name).versions) v.labels = v.version === version ? [...labels] : v.labels.filter((l) => !labels.includes(l))
      calls.push(["label", d, name, version, labels])
    },
    async setTags(d, name, tags) {
      at(d, name).tags = [...tags]
    },
  }
  return { registry, store, calls }
}

/** The prompts of a provider, enough of one for a workshop. */
function fakePrompts(store) {
  const labelled = []
  const pick = (name, sel) => (sel.version !== undefined ? store[name]?.find((v) => v.version === sel.version) : sel.label === "latest" ? store[name]?.at(-1) : store[name]?.find((v) => v.labels.includes(sel.label ?? "production")))
  const under = (prefix) => Object.keys(store).filter((n) => n.startsWith(prefix))
  return {
    store,
    labelled,
    deps: {
      writer: {
        promptText: async (d, name, sel = {}) => (d === "ceremony" && pick(name, sel) ? { name, ...pick(name, sel), labels: [...pick(name, sel).labels] } : null),
        async createPrompt(_d, draft) {
          const vs = (store[draft.name] ??= [])
          vs.push({ version: vs.length + 1, text: draft.text, labels: draft.labels ?? [], commitMessage: draft.commitMessage })
          return { name: draft.name, version: vs.length }
        },
        async labelPrompt(_d, name, version, labels) {
          store[name].find((v) => v.version === version).labels.push(...labels)
          labelled.push([name, version, labels])
        },
        writeTrace: async () => assert.fail("no trace is written here"),
        readTrace: async () => null,
      },
      service: { domains: () => ["ceremony", "creative", "eng"], prompt: async (_d, name, sel) => (pick(name, sel) ? { name, version: pick(name, sel).version, labels: [], tags: ["skill"], type: "text" } : null) },
      counter: { countPromptsUnder: async (d, prefix) => (d === "ceremony" ? under(prefix).length : 0), promptsUnder: async (d, prefix) => (d === "ceremony" ? under(prefix).map((name) => ({ name, versions: store[name].map((v) => v.version), labels: store[name].flatMap((v) => v.labels), tags: ["skill"] })) : []) },
    },
  }
}

const WORKSHOP = "Léa asked Orin to open the circle on /home/lea/notes.md, then write to lea@circle.ca and call 418 555 0199."
function setup(over = {}) {
  const prompts = fakePrompts({ "u/lea-tremblay/orin/skills/open-a-circle": [{ version: 1, text: "older", labels: [] }, { version: 2, text: WORKSHOP, labels: ["production"] }] })
  const { registry, store, calls } = fakeRegistry(over.registry)
  const ledger = memorySkillLedger()
  let n = 0
  const deps = {
    registry,
    ledger,
    known: async () => KNOWN,
    being: async (id) => [LEA, ORIN, SAM, PIA].find((p) => p.id === id) ?? null,
    traceExists: async (_d, id) => id === TRACE,
    now: () => new Date("2026-12-30T12:00:00Z"),
    newId: () => `sp-${++n}`,
    ...over.deps,
  }
  const agent = createAgentService({ ...prompts.deps, frozen: (path) => svc.frozen(path) })
  const svc = createSkillService({ ...deps, workshop: agent })
  return { svc, agent, registry, store, calls, ledger, prompts }
}
const orin = { caller: ORIN, scope: promptScopeOf(ORIN).scope }
const ASK = {
  requester: SAM.id,
  incident: "Léa's circle of 12 December opened without a listener",
  consent: "Léa agrees that the form be shared",
  lived: [{ what: "opened two circles", trace: TRACE }],
  description: "Use when a circle opens",
}
const author = actor(ORIN, "read", "contribute")
const asker = actor(SAM, "read")
const publisher = actor(PIA, "publish")

/** A graduation both have approved. */
async function approved(s, body = {}) {
  const made = await s.svc.graduate(author, orin, "open-a-circle", { ...ASK, ...body })
  assert.equal(made.ok, true, made.reason)
  const { id, skill } = made.proposal
  assert.equal((await s.svc.act(author, id, { act: "approve", digest: skill.digest })).ok, true)
  assert.equal((await s.svc.act(asker, id, { act: "approve", digest: skill.digest, serves: "it still opens our circle" })).ok, true)
  return { id, skill }
}

/** A graduation carried to the commons. */
async function graduated(s, body = {}) {
  const { id, skill } = await approved(s, body)
  const done = await s.svc.act(publisher, id, { act: "publish", digest: skill.digest })
  assert.equal(done.ok, true, done.reason)
  return done
}

// ─── the package ────────────────────────────────────────────────────────────

test("a package is a named SKILL.md and its files, inside the limits the provider states", () => {
  const ok = skillPackage([{ path: "references/form.md", content: "x" }, { path: "SKILL.md", content: md("open-a-circle") }])
  assert.equal(ok.ok, true)
  assert.deepEqual(ok.package.files.map((f) => f.path), ["SKILL.md", "references/form.md"])
  const bad = (files, pattern) => {
    const r = skillPackage(files)
    assert.equal(r.ok, false)
    assert.match(r.reason, pattern)
  }
  const root = { path: "SKILL.md", content: md("open-a-circle") }
  bad([], /SKILL\.md/)
  bad([{ path: "notes.md", content: "x" }], /root SKILL\.md/)
  bad([{ path: "SKILL.md", content: "no frontmatter" }], /frontmatter name/)
  bad([{ path: "SKILL.md", content: md("Open_A_Circle") }], /not a skill name/)
  bad([{ path: "SKILL.md", content: "---\nname: a\ndescription: b\n---\n\n" }], /nothing below/)
  bad([root, { path: "../out.md", content: "x" }], /not a path inside/)
  bad([root, { path: ".env", content: "x" }], /hidden/)
  bad([root, { path: "a.png", content: "x" }], /extension/)
  bad([root, { path: "provenance.json", content: "{}" }], /written by the factory/)
  bad([root, { path: "skill.md", content: "x" }], /given twice/)
  bad([root, { path: "big.txt", content: "x".repeat(1_000_001) }], /bytes/)
})

test("a description written as a block is read whole", () => {
  assert.deepEqual(parseSkillFrontmatter("---\nname: a\ndescription: >\n  Use when\n  a circle opens.\ntags: x\n---\nbody"), { name: "a", description: "Use when a circle opens." })
  assert.deepEqual(parseSkillFrontmatter('---\nname: "a"\ndescription: |-\n  one\n  two\n---\n'), { name: "a", description: "one\ntwo" })
  assert.deepEqual(parseSkillFrontmatter("---\nname:\n---\n"), { name: null, description: null })
})

test("a package's digest is the sha256 of its sha256sum lines, and leaves the provenance out", () => {
  const files = [{ path: "SKILL.md", content: "a" }, { path: "b.md", content: "b" }]
  assert.equal(packageDigest(files), sha(`${sha("a")}  SKILL.md\n${sha("b")}  b.md\n`))
  assert.equal(packageDigest([...files].reverse()), packageDigest(files))
  assert.equal(packageDigest([...files, { path: "provenance.json", content: "{}" }]), packageDigest(files))
  assert.notEqual(packageDigest([{ path: "SKILL.md", content: "a " }, files[1]]), packageDigest(files))
})

// ─── what is stripped ───────────────────────────────────────────────────────

test("what is personal becomes a parameter, and the same person the same one", () => {
  const { text, stripped } = stripText(
    "Lea and Léa met Sam Okafor; SAM wrote to lea@circle.ca from ~/notes and 100.64.0.9. See /u/lea-tremblay/orin/soul, lea-tremblay/orin/voice, node:human:1789700000001:aaaaaa, miadi-circle://circle:1791110394383:jj1ql8, @leatrem and +1 418-555-0199. William’s phone rang; Joanne came. Orin read 6f1b2c3d-1111-4222-8333-444455556666 on gaia.tail99.ts.net.",
    { known: KNOWN },
  )
  assert.equal(
    text,
    "{{person_1}} and {{person_1}} met {{person_2}}; {{person_2}} wrote to {{email}} from {{path}} and {{host}}. See {{personal_prompt}}, {{personal_prompt}}, {{id}}, {{private_address}}, {{handle}} and {{phone}}. {{person_3}}’s phone rang; {{person_4}} came. {{agent_1}} read {{id}} on {{host}}.",
  )
  assert.deepEqual(Object.fromEntries(stripped.map((s) => [s.kind, s.count])), { address: 1, agent: 1, email: 1, handle: 1, host: 2, id: 2, path: 1, person: 6, "personal-prompt": 2, phone: 1 })
  assert.deepEqual(personalIn(text, { known: KNOWN }), [], "nothing is left on a second reading")
})

test("a short name is recognised, and an everyday word inside a family name is not taken for one", () => {
  const known = [{ name: "Bo Li", being: "human" }, { name: "Marie De La Tour", being: "human" }]
  assert.equal(stripText("Bo met Marie. La porte: De quoi? Li came. Tour. BOLD, Bob.", { known }).text, "{{person_1}} met {{person_2}}. La porte: De quoi? {{person_1}} came. {{person_2}}. BOLD, Bob.")
})

test("what is nobody's stays: tools, versions, dates, examples, code, words that only look like a name", () => {
  const text = "Run /usr/bin/python3 and git clone git@github.com:org/repo. Install @miadi/llmops@0.10.0 on 127.0.0.1 or 192.0.2.7. On 2026-12-30 ask you@example.com. The samurai swarm orbits: same, sample. Read src/index.ts and https://langfuse.com/docs."
  assert.equal(stripText(text, { known: KNOWN }).text, text)
  const code = "@dataclass\nclass A: pass\n@media print {}"
  assert.equal(stripText(code, { known: KNOWN }, "a.py").text, code)
  assert.equal(stripText("ask @someone", { known: KNOWN }, "a.md").text, "ask {{handle}}")
  assert.equal(stripText("# @leatrem wrote this", { known: KNOWN }, "a.py").text, "# {{handle}} wrote this")
})

test("a person whose account is their first name reads as that person", () => {
  const known = [{ name: "Ada", being: "human", handles: ["ada"] }]
  assert.equal(stripText("Ada asked @ada; ada ran it.", { known }).text, "{{person_1}} asked {{handle}}; {{handle}} ran it.")
})

test("a megabyte of one unbroken run is read in a moment, whatever it is made of", () => {
  const began = Date.now()
  for (const unit of ["a", "a.", "a-", "0f", "a@", "/u/", "~/", "1 "]) {
    const text = unit.repeat(Math.floor(1_000_000 / unit.length))
    stripText(text, { known: KNOWN })
    secretsIn(text)
  }
  assert.ok(Date.now() - began < 5000, `${Date.now() - began} ms`)
})

test("a phone number is recognised in the ways people write one, and a time or a version is not one", () => {
  for (const n of ["06 12 34 56 78", "06.12.34.56.78", "+33 6 12 34 56 78", "+33612345678", "(418)555-0199", "(418) 555-0199", "418-555-0199", "1 418 555 0199", "+1 (418) 555-0199", "4185550199"]) assert.equal(stripText(`call ${n} now`, { known: KNOWN }).text, "call {{phone}} now", n)
  for (const n of ["1791110394", "1791110394383", "2026-12-30", "0.10.0", "10 000 000", "port 3335", "4185550199abc", "#4185550199f"]) assert.deepEqual(personalIn(`see ${n} now`, { known: KNOWN }), [], n)
})

test("a whole name is recognised in lower case, and a first name alone is left, since it is as often a word", () => {
  assert.equal(stripText("ask lea tremblay about it", { known: KNOWN }).text, "ask {{person_1}} about it")
  assert.equal(stripText("ask sam about it", { known: KNOWN }).text, "ask sam about it")
})

test("the shapes a secret is pasted in are all recognised, and a parameter or a word is not one", () => {
  const v = "a1B2c3D4e5F6g7H8i9J0"
  for (const t of [`MIADI_API_TOKEN=mwt_${v}`, `mwt_${v}`, `OPENAI_API_KEY=${v}`, `DB_PASSWORD=${v}`, "password: hunter22", `client_secret: ${v}`, `access_token=${v}`, `"apiKey": "${v}"`, `Authorization: Basic ${v}`, `sk-${v}`, `hf_${v}`, `glpat-${v}`, `export AWS_SECRET_ACCESS_KEY="${v}"`]) assert.ok(secretsIn(`x\n${t}\ny`).length, t)
  for (const t of ["token: {{token}}", "Authorization: Bearer $TOKEN", "API_KEY=<your key>", "max_tokens: 4096", "password: required", "the secret: listen first", "a task-force-with-a-long-name", "Basic understanding of the wheel", "tokenizer: words"]) assert.deepEqual(secretsIn(t), [], t)
})

test("what the author declares private becomes the parameter they name", () => {
  const { text, stripped } = stripText("The Thursday kitchen meets.", { known: KNOWN, parameters: [{ value: "Thursday kitchen", name: "circle_name" }] })
  assert.equal(text, "The {{circle_name}} meets.")
  assert.deepEqual(stripped, [{ kind: "declared", count: 1 }])
})

test("a secret is recognised by its shape and only its kind is said", () => {
  assert.deepEqual(secretsIn("use sk-ant-abc123"), ["a provider key"])
  assert.deepEqual(secretsIn("password: hunter2hunter2hunter2"), ["a password or key written beside its name"])
  assert.deepEqual(secretsIn("https://ada:lovelace@db.example.com/x"), ["an address that carries a password"])
  assert.deepEqual(secretsIn("The token is asked of the person. api_key: {{key}}. secret: ${SECRET_FROM_THE_ENVIRONMENT}"), [])
})

// ─── the gate ───────────────────────────────────────────────────────────────

test("a skill goes from its workshop to the commons, stripped, approved by both, with its whole provenance", async () => {
  const s = setup()
  const made = await s.svc.graduate(author, orin, "open-a-circle", ASK)
  assert.equal(made.ok, true, made.reason)
  const { proposal } = made
  assert.equal(proposal.state, "to-approve")
  assert.deepEqual(proposal.awaits, ["author", "requester"])
  assert.equal(proposal.skill.files[0].content, '---\nname: open-a-circle\ndescription: "Use when a circle opens"\n---\n\n{{person_1}} asked {{agent_1}} to open the circle on {{path}}, then write to {{email}} and call {{phone}}.\n')
  assert.equal(s.calls.length, 0, "a proposal changes nothing in the registry")

  const early = await s.svc.act(publisher, proposal.id, { act: "publish", digest: proposal.skill.digest })
  assert.equal(early.status, 409)
  assert.match(early.reason, /approval of its author and of the one who asked/)
  assert.equal((await s.svc.act(author, proposal.id, { act: "approve", digest: "0".repeat(64) })).status, 409, "an approval names the exact text")
  assert.equal((await s.svc.act(author, proposal.id, { act: "approve", digest: proposal.skill.digest })).ok, true)
  assert.equal((await s.svc.act(author, proposal.id, { act: "approve", digest: proposal.skill.digest })).status, 409, "the author cannot approve for the other")
  assert.equal((await s.svc.act(publisher, proposal.id, { act: "publish", digest: proposal.skill.digest })).status, 409)
  assert.equal((await s.svc.act(asker, proposal.id, { act: "approve", digest: proposal.skill.digest })).status, 400, "the one who asked says how it serves")
  const both = await s.svc.act(asker, proposal.id, { act: "approve", digest: proposal.skill.digest, serves: "Sam's circle can open with it" })
  assert.equal(both.proposal.state, "to-publish")

  const done = await s.svc.act(publisher, proposal.id, { act: "publish", digest: proposal.skill.digest })
  assert.equal(done.ok, true, done.reason)
  assert.deepEqual(done.skill, { name: "open-a-circle", version: 1, digest: { algorithm: "sha256", value: proposal.skill.digest } })
  const { skill } = await s.svc.read(asker, "open-a-circle")
  assert.equal(skill.version, 1)
  assert.deepEqual(skill.labels, ["production"])
  assert.ok(s.store.ceremony["open-a-circle"].versions[0].labels.includes("production"), "the registry's own label says the same")
  assert.deepEqual(skill.tags, ["miadi-commons"])
  assert.deepEqual(skill.reference, done.skill)
  assert.deepEqual(skill.files.map((f) => f.path), ["SKILL.md"])
  const p = skill.provenance
  assert.deepEqual(p.author, { name: "Orin", scope: "/u/lea-tremblay/orin/" })
  assert.equal(p.incident, "{{person_1}}'s circle of 12 December opened without a listener")
  assert.deepEqual(p.consent, { by: "Orin", statement: "{{person_1}} agrees that the form be shared" })
  assert.deepEqual(p.birth, { name: "/u/lea-tremblay/orin/skills/open-a-circle", version: 2, digest: sha(WORKSHOP) })
  assert.deepEqual(p.graduation.approvedBy.map((a) => [a.as, a.name]), [["author", "Orin"], ["requester", "Sam Okafor"]])
  assert.deepEqual(p.graduation.requestedBy, { name: "Sam Okafor", serves: "{{person_1}}'s circle can open with it" })
  assert.equal(p.steward, "Pia Roy")
  // What was stripped is counted and never repeated, in the package and in the ledger.
  const kept = JSON.stringify(s.ledger.events) + JSON.stringify(s.store)
  for (const word of ["lea@circle.ca", "/home/lea", "555 0199", "asked Orin"]) assert.equal(kept.includes(word), false, word)
})

test("the whole workshop skill freezes as the birth record; a form leaves its seat free", async () => {
  const whole = setup()
  const done = await graduated(whole)
  assert.match(done.notes[0], /birth record/)
  assert.deepEqual(whole.prompts.labelled, [["u/lea-tremblay/orin/skills/open-a-circle", 2, ["birth-record"]]])
  const refused = await whole.svc.workshopWrite(orin.scope, "open-a-circle", { text: "again" }, "Orin")
  assert.equal(refused.status, 409)
  assert.match(refused.reason, /propose a revision of open-a-circle/)
  assert.equal((await whole.agent.writePrompt(orin.scope, "/u/lea-tremblay/orin/skills/open-a-circle", { text: "again" }, "Orin")).status, 409, "the prompt door holds it too")
  const read = await whole.svc.workshopRead(orin.scope, "open-a-circle")
  assert.equal(read.skill.text, WORKSHOP, "the author still reads their own words")
  assert.deepEqual(read.skill.commons, { ...done.skill, part: "whole" })

  const form = setup()
  const files = [{ path: "SKILL.md", content: md("circle-form", "Open. Listen. Close.") }]
  const half = await graduated(form, { part: "form", files })
  assert.equal(half.skill.name, "circle-form")
  assert.deepEqual(form.prompts.labelled, [])
  assert.equal((await form.svc.workshopWrite(orin.scope, "open-a-circle", { text: "the seat goes on" }, "Orin")).skill.version, 3)
  const { provenance } = (await form.svc.read(asker, "circle-form")).skill
  assert.equal(provenance.graduation.part, "form")
  assert.deepEqual(provenance.birth, { name: "/u/lea-tremblay/orin/skills/open-a-circle", version: 2, digest: sha(WORKSHOP) }, "the link is a name, a version and a digest")
  assert.equal(JSON.stringify(form.store).includes("asked"), false, "nothing of the seat's text is in the commons")
})

test("the gate refuses a skill that has not lived, that nobody else asked for, that has no incident or consent, or that holds a secret", async () => {
  const s = setup()
  const bad = async (over, status, pattern) => {
    const r = await s.svc.graduate(author, orin, "open-a-circle", { ...ASK, ...over })
    assert.equal(r.status, status, JSON.stringify(over))
    assert.match(r.reason, pattern)
  }
  await bad({ lived: [] }, 422, /has not been used/)
  await bad({ lived: [{ what: "it ran" }] }, 422, /where it can be read/)
  await bad({ lived: [{ what: "it ran", trace: "f".repeat(32) }] }, 422, /does not hold/)
  await bad({ requester: undefined }, 422, /answers a need/)
  await bad({ requester: ORIN.id }, 422, /not its author/)
  await bad({ requester: "node:human:1789700000009:zzzzzz" }, 422, /not an active person/)
  await bad({ incident: " " }, 400, /incident/)
  await bad({ consent: undefined }, 400, /consent/)
  await bad({ files: [{ path: "SKILL.md", content: md("open-a-circle", "key sk-ant-abc123") }] }, 422, /a provider key/)
  await bad({ files: [{ path: "SKILL.md", content: md("open-with-sam") }] }, 422, /who somebody is/)
  await bad({ files: [{ path: "SKILL.md", content: md("open-a-circle") }, { path: "notes-lea.md", content: "x" }] }, 422, /names someone/)
  await bad({ part: "form" }, 400, /give its files/)
  await bad({ version: 9 }, 404, /version 9/)
  assert.equal(s.ledger.events.length, 0)
  assert.equal(s.calls.length, 0)
})

test("a gate that cannot tell who anybody is lets nothing pass", async () => {
  for (const known of [async () => [], async () => { throw new Error("the wheel is away") }]) {
    const r = await setup({ deps: { known } }).svc.graduate(author, orin, "open-a-circle", ASK)
    assert.equal(r.status, 503)
  }
})

test("a name the factory learned after the proposal stops its publication", async () => {
  let known = KNOWN
  const s = setup({ deps: { known: async () => known } })
  const files = [{ path: "SKILL.md", content: md("circle-form", "Ask Marguerite to open.") }]
  const { proposal } = await s.svc.graduate(author, orin, "open-a-circle", { ...ASK, part: "form", files })
  await s.svc.act(author, proposal.id, { act: "approve", digest: proposal.skill.digest })
  await s.svc.act(asker, proposal.id, { act: "approve", digest: proposal.skill.digest, serves: "yes" })
  known = [...KNOWN, { name: "Marguerite Dubé", being: "human" }]
  const r = await s.svc.act(publisher, proposal.id, { act: "publish", digest: proposal.skill.digest })
  assert.equal(r.status, 409)
  assert.match(r.reason, /1 person/)
  assert.equal(s.calls.length, 0)
})

// ─── who may ────────────────────────────────────────────────────────────────

test("each act needs its own permission, and holding one gives none of the others", async () => {
  const s = setup()
  await graduated(s)
  const none = actor(LEA)
  assert.equal((await s.svc.list(none)).status, 403)
  assert.equal((await s.svc.read(none, "open-a-circle")).status, 403)
  assert.equal((await s.svc.resolve(none, "open-a-circle", 1)).status, 403)
  const reader = actor(LEA, "read")
  assert.equal((await s.svc.list(reader)).ok, true)
  assert.match((await s.svc.graduate(actor(ORIN, "read"), orin, "open-a-circle", ASK)).reason, /skills_contribute/)
  assert.match((await s.svc.revise(reader, "open-a-circle", { files: [], reason: "x" })).reason, /skills_contribute/)
  const files = [{ path: "SKILL.md", content: md("open-a-circle", "Open slowly.") }]
  const { proposal } = await s.svc.revise(actor(LEA, "contribute"), "open-a-circle", { files, reason: "it opened too fast" })
  assert.equal(proposal.state, "to-publish")
  for (const who of [actor(LEA, "read", "contribute"), actor(LEA, "admin")]) {
    const r = await s.svc.act(who, proposal.id, { act: "publish", digest: proposal.skill.digest })
    assert.equal(r.status, 403)
    assert.match(r.reason, /skills_publish/)
  }
  assert.match((await s.svc.graduate(actor(SAM, "read", "contribute"), orin, "open-a-circle", ASK)).reason, /by its author/)
})

test("a proposal exists for its author, for the one who asked and for those who publish, and for no one else", async () => {
  const s = setup()
  const { proposal } = await s.svc.graduate(author, orin, "open-a-circle", ASK)
  const outsider = actor(LEA, "read", "contribute")
  assert.equal((await s.svc.proposal(outsider, proposal.id)).status, 404)
  assert.equal((await s.svc.act(outsider, proposal.id, { act: "approve", digest: proposal.skill.digest })).status, 404)
  assert.deepEqual((await s.svc.proposals(outsider)).proposals, [])
  assert.equal((await s.svc.proposal(asker, proposal.id)).ok, true)
  assert.equal((await s.svc.proposals(publisher)).proposals.length, 1)
  // Until it is published, the pointer to a private folder is its author's.
  assert.equal((await s.svc.proposal(author, proposal.id)).proposal.birth.version, 2)
  assert.equal("birth" in (await s.svc.proposal(asker, proposal.id)).proposal, false)
})

test("a proposal is returned with a reason or withdrawn, and is then closed", async () => {
  const s = setup()
  const one = (await s.svc.graduate(author, orin, "open-a-circle", ASK)).proposal
  assert.equal((await s.svc.graduate(author, orin, "open-a-circle", ASK)).status, 409, "one at a time")
  assert.equal((await s.svc.act(asker, one.id, { act: "return" })).status, 400)
  const back = await s.svc.act(asker, one.id, { act: "return", reason: "it lost what we needed" })
  assert.equal(back.proposal.state, "returned")
  assert.equal((await s.svc.act(author, one.id, { act: "approve", digest: one.skill.digest })).status, 409)
  const two = (await s.svc.graduate(author, orin, "open-a-circle", ASK)).proposal
  assert.equal((await s.svc.act(asker, two.id, { act: "withdraw" })).status, 403)
  assert.equal((await s.svc.act(author, two.id, { act: "withdraw" })).proposal.state, "withdrawn")
})

// ─── after graduation ───────────────────────────────────────────────────────

test("a revision, its author's own included, is proposed and published as a new version that keeps where it came from", async () => {
  const s = setup()
  await graduated(s)
  const files = [{ path: "SKILL.md", content: md("open-a-circle", "Open slowly. Ask Sam.") }]
  assert.equal((await s.svc.revise(author, "nothing", { files, reason: "x" })).status, 404)
  assert.equal((await s.svc.revise(author, "open-a-circle", { files, reason: "x", from: 9 })).status, 409)
  assert.equal((await s.svc.revise(author, "open-a-circle", { files: [{ path: "SKILL.md", content: md("another-name") }], reason: "x" })).status, 422)
  const one = (await s.svc.revise(author, "open-a-circle", { files, reason: "Sam's circle opened too fast" })).proposal
  const other = (await s.svc.revise(actor(SAM, "contribute"), "open-a-circle", { files: [{ path: "SKILL.md", content: md("open-a-circle", "Another way.") }], reason: "mine" })).proposal
  assert.equal((await s.svc.read(asker, "open-a-circle")).skill.version, 1, "a proposal changes nothing published")
  assert.equal((await s.svc.act(author, one.id, { act: "approve", digest: one.skill.digest })).status, 409, "a revision takes no approval")
  const done = await s.svc.act(publisher, one.id, { act: "publish", digest: one.skill.digest })
  assert.equal(done.skill.version, 2)
  const now = (await s.svc.read(asker, "open-a-circle")).skill
  assert.equal(now.version, 2)
  assert.match(now.files[0].content, /Ask \{\{person_1\}\}/)
  assert.equal(now.provenance.incident, "{{person_1}}'s circle of 12 December opened without a listener")
  assert.deepEqual(now.provenance.revisions.map((r) => [r.by, r.reason, r.from.version]), [["Orin", "{{person_1}}'s circle opened too fast", 1]])
  assert.equal((await s.svc.read(asker, "open-a-circle", { version: 1 })).skill.version, 1, "the earlier version is still read")
  assert.equal((await s.svc.act(publisher, other.id, { act: "publish", digest: other.skill.digest })).status, 409, "the other was written on v1")
  assert.equal((await s.svc.revise(author, "open-a-circle", { files, reason: "same" })).status, 409)
})

test("a publication that stopped halfway is finished by the next one, with one version", async () => {
  const s = setup()
  const { proposal } = await s.svc.graduate(author, orin, "open-a-circle", ASK)
  await s.svc.act(author, proposal.id, { act: "approve", digest: proposal.skill.digest })
  await s.svc.act(asker, proposal.id, { act: "approve", digest: proposal.skill.digest, serves: "yes" })
  s.registry.failLabels = true
  const half = await s.svc.act(publisher, proposal.id, { act: "publish", digest: proposal.skill.digest })
  assert.equal(half.status, 502)
  assert.match(half.reason, /v1 exists and is not yet published/)
  assert.equal((await s.svc.read(asker, "open-a-circle")).status, 404)
  s.registry.failLabels = false
  assert.equal((await s.svc.act(publisher, proposal.id, { act: "publish", digest: proposal.skill.digest })).skill.version, 1)
  assert.equal(s.calls.filter((c) => c[0] === "create").length, 1)
})

test("the commons serves what passed the gate and nothing else: not a skill put in the registry by hand, not one changed after", async () => {
  const s = setup({ registry: { ceremony: { "by-hand": { tags: [], versions: [{ version: 1, description: "x", labels: ["production"], files: [{ path: "SKILL.md", content: md("by-hand") }] }] } } } })
  await graduated(s)
  const read = await s.svc.list(asker)
  assert.deepEqual(read.skills.map((x) => [x.name, x.version, x.author, x.steward]), [["open-a-circle", 1, "Orin", "Pia Roy"]])
  assert.deepEqual(read.notThroughTheGate, { count: 1 })
  assert.deepEqual((await s.svc.list(actor(PIA, "admin"))).notThroughTheGate, { count: 1, names: ["by-hand"] })
  assert.equal((await s.svc.read(asker, "by-hand")).status, 404)
  assert.equal((await s.svc.resolve(asker, "by-hand", 1)).status, 422)
  assert.deepEqual((await s.svc.resolve(asker, "open-a-circle", 1)).skill, { name: "open-a-circle", version: 1, digest: s.ledger.events.at(-1).digest, home: "commons" })
  // A version somebody made at the registry, carrying production: the commons goes on serving what it published.
  const v1 = s.store.ceremony["open-a-circle"].versions[0]
  s.store.ceremony["open-a-circle"].versions.push({ ...structuredClone(v1), version: 2, labels: ["production"] })
  v1.labels = []
  assert.equal((await s.svc.read(asker, "open-a-circle")).skill.version, 1)
  assert.equal((await s.svc.read(asker, "open-a-circle", { version: 2 })).status, 404)
  // A name the registry holds already is not taken.
  const taken = await s.svc.graduate(author, orin, "open-a-circle", { ...ASK, part: "form", files: [{ path: "SKILL.md", content: md("by-hand") }] })
  assert.equal(taken.status, 409, "the workshop skill graduated whole already")
  const files = [{ path: "SKILL.md", content: md("open-a-circle") }, { path: "provenance.json", content: "{}" }]
  assert.equal(verifyVersion(files).ok, false)
})

test("what was published changed in the registry is not served", async () => {
  const s = setup()
  await graduated(s)
  s.store.ceremony["open-a-circle"].versions[0].files[0].content += "one more line"
  const r = await s.svc.read(asker, "open-a-circle")
  assert.equal(r.status, 502)
  assert.match(r.reason, /not served/)
})

test("the registry is asked once for a version and at most once a minute for what else it holds, and its limit does not empty the commons", async () => {
  let at = Date.parse("2026-12-30T12:00:00Z")
  const s = setup({ deps: { now: () => new Date(at) } })
  await graduated(s)
  let gets = 0, lists = 0
  const { get, list } = s.registry
  s.registry.get = async (...a) => (gets++, get(...a))
  s.registry.list = async (...a) => (lists++, list(...a))
  for (let i = 0; i < 5; i++) {
    assert.equal((await s.svc.read(asker, "open-a-circle")).ok, true)
    assert.equal((await s.svc.list(asker)).ok, true)
    assert.equal((await s.svc.resolve(asker, "open-a-circle", 1)).ok, true)
  }
  assert.deepEqual([gets, lists], [1, 3], "one read, and one list for each of three domains")
  at += 61_000
  s.registry.list = async () => { throw new SkillRegistryError(503, "the registry takes no more calls for now") }
  const later = await s.svc.list(asker)
  assert.equal(later.skills.length, 1)
  assert.equal(later.notThroughTheGate.count, null)
  assert.match(later.notThroughTheGate.reason, /no more calls/)
})

test("a publication that failed and was then returned does not keep the skill's name for ever", async () => {
  const s = setup()
  const first = await approved(s)
  s.registry.failLabels = true
  assert.equal((await s.svc.act(publisher, first.id, { act: "publish", digest: first.skill.digest })).status, 502)
  s.registry.failLabels = false
  assert.equal((await s.svc.act(publisher, first.id, { act: "return", reason: "say it shorter" })).ok, true)
  const second = await approved(s)
  const done = await s.svc.act(publisher, second.id, { act: "publish", digest: second.skill.digest })
  assert.equal(done.ok, true, done.reason)
  assert.equal(done.skill.version, 2)
  assert.equal((await s.svc.read(asker, "open-a-circle")).skill.provenance.proposal, second.id)
})

test("two proposals of one workshop skill, or of one name, are not both published", async () => {
  const s = setup()
  const one = await approved(s, { name: "circle-one" })
  const two = await approved(s, { name: "circle-two" })
  assert.equal((await s.svc.act(publisher, one.id, { act: "publish", digest: one.skill.digest })).ok, true)
  const late = await s.svc.act(publisher, two.id, { act: "publish", digest: two.skill.digest })
  assert.equal(late.status, 409)
  assert.match(late.reason, /already graduated whole/)
})

test("another person's open proposal is not told by a refusal", async () => {
  const s = setup()
  await approved(s, { name: "circle-one" })
  const sam = { caller: SAM, scope: promptScopeOf(SAM).scope }
  s.prompts.store["u/sam-okafor/skills/circle-one"] = [{ version: 1, text: "Open it.", labels: ["production"] }]
  const r = await s.svc.graduate(actor(SAM, "contribute"), sam, "circle-one", { ...ASK, requester: ORIN.id })
  assert.equal(r.ok, true, r.reason)
})

test("a file named after an address does not pass, and a name learned later stops the provenance too", async () => {
  const s = setup()
  const files = [{ path: "SKILL.md", content: md("open-a-circle") }, { path: "notes/bob@acme.com.md", content: "hello" }]
  assert.match((await s.svc.graduate(author, orin, "open-a-circle", { ...ASK, files })).reason, /path names someone/)
  let known = KNOWN
  const late = setup({ deps: { known: async () => known } })
  const p = await approved(late, { incident: "A circle that Marguerite opened" })
  known = [...KNOWN, { name: "Marguerite Roy", being: "human" }]
  const r = await late.svc.act(publisher, p.id, { act: "publish", digest: p.skill.digest })
  assert.equal(r.status, 409)
  assert.match(r.reason, /1 person/)
})

test("a name the registry holds is not taken over by a graduation", async () => {
  const s = setup({ registry: { eng: { "circle-form": { tags: [], versions: [{ version: 1, description: "x", labels: [], files: [{ path: "SKILL.md", content: md("circle-form") }] }] } } } })
  const { proposal } = await s.svc.graduate(author, orin, "open-a-circle", { ...ASK, part: "form", files: [{ path: "SKILL.md", content: md("circle-form") }] })
  await s.svc.act(author, proposal.id, { act: "approve", digest: proposal.skill.digest })
  await s.svc.act(asker, proposal.id, { act: "approve", digest: proposal.skill.digest, serves: "yes" })
  const r = await s.svc.act(publisher, proposal.id, { act: "publish", digest: proposal.skill.digest })
  assert.equal(r.status, 409)
  assert.match(r.reason, /already holds a skill named circle-form/)
  assert.equal(s.calls.length, 0)
})

test("a test artefact says it is one wherever it is read", async () => {
  const s = setup()
  await graduated(s, { test: true })
  const { skill } = await s.svc.read(asker, "open-a-circle")
  assert.equal(skill.test, true)
  assert.equal(skill.provenance.test, true)
  assert.deepEqual(skill.tags, ["miadi-commons", "test", "test-artefact"])
  assert.equal((await s.svc.revise(author, "open-a-circle", { files: [{ path: "SKILL.md", content: md("open-a-circle", "Next.") }], reason: "next" })).proposal.test, true)
})

// ─── the workshop ───────────────────────────────────────────────────────────

test("a workshop is one's own scope: listed, read and written there, and nowhere else", async () => {
  const s = setup()
  const list = await s.svc.workshopList(orin.scope)
  assert.deepEqual(list.skills, [{ name: "open-a-circle", systemPath: "/u/lea-tremblay/orin/skills/open-a-circle", versions: [1, 2], labels: ["production"], tags: ["skill"] }])
  const made = await s.svc.workshopWrite(orin.scope, "close-a-circle", { text: "Close it." }, "Orin")
  assert.equal(made.skill.systemPath, "/u/lea-tremblay/orin/skills/close-a-circle")
  const sam = promptScopeOf({ ...SAM }).scope
  assert.equal((await s.svc.workshopRead(sam, "open-a-circle")).ok, false)
  assert.equal((await s.svc.workshopRead(orin.scope, "../soul")).status, 400)
})

// ─── the ledger and the adapter ─────────────────────────────────────────────

test("the ledger is a file only added to, and a broken line is never read as a shorter history", async () => {
  const path = join(await mkdtemp(join(tmpdir(), "llmops-skills-")), "deep", "skills.jsonl")
  const ledger = fileSkillLedger(path)
  assert.deepEqual(await ledger.read(), [])
  await ledger.append({ kind: "withdrawn", id: "sp-1", at: "t", by: { id: "x", name: "X" } })
  await ledger.append({ kind: "withdrawn", id: "sp-2", at: "t", by: { id: "x", name: "X" } })
  assert.equal((await ledger.read()).length, 2)
  await writeFile(path, (await readFile(path, "utf8")) + "{broken\n")
  await assert.rejects(ledger.read(), /line 3/)
})

test("the adapter speaks the provider's skill endpoints with the domain's keys, checks each file, and never passes a key failure on as the caller's", async () => {
  const env = { CEREMONY_LANGFUSE_PUBLIC_KEY: "pk", CEREMONY_LANGFUSE_SECRET_KEY: "sk", CEREMONY_LANGFUSE_BASE_URL: "https://lf.test" }
  const calls = []
  const content = md("open-a-circle")
  const table = {
    "GET /api/public/skills?limit=100&page=1": [200, { data: [{ name: "a", description: "d", tags: ["t"], latestVersion: 2, productionVersion: null }], meta: { hasNextPage: true } }],
    "GET /api/public/skills?limit=100&page=2": [200, { data: [{ name: "b", description: "d", tags: [], latestVersion: 1, productionVersion: 1 }], meta: { hasNextPage: false } }],
    "GET /api/public/skills/a?label=production&includeContent=true": [200, { name: "a", version: 2, labels: ["production"], tags: [], description: "d", files: [{ path: "SKILL.md", sha256Hash: providerFileHash(content), content: null }] }],
    [`GET /api/public/skills/files/content?sha256Hashes=${encodeURIComponent(providerFileHash(content))}`]: [200, { data: [{ sha256Hash: providerFileHash(content), content }] }],
    "GET /api/public/skills/bad?version=1&includeContent=true": [200, { name: "bad", version: 1, files: [{ path: "SKILL.md", sha256Hash: "wrong", content }] }],
    "GET /api/public/skills/shut?version=1&includeContent=true": [401, { message: "Invalid credentials" }],
    "GET /api/public/skills/busy?version=1&includeContent=true": [429, { message: "Rate limit exceeded", details: { retryAfterSeconds: 47 } }],
    "POST /api/public/skills": [201, { name: "open-a-circle", version: 3 }],
    "PATCH /api/public/skills/a/versions/2": [200, {}],
    "PATCH /api/public/skills/a": [200, {}],
  }
  const fetch = async (url, init) => {
    const key = `${init.method} ${url.replace("https://lf.test", "")}`
    calls.push({ key, init, body: init.body ? JSON.parse(init.body) : undefined })
    const [status, body] = table[key] ?? [404, { message: "not found" }]
    return new Response(JSON.stringify(body), { status })
  }
  const r = langfuseSkillRegistry({ env, fetch })
  assert.deepEqual(r.domains(), ["ceremony"])
  assert.deepEqual((await r.list("ceremony")).map((s) => s.name), ["a", "b"])
  assert.equal((await r.get("ceremony", "a", { label: "production" })).files[0].content, content)
  assert.equal(await r.get("ceremony", "none", { version: 1 }), null)
  await assert.rejects(r.get("ceremony", "bad", { version: 1 }), /does not match its hash/)
  await assert.rejects(r.get("ceremony", "shut", { version: 1 }), (e) => e.status === 502)
  await assert.rejects(r.list("eng"), (e) => e.status === 503)
  await assert.rejects(r.get("ceremony", "busy", { version: 1 }), (e) => e.status === 503 && /again in 47 seconds/.test(e.message))
  assert.deepEqual(await r.create("ceremony", [{ path: "SKILL.md", content }], "why"), { name: "open-a-circle", version: 3 })
  await r.setLabels("ceremony", "a", 2, ["latest", "production"])
  await r.setTags("ceremony", "a", ["x"])
  const sent = Object.fromEntries(calls.filter((c) => c.body).map((c) => [c.key, c.body]))
  assert.deepEqual(sent["POST /api/public/skills"], { files: [{ path: "SKILL.md", content }], commitMessage: "why" })
  assert.deepEqual(sent["PATCH /api/public/skills/a/versions/2"], { labels: ["production"] })
  assert.deepEqual(sent["PATCH /api/public/skills/a"], { tags: ["x"] })
  assert.match(calls[0].init.headers.authorization, /^Basic /)
})
