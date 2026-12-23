import { test } from "node:test"
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { existsSync } from "node:fs"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import {
  authorEpisodeLineage,
  buildVesselManifestYaml,
  checkEpisodeNumber,
  chronicleWheelUrl,
  episodeDoorStatus,
  episodeNumbersOf,
  episodeSequence,
  EPISODE_SEQUENCE_CEILING,
  episodeSequenceCeiling,
  EpisodeServiceError,
  landEpisode,
  mintEpisode,
  normalizeSlug,
  previewAllocation,
  redeemEpisodeRegistration,
  weaveEpisodeInquiry,
} from "../dist/index.js"
import { chronicleCard, git, makeChronicleRepos, makeWheel, pushFromOtherHost } from "./door-fixtures.mjs"

const require = createRequire(import.meta.url)
const passagesMkepisode = fileURLToPath(new URL("../../passages/js/lib/mkepisode.js", import.meta.url))

const REFS = ["jgwill/Miadi#621", "/a/src/IAIP/prototypes/artefacts/ep000-something"]

function context(repos, wheel, extra = {}) {
  return {
    chronicleRoot: repos.chronicleRoot,
    inquiryRoot: join(repos.base, "inquiry-root"),
    wheelUrl: wheel.url,
    now: () => new Date("2026-09-04T12:00:00Z"),
    ...extra,
  }
}

test("buildVesselManifestYaml is byte-identical to passages' mkepisode buildManifestYaml", () => {
  if (!existsSync(passagesMkepisode)) {
    console.log(`  (skipping parity: ${passagesMkepisode} absent)`)
    return
  }
  const passages = require(passagesMkepisode)
  const cases = [
    { number: 348, title: "the wheel remembered what git forgot", slug: "the-wheel-remembered-what-git-forgot", date: "2026-09-04", goal: "a plain goal", references: ["jgwill/Miadi#621"] },
    { number: 7, title: "Yes", slug: "yes", date: "2026-01-01", goal: "colons: and \"quotes\"", references: ["/abs/path#frag", "owner/repo#9"], status: "closed" },
    { number: 588, title: "made again", slug: "made-again", date: "2026-12-22", goal: "g", references: ["owner/repo#9"], openedAs: { branch: "made_again", of: "583", reason: "drawn: not written" } },
    { number: 599, title: "open to all", slug: "open-to-all", date: "2026-12-23", goal: "g", references: ["owner/repo#9"], audience: "public" },
  ]
  for (const vessel of cases) {
    assert.equal(buildVesselManifestYaml(vessel), passages.buildManifestYaml(vessel))
    assert.equal(normalizeSlug(vessel.title), passages.normalizeSlug(vessel.title))
  }
})

test("chronicleWheelUrl prefers MIADI_CHRONICLE_MW_URL, then the legacy names, then the default", () => {
  assert.equal(
    chronicleWheelUrl({
      MIADI_CHRONICLE_MW_URL: "http://a/",
      MW_API_URL_OVERRIDE: "http://o",
      MW_API_URL: "http://b",
    }),
    "http://a",
  )
  assert.equal(chronicleWheelUrl({ MW_API_URL_OVERRIDE: "http://o", MW_API_URL: "http://b" }), "http://o")
  assert.equal(chronicleWheelUrl({ MW_API_URL: "http://b" }), "http://b")
  assert.equal(chronicleWheelUrl({}), "http://127.0.0.1:8040")
})

test("mint refuses the poisoned wheel before writing anything", async (t) => {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel()
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  await assert.rejects(
    () => mintEpisode(context(repos, wheel, { wheelUrl: "https://mw.tail3b11eb.ts.net" }), { title: "x", goal: "y", references: REFS }),
    (error) => error instanceof EpisodeServiceError && error.code === "wheel_refused",
  )
})

test("a number seen on disk, on origin, or on the wheel is taken; allocation is max+1 over all three", async (t) => {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel({ nodes: [chronicleCard("2026-08-31-episode-343-a-witness-finds-its-right-episode")] })
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  await mkdir(join(repos.chronicleRoot, "2026-09-04-episode-347-on-disk"), { recursive: true })
  await pushFromOtherHost(repos, "2026-09-04-episode-546-on-origin")
  const ctx = context(repos, wheel)

  const disk = await checkEpisodeNumber(ctx, 347)
  assert.equal(disk.taken, true)
  assert.deepEqual(disk.existing, [{ name: "2026-09-04-episode-347-on-disk", seen: "disk" }])

  // 546 was pushed by another host; checkEpisodeNumber fetched and the ff brought it to disk.
  const origin = await checkEpisodeNumber(ctx, 546, { skipFetch: true })
  assert.equal(origin.taken, true)
  assert.equal(origin.existing[0].seen, "origin")

  const wheelOnly = await checkEpisodeNumber(ctx, 343, { skipFetch: true })
  assert.equal(wheelOnly.taken, true)
  assert.deepEqual(wheelOnly.existing, [{ name: "2026-08-31-episode-343-a-witness-finds-its-right-episode", seen: "wheel" }])

  const free = await checkEpisodeNumber(ctx, 348, { skipFetch: true })
  assert.equal(free.taken, false)
  assert.match(free.observed, /348 is free/)

  const allocation = await previewAllocation(ctx, { skipFetch: true })
  assert.equal(allocation.next, 547)
  assert.equal(allocation.max, 546)
  assert.equal(allocation.sequenceEnd, 546)
  assert.deepEqual(allocation.beyond, [])
})

test("the next number continues the main sequence below 999; the block above stays taken and is never continued (jgwill/Miadi#1083)", () => {
  // 2026-11-22: the sequence stood at 579, 999-1003 sat above it, and max+1 minted 1004.
  const numbers = [1, 2, 3, 44, 45, 170, 241, 354, 543, 549, 570, 575, 579, 999, 1000, 1001, 1002, 1003]
  const s = episodeSequence(numbers, 999)
  assert.equal(s.next, 580)
  assert.equal(s.end, 579)
  assert.equal(s.max, 1003)
  assert.deepEqual(s.beyond, [999, 1000, 1001, 1002, 1003])
  // Jumps inside the sequence are ordinary, and holes are never filled.
  assert.equal(episodeSequence([1, 2, 170, 241, 354], 999).next, 355)
  assert.equal(episodeSequence([], 999).next, 1)
  assert.deepEqual(episodeNumbersOf(["2026-11-19-episode-579-a", "2026-11-20-episode-1003-b", "_staging"]), [579, 1003])
  assert.equal(EPISODE_SEQUENCE_CEILING, 999)
  assert.equal(episodeSequenceCeiling({ MIADI_EPISODE_SEQUENCE_CEILING: "2000" }), 2000)
  assert.equal(episodeSequenceCeiling({}), 999)
})

test("allocation refuses when the wheel does not answer; an explicit number still says what it could not see", async (t) => {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel({ down: true })
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const ctx = context(repos, wheel)
  await assert.rejects(
    () => previewAllocation(ctx),
    (error) => error instanceof EpisodeServiceError && error.code === "number_unverifiable",
  )
  const check = await checkEpisodeNumber(ctx, 5)
  assert.equal(check.taken, false)
  assert.equal(check.wheelAnswered, false)
  assert.match(check.observed, /wheel unreachable/)
})

test("dry run writes nothing, posts nothing, and reports the manifest and files it would create", async (t) => {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel()
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const result = await mintEpisode(context(repos, wheel), {
    title: "The Wheel Remembered",
    goal: "a proven vessel",
    references: REFS,
    number: 348,
    dryRun: true,
  })
  assert.equal(result.dryRun, true)
  assert.equal(result.identity.name, "2026-09-04-episode-348-the-wheel-remembered")
  assert.equal(result.number.source, "explicit")
  assert.match(result.manifest, /^episode: 348\ntitle: The Wheel Remembered\n/)
  assert.match(result.manifest, /^audience: community$/m)
  assert.equal(result.audience, "community")
  assert.equal(result.readBy, "people signed in to Miadi")
  assert.deepEqual(result.files, [
    "miadi-chronicle/2026-09-04-episode-348-the-wheel-remembered/episode.yaml",
    "miadi-chronicle/2026-09-04-episode-348-the-wheel-remembered/.mw-registration.json",
  ])
  assert.equal(result.registration.state, "would-register")
  assert.equal(result.landing, null)
  assert.equal(existsSync(result.identity.dir), false)
  assert.equal(wheel.requests.filter((r) => r.method === "POST").length, 0)
  assert.equal(git(repos.gitRoot, "status", "--porcelain"), "")
})

test("mint: public only when it is asked for, and any other audience is refused (jgwill/Miadi#950)", async (t) => {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel()
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const ask = (audience) =>
    mintEpisode(context(repos, wheel), { title: "An Open Door", goal: "g", references: REFS, number: 349, dryRun: true, audience })
  const open = await ask("public")
  assert.match(open.manifest, /^audience: public$/m)
  assert.equal(open.readBy, "everyone, without signing in")
  assert.equal((await ask(undefined)).audience, "community")
  for (const wrong of ["Public", "private", "", true]) {
    await assert.rejects(ask(wrong), (error) => error.code === "invalid_audience", String(wrong))
  }
})

test("mint: manifest in mkepisode shape, receipt, path-limited commit, push, five stages proven", async (t) => {
  const repos = await makeChronicleRepos({ withHook: true })
  const wheel = await makeWheel()
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  // Origin moved before we minted, and another seat has a dirty file.
  await pushFromOtherHost(repos, "2026-09-03-episode-347-elsewhere")
  await writeFile(join(repos.chronicleRoot, "AGENTS.md"), "# another seat mid-edit\n")

  const result = await mintEpisode(context(repos, wheel), {
    title: "the wheel remembered what git forgot",
    goal: "a proven vessel",
    references: REFS,
  })
  assert.equal(result.number.source, "allocated")
  assert.equal(result.identity.number, 348, result.number.observed)
  assert.equal(result.integration.state, "fast-forwarded")
  assert.equal(result.registration.state, "registered")
  assert.equal(result.registration.receiptWritten, true)
  assert.equal(result.landing.commit.state, "committed", result.landing.commit.observed)
  assert.equal(result.landing.push.state, "pushed", result.landing.push.observed)
  assert.equal(result.ok, true, JSON.stringify(result.closing, null, 2))
  assert.deepEqual(result.closing.map((s) => s.state), ["proven", "proven", "proven", "proven", "proven"])
  assert.deepEqual(result.drift, [])

  const manifest = await readFile(join(result.identity.dir, "episode.yaml"), "utf8")
  assert.equal(
    manifest,
    [
      "episode: 348",
      "title: the wheel remembered what git forgot",
      "slug: the-wheel-remembered-what-git-forgot",
      "date: '2026-09-04'",
      "series: miadi-chronicle",
      "status: vessel",
      "audience: community",
      "type: chronicle-episode",
      "goal: a proven vessel",
      "references:",
      '  - "jgwill/Miadi#621"',
      '  - "/a/src/IAIP/prototypes/artefacts/ep000-something"',
      "",
    ].join("\n"),
  )
  const receipt = JSON.parse(await readFile(join(result.identity.dir, ".mw-registration.json"), "utf8"))
  assert.deepEqual(Object.keys(receipt), ["state", "node_id", "timestamp", "url"])
  assert.equal(receipt.state, "registered")
  assert.equal(receipt.url, wheel.url)

  const card = wheel.store.nodes.get(`chronicle:${result.identity.name}`)
  assert.equal(card.metadata.source_issue, "jgwill/Miadi#621")
  assert.equal(card.name, "Episode 348 — the wheel remembered what git forgot")

  const shown = git(repos.gitRoot, "show", "--stat", "--format=%s%n%b", "HEAD")
  assert.match(shown, /^ep348: the wheel remembered what git forgot/)
  assert.match(shown, /Ref: jgwill\/Miadi#621/)
  assert.match(shown, /Minted-By: miadi-api/)
  assert.doesNotMatch(shown, /AGENTS\.md/)
  assert.equal(git(repos.gitRoot, "status", "--porcelain", "--", "miadi-chronicle"), "M miadi-chronicle/AGENTS.md")
  assert.equal(git(repos.gitRoot, "rev-list", "--count", "origin/main..main"), "0")

  // Idempotency: the same explicit number now answers number_taken.
  await assert.rejects(
    () => mintEpisode(context(repos, wheel), { title: "twin", goal: "g", references: REFS, number: 348 }),
    (error) => error instanceof EpisodeServiceError && error.code === "number_taken" && error.detail.existing[0].seen === "disk",
  )

  const status = await episodeDoorStatus(context(repos, wheel), "ep348")
  assert.equal(status.ok, true)
  assert.equal(status.manifest.status, "vessel")
})

test("mint with register:false is born unregistered and says so; land recovers a vessel left uncommitted", async (t) => {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel()
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const result = await mintEpisode(context(repos, wheel), {
    title: "born quiet",
    goal: "g",
    references: REFS,
    number: 5,
    register: false,
    land: false,
  })
  assert.equal(result.registration.state, "skipped")
  assert.equal(existsSync(join(result.identity.dir, ".mw-registration.json")), false)
  assert.equal(result.landing, null)
  assert.equal(result.ok, false)
  assert.deepEqual(result.closing.map((s) => s.state), ["proven", "owed", "owed", "failed", "failed"])
  assert.ok(result.drift.includes("UNCOMMITTED-VESSEL"))
  assert.equal(result.owedActions[0], `POST /api/chronicle/episodes/${result.identity.name}/land`)

  const landed = await landEpisode(context(repos, wheel), "5")
  assert.equal(landed.landing.commit.state, "committed")
  assert.equal(landed.landing.push.state, "pushed")
  assert.equal(git(repos.gitRoot, "log", "-1", "--format=%s"), "ep5: born quiet")

  const redeemed = await redeemEpisodeRegistration(context(repos, wheel), "ep5")
  assert.equal(redeemed.registration.state, "registered")
  assert.equal(redeemed.ok, true, JSON.stringify(redeemed.closing))

  const again = await landEpisode(context(repos, wheel), "5")
  assert.equal(again.landing.commit.state, "owed")
  assert.match(again.landing.commit.observed, /nothing to commit/)
  assert.equal(again.ok, true)
})

test("land carries the ceremony notes written into the vessel, and nothing else under ceremonies/", async (t) => {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel()
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const result = await mintEpisode(context(repos, wheel), { title: "held", goal: "g", references: REFS, number: 6 })
  assert.equal(result.ok, true, JSON.stringify(result.closing))
  const ceremony = join(result.identity.dir, "ceremonies", "2f2d3a09-21ca-441e-a766-b0b4955ed1ea")
  await mkdir(ceremony, { recursive: true })
  await writeFile(join(ceremony, "notes.md"), "# talking circle\n", "utf8")
  await writeFile(join(ceremony, "draft.md"), "not landed by the door\n", "utf8")

  const landed = await landEpisode(context(repos, wheel), "6")
  assert.equal(landed.landing.commit.state, "committed")
  const rel = `${relative(repos.gitRoot, result.identity.dir)}/ceremonies/2f2d3a09-21ca-441e-a766-b0b4955ed1ea`
  assert.ok(landed.files.includes(`${rel}/notes.md`))
  assert.equal(landed.files.includes(`${rel}/draft.md`), false)
  assert.match(git(repos.gitRoot, "ls-files", "--", rel), /notes\.md/)
  assert.doesNotMatch(git(repos.gitRoot, "ls-files", "--", rel), /draft\.md/)
})

test("land carries the images added under images/ with their records, and nothing else there", async (t) => {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel()
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const result = await mintEpisode(context(repos, wheel), { title: "pictures", goal: "g", references: REFS, number: 7 })
  assert.equal(result.ok, true, JSON.stringify(result.closing))
  const images = join(result.identity.dir, "images")
  await mkdir(join(images, "screenwalk-2610061207"), { recursive: true })
  await writeFile(join(images, "cover.webp"), "RIFF0000WEBP", "utf8")
  await writeFile(join(images, "cover.webp.yaml"), "media: cover.webp\nrole: cover\n", "utf8")
  await writeFile(join(images, "screenwalk-2610061207", "frame.webp"), "RIFF0000WEBP", "utf8")
  await writeFile(join(images, "screenwalk-2610061207", "frame.webp.yaml"), "media: frame.webp\n", "utf8")
  await writeFile(join(images, "draft-render.png"), "an agent's draft, no record", "utf8")
  await writeFile(join(images, "render.py"), "print('not an image')\n", "utf8")
  await writeFile(join(images, ".cover.webp-x.tmp"), "half", "utf8")

  const landed = await landEpisode(context(repos, wheel), "7")
  assert.equal(landed.landing.commit.state, "committed")
  const rel = `${relative(repos.gitRoot, result.identity.dir)}/images`
  for (const file of ["cover.webp", "cover.webp.yaml", "screenwalk-2610061207/frame.webp", "screenwalk-2610061207/frame.webp.yaml"]) {
    assert.ok(landed.files.includes(`${rel}/${file}`), `${file} landed`)
  }
  assert.equal(landed.files.includes(`${rel}/render.py`), false)
  assert.equal(landed.files.includes(`${rel}/draft-render.png`), false, "an image without its record is not the door's")
  assert.equal(landed.files.some((f) => f.endsWith(".tmp")), false)
})

test("lineage: manifest edge + wheel edge, landed; idempotent on repeat", async (t) => {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel()
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const ctx = context(repos, wheel)
  const a = await mintEpisode(ctx, { title: "first", goal: "g", references: REFS, number: 1 })
  const b = await mintEpisode(ctx, { title: "second", goal: "g", references: REFS, number: 2 })
  assert.equal(a.ok && b.ok, true)

  const edge = await authorEpisodeLineage(ctx, "ep2", { field: "continues_from", to: "1", relation: "the second continues the first" })
  assert.equal(edge.edges.length, 1)
  assert.equal(edge.edges[0].manifest.alreadyPresent, false)
  assert.equal(edge.edges[0].wheel.state, "created")
  assert.equal(edge.landing.landing.commit.state, "committed")
  assert.match(await readFile(join(b.identity.dir, "episode.yaml"), "utf8"), /lineage:\n  continues_from:\n    - episode: 1/)
  assert.equal(edge.ok, true)

  const repeat = await authorEpisodeLineage(ctx, "ep2", { field: "continues_from", to: "1", relation: "the second continues the first" })
  assert.equal(repeat.edges[0].manifest.alreadyPresent, true)
  assert.equal(repeat.edges[0].wheel.state, "already-present")
  assert.equal(repeat.landing.landing.commit.state, "owed")

  // An edge on the wheel without words receives the manifest's sentence, never a caller's new one (jgwill/Miadi#702).
  const onWheel = wheel.store.edges.find((e) => e.from_id.endsWith(b.identity.path) && e.to_id.endsWith(a.identity.path))
  delete onWheel.description
  const reworded = await authorEpisodeLineage(ctx, "ep2", { field: "continues_from", to: "1", relation: "different words, same pair" })
  assert.equal(reworded.edges[0].manifest.alreadyPresent, true)
  assert.equal(reworded.edges[0].wheel.described, true)
  assert.equal(onWheel.description ?? wheel.store.edges.find((e) => e.from_id === onWheel.from_id && e.to_id === onWheel.to_id).description, "the second continues the first")

  await assert.rejects(
    () => authorEpisodeLineage(ctx, "ep2", { field: "sideways", to: "1", relation: "x" }),
    (error) => error instanceof EpisodeServiceError && error.code === "invalid_field",
  )
})

test("inquiry: relate + sync an artefact on the shelf by name, register the weave, land the copy", async (t) => {
  const repos = await makeChronicleRepos()
  const wheel = await makeWheel()
  t.after(async () => {
    await wheel.close()
    await repos.cleanup()
  })
  const ctx = context(repos, wheel)
  const artefact = join(ctx.inquiryRoot, "ep3-a-question-260904-abc")
  await mkdir(artefact, { recursive: true })
  await writeFile(join(artefact, "README.md"), "# a question\n")
  const ep = await mintEpisode(ctx, { title: "third", goal: "g", references: REFS, number: 3 })
  assert.equal(ep.ok, true)

  await assert.rejects(
    () => weaveEpisodeInquiry(ctx, "3", { artefact: "../escape" }),
    (error) => error instanceof EpisodeServiceError && error.code === "invalid_artefact",
  )
  const woven = await weaveEpisodeInquiry(ctx, "3", { artefact: "ep3-a-question-260904-abc", issue: "miadisabelle/Etuaptmumk-RSM#265" })
  assert.equal(woven.inquiry.related.issue, "miadisabelle/Etuaptmumk-RSM#265")
  assert.equal(woven.inquiry.synced.status, "synced")
  assert.equal(woven.inquiry.registered.registered.length, 1)
  assert.match(woven.inquiry.artefactSide, /another repository/)
  assert.equal(existsSync(join(ep.identity.dir, "inquiry", "ep3-a-question-260904-abc", "README.md")), true)
  assert.equal(woven.landing.landing.commit.state, "committed")
  const shown = git(repos.gitRoot, "show", "--stat", "--format=%s", "HEAD")
  assert.match(shown, /inquiry\/weave\.yaml/)
  assert.match(shown, /inquiry\/ep3-a-question-260904-abc\/README\.md/)
  assert.equal(woven.ok, true, JSON.stringify(woven.closing))
})
