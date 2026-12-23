/**
 * The terminal surface — SPEC-TERMINAL.md v1.2.
 *
 * The rules under test are the ones the foundations packet earned, so each
 * case names what would break if it regressed rather than restating the code.
 */
import { after, test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"

import { runCli } from "../dist/cli.js"
import {
  parseMiadiChronicleUri,
  judgeFragment,
  ARTIFACT_SEGMENTS,
} from "../dist/chronicle-dsl.js"
import {
  osc8,
  encodeForOsc8,
  fileUrl,
  terminalRef,
  wheelArtifactUrl,
  WHEEL_PAGE_DOORS,
} from "../dist/chronicle-terminal.js"
import { wheelNodeId, WHEEL_ARTIFACT_KINDS } from "../dist/chronicle-dsl.js"
import { captureStream, makeEpisode, makeRoots } from "./fixtures.mjs"

const ESC = "\u001b"

function run(argv, { roots, env = {} } = {}) {
  const stdout = captureStream()
  const stderr = captureStream()
  return runCli(argv, {
    env: { MIADI_CHRONICLE_ROOT: roots.chronicleRoot, ...env },
    stdout,
    stderr,
  }).then((code) => ({ code, stdout: stdout.text, stderr: stderr.text }))
}

async function seed() {
  const roots = await makeRoots()
  await makeEpisode(roots.chronicleRoot, "2026-07-13-episode-126-mila-ai-indigenous-gathering")
  await makeEpisode(roots.chronicleRoot, "2026-06-24-episode-092-relational-accountability")
  // Two episode-011 folders: the catalog really does hold duplicate numbers.
  await makeEpisode(roots.chronicleRoot, "2026-05-11-episode-011-portal-of-knowledge")
  await makeEpisode(roots.chronicleRoot, "2026-05-11-episode-011-two-track-orchestration")
  return roots
}

// --- the rootless form (foundations: persistent-identification §3.1) --------

test("rootless is canonical and // is accepted forever", () => {
  // `//` is RFC 3986's authority marker: every conformant parser reads the
  // first segment as a host, so `miadi-chronicle://126` has an EMPTY path and
  // stock parsers disagree with ours. Both forms parse; one is emitted.
  const rootless = parseMiadiChronicleUri("miadi-chronicle:092/126")
  const legacy = parseMiadiChronicleUri("miadi-chronicle://092/126")
  assert.deepEqual(rootless.segments, ["092", "126"])
  assert.deepEqual(legacy.segments, ["092", "126"])
  assert.equal(rootless.canonical, "miadi-chronicle:092/126")
  assert.equal(legacy.canonical, "miadi-chronicle:092/126")
  assert.equal(new URL(legacy.canonical).pathname, "092/126")
})

test("canonical carries query, mc.* options and fragment", () => {
  const parsed = parseMiadiChronicleUri(
    "miadi-chronicle://126?view=wheel&mc.show=card#scene=river",
  )
  assert.equal(parsed.query.view, "wheel")
  assert.equal(parsed.options.show, "card")
  assert.equal(parsed.fragment, "scene=river")
  assert.match(parsed.canonical, /^miadi-chronicle:126\?/)
  assert.ok(parsed.canonical.includes("mc.show=card"))
  assert.ok(parsed.canonical.endsWith("#scene=river"))
})

test("a malformed reference is null, never a throw", () => {
  for (const bad of ["https://example.com", "miadi-chronicle:", "not a uri", ""]) {
    assert.equal(parseMiadiChronicleUri(bad), null)
  }
  // Broken percent-escapes decode as literal text (SPEC §1 leniency).
  assert.equal(parseMiadiChronicleUri("miadi-chronicle:126?a=%zz").query.a, "%zz")
})

// --- the artifact registry (SPEC §7.1, widened) -----------------------------

test("every reserved artifact segment is recognised and stripped", () => {
  assert.deepEqual(Object.keys(ARTIFACT_SEGMENTS), [
    "services-inventory",
    "state-machine",
    "captures",
    "recordings",
    "inquiry",
    "plans",
    "ceremonies",
    "circles",
    "foundations",
    "prototypes",
    "capabilities",
    "compaction",
  ])
  const inv = parseMiadiChronicleUri("miadi-chronicle:311/services-inventory")
  assert.equal(inv.artifact, "inventory")
  assert.deepEqual(inv.episodeSegments, ["311"])
  const sm = parseMiadiChronicleUri("miadi-chronicle:103/state-machine")
  assert.equal(sm.artifact, "state-machine")
  assert.deepEqual(sm.episodeSegments, ["103"])
})

test("mc.show= names an artifact without a path segment", () => {
  assert.equal(parseMiadiChronicleUri("miadi-chronicle:311?mc.show=inventory").artifact, "inventory")
  assert.equal(
    parseMiadiChronicleUri("miadi-chronicle:103?mc.show=diagram").artifact,
    "state-machine",
  )
})

test("a lone artifact segment stays an ordinary episode reference", () => {
  // With no episode before it there is nothing to resolve the artifact
  // against; it must not become a reference to no machine in particular.
  const parsed = parseMiadiChronicleUri("miadi-chronicle:state-machine")
  assert.equal(parsed.artifact, null)
  assert.deepEqual(parsed.episodeSegments, ["state-machine"])
})

// --- fragment durability (SPEC-TERMINAL §4.3) -------------------------------

test("name-keyed fragments are durable, positional ones are refused", () => {
  // V002 forces tree-wide unique state names, so a name survives structural
  // motion. `{state, index}` shifts on any sibling insert — and resolves to
  // the wrong element without raising, which is the failure mode that
  // outnumbers outright breakage roughly 3:1.
  assert.equal(judgeFragment("state=Gathering").durable, true)
  assert.equal(judgeFragment("event=ARTEFACT_CAPTURED").durable, true)
  for (const key of ["transition", "parameter", "action", "source"]) {
    const verdict = judgeFragment(`${key}=Gathering:2`)
    assert.equal(verdict.durable, false)
    assert.match(verdict.reason, /positionally/)
  }
})

test("an unknown fragment key is preserved, not refused", () => {
  // SPEC §1: unknown parameters are preserved, never fatal.
  assert.equal(judgeFragment("scene=river").durable, true)
  assert.equal(judgeFragment(undefined), null)
})

// --- OSC 8 emission ---------------------------------------------------------

test("osc8 uses ST, never BEL", () => {
  const link = osc8("file://host/x", "label")
  assert.equal(link, `${ESC}]8;;file://host/x${ESC}\\label${ESC}]8;;${ESC}\\`)
  assert.ok(!link.includes("\u0007"))  // BEL is xterm legacy; ST is the standard
})

test("label and target are independent — the whole point of a marked anchor", () => {
  // Under regex linkification the anchor's value IS the matched text, so
  // label and target cannot differ. This is the property that buys us the
  // chip form in a terminal.
  const link = osc8("file://host/deep/path.json", "Mila gathering")
  assert.ok(link.includes("Mila gathering"))
  assert.ok(link.includes("file://host/deep/path.json"))
})

test("an id is omitted by default and emitted when asked", () => {
  assert.ok(osc8("u", "l").startsWith(`${ESC}]8;;u`))
  assert.ok(osc8("u", "l", { id: "x" }).startsWith(`${ESC}]8;id=x;u`))
})

test("bytes outside the OSC repertoire are percent-encoded", () => {
  // ECMA-48 §5.6 constrains a command string to printable ASCII.
  assert.equal(encodeForOsc8("a b"), "a b")
  assert.equal(encodeForOsc8("é"), "%C3%A9")
  assert.equal(encodeForOsc8("a\nb"), "a%0Ab")
})

test("an over-long URI degrades to the bare label rather than truncating", () => {
  // A link truncated mid-URI points somewhere real and wrong.
  const link = osc8(`file://host/${"x".repeat(2100)}`, "label")
  assert.equal(link, "label")
})

test("terminalRef emits the anchor AND the address in angle brackets", () => {
  // Two requirements at once: OSC 8's own rule that a hyperlink "should not be
  // the only means of figuring out the target", and RFC 3986 App. C's
  // delimiter recommendation — which is what survives `script` and xterm.
  const line = terminalRef("miadi-chronicle:126", "Mila", "file://host/x")
  assert.ok(line.includes(`${ESC}]8;;`))
  assert.ok(line.endsWith("<miadi-chronicle:126>"))
})

// --- file:// carries the host (RFC 8089; OSC 8's ssh rule) ------------------

test("file URLs name this host — an empty authority is wrong over ssh", () => {
  assert.equal(fileUrl("/srv/miadi/x", "gaia"), "file://gaia/srv/miadi/x")
  assert.ok(!fileUrl("/srv/miadi/x", "gaia").startsWith("file:///"))
})

test("file URL path segments are encoded, separators are not", () => {
  assert.equal(fileUrl("/srv/a b/c.json", "gaia"), "file://gaia/srv/a%20b/c.json")
})

// --- the CLI, end to end ----------------------------------------------------

test("a reference opens every door it has, room first", async () => {
  const roots = await seed()
  try {
    const { code, stdout } = await run(["resolve", "miadi-chronicle:126", "--json"], {
      roots,
      env: { MIADI_URL_BASE_INTERNAL: "https://tail.example", MIADI_URL_BASE: "https://public.example" },
    })
    assert.equal(code, 0)
    const result = JSON.parse(stdout)
    assert.equal(result.resolution.resolved, true)
    assert.equal(result.canonical, "miadi-chronicle:126")
    assert.equal(result.modality, "relational")
    // Three fronts serve the same room, the wheel offers three page doors,
    // and the vessel is the last. Rooms lead because they are the only ones
    // whose 200 means anything.
    assert.deepEqual(
      result.destinations.map((d) => d.label),
      [
        "room·local",
        "room·tailnet",
        "room·public",
        "wheel·graph",
        "wheel·node",
        "wheel·relations",
        "file·vessel",
      ],
    )
    // A human click lands in a ROOM, not on the bytes. This is the assertion
    // that would have caught the draft that opened emacs on raw JSON.
    assert.equal(result.openKind, "room")
    assert.ok(result.open.endsWith("/chronicle/2026-07-13-episode-126-mila-ai-indigenous-gathering"))
    // And the bytes are still guaranteed, on their own field.
    assert.ok(result.path.startsWith(roots.chronicleRoot))
  } finally {
    await roots.cleanup()
  }
})

test("shareable is never a localhost URL", async () => {
  // A localhost link pasted into a chronicle, an issue or a voice record works
  // for exactly one reader on exactly one machine.
  const roots = await seed()
  try {
    const { stdout } = await run(["resolve", "miadi-chronicle:126", "--json"], {
      roots,
      env: { MIADI_URL_BASE: "https://public.example" },
    })
    const result = JSON.parse(stdout)
    assert.ok(result.shareable.startsWith("https://public.example/"))
    assert.ok(!result.shareable.includes("127.0.0.1"))
  } finally {
    await roots.cleanup()
  }
})

test("a base preference reorders the doors and never removes one", async () => {
  const roots = await seed()
  try {
    const env = { MIADI_URL_BASE_INTERNAL: "https://tail.example", MIADI_URL_BASE: "https://public.example" }
    const { stdout } = await run(
      ["resolve", "miadi-chronicle:126", "--json", "--base", "public"],
      { roots, env },
    )
    const result = JSON.parse(stdout)
    assert.equal(result.destinations[0].base, "public")
    // Reordered, not shortened: three rooms + three wheel pages + the vessel.
    assert.equal(result.destinations.length, 7)
  } finally {
    await roots.cleanup()
  }
})

test("--local leads with the file, still offering the rooms", async () => {
  const roots = await seed()
  try {
    const { stdout } = await run(["resolve", "miadi-chronicle:126", "--json", "--local"], { roots })
    const result = JSON.parse(stdout)
    assert.ok(result.open.startsWith("file://"))
    assert.ok(result.destinations.some((d) => d.kind === "room"))
    assert.ok(result.destinations.some((d) => d.kind === "wheel-page"))
  } finally {
    await roots.cleanup()
  }
})

test("a waypoint that fails never fails the target", async () => {
  const roots = await seed()
  try {
    const { code, stdout } = await run(
      ["resolve", "miadi-chronicle:99999/126", "--json"],
      { roots },
    )
    assert.equal(code, 0)
    const result = JSON.parse(stdout)
    assert.equal(result.resolution.resolved, true)
    assert.equal(result.resolution.waypoints[0].resolved, false)
  } finally {
    await roots.cleanup()
  }
})

test("ambiguity is surfaced as alternates, never hidden", async () => {
  const roots = await seed()
  try {
    const { stdout } = await run(["resolve", "miadi-chronicle:011", "--json"], { roots })
    const result = JSON.parse(stdout)
    // Deterministic pick: lexicographically first folder name.
    assert.equal(result.resolution.target.name, "2026-05-11-episode-011-portal-of-knowledge")
    assert.deepEqual(result.resolution.target.alternates, [
      "2026-05-11-episode-011-two-track-orchestration",
    ])
  } finally {
    await roots.cleanup()
  }
})

test("an unresolvable reference is data at exit 0; an unparseable one is exit 2", async () => {
  const roots = await seed()
  try {
    const missing = await run(["resolve", "miadi-chronicle:99999", "--json"], { roots })
    assert.equal(missing.code, 0)
    assert.equal(JSON.parse(missing.stdout).resolution.resolved, false)
    assert.equal(JSON.parse(missing.stdout).modality, "none")

    const junk = await run(["resolve", "https://example.com"], { roots })
    assert.equal(junk.code, 2)
    assert.match(junk.stderr, /not a chronicle reference/)
  } finally {
    await roots.cleanup()
  }
})

test("the inventory artifact resolves to the census file", async () => {
  const roots = await seed()
  try {
    const dir = await makeEpisode(roots.chronicleRoot, "2026-08-05-episode-311-factory")
    await writeFile(join(dir, "services-inventory.json"), JSON.stringify([{ name: "hub" }]))
    const { stdout } = await run(
      ["resolve", "miadi-chronicle:311/services-inventory", "--json"],
      { roots },
    )
    const result = JSON.parse(stdout)
    assert.equal(result.artifact.kind, "inventory")
    assert.ok(result.artifact.path.endsWith("services-inventory.json"))
    assert.ok(result.path.endsWith("services-inventory.json"))
    // The census file is offered as a door, but the room still leads.
    assert.equal(result.openKind, "room")
    assert.ok(result.destinations.some((d) => d.label === "file·inventory"))
  } finally {
    await roots.cleanup()
  }
})

test("prototypes resolve to the published address each one holds in episode.yaml", async () => {
  // Earned 2026-10-15: Episode 120 held two Author's Desk prototypes and no
  // reference could name them. The editing address stays on the wheel node.
  const roots = await seed()
  try {
    await makeEpisode(roots.chronicleRoot, "2026-07-10-episode-120-media-editor", {
      episodeYaml: [
        "episode: 120",
        "prototypes:",
        "  - id: 'miadi-factory-interface-analysis'",
        "    title: 'Miadi Factory Interface Analysis'",
        "    url: 'https://miadi-factory-interface-analysis.vercel.app/'",
        "  - id: 'miadi-factory-author-s-desk-pto2-261012'",
        "    title: 'The Author''s Desk Pto2'",
        "    url: 'https://miadi-author-desk.ai.studio/'",
        "",
      ].join("\n"),
    })
    const parsed = parseMiadiChronicleUri("miadi-chronicle:120/prototypes/miadi-factory-author-s-desk-pto2-261012")
    assert.equal(parsed.artifact, "prototypes")
    assert.equal(parsed.artifactName, "miadi-factory-author-s-desk-pto2-261012")
    assert.deepEqual(parsed.episodeSegments, ["120"])

    const list = JSON.parse((await run(["resolve", "miadi-chronicle:120/prototypes", "--json"], { roots })).stdout)
    assert.equal(list.artifact.kind, "prototypes")
    assert.deepEqual(list.artifact.prototypes.map((p) => p.id), [
      "miadi-factory-interface-analysis",
      "miadi-factory-author-s-desk-pto2-261012",
    ])
    // The list follows the room, which shows the episode holding them.
    assert.equal(list.openKind, "room")
    assert.ok(list.destinations.some((d) => d.label === "prototype·miadi-factory-interface-analysis"))

    const one = JSON.parse(
      (await run(["resolve", "miadi-chronicle:120/prototypes/miadi-factory-author-s-desk-pto2-261012", "--json"], { roots })).stdout,
    )
    assert.equal(one.openKind, "prototype")
    assert.equal(one.open, "https://miadi-author-desk.ai.studio/")
    assert.equal(one.shareable, "https://miadi-author-desk.ai.studio/")

    // Asked for and not held: a partial answer, reported.
    const none = JSON.parse((await run(["resolve", "miadi-chronicle:120/prototypes/nope", "--json"], { roots })).stdout)
    assert.equal(none.artifact, null)
    assert.equal(none.modality, "standalone")
  } finally {
    await roots.cleanup()
  }
})

test("a compaction checkpoint and its layers resolve, and a layer opens in the room on its file", async () => {
  // Earned 2026-10-15: the Author's Desk cites a checkpoint layer by this
  // address, and it resolved to nothing.
  const roots = await seed()
  try {
    const dir = await makeEpisode(roots.chronicleRoot, "2026-10-15-episode-557-article")
    await mkdir(join(dir, "compaction", "checkpoint-261015-02"), { recursive: true })
    await writeFile(join(dir, "compaction", "checkpoint-261015-02", "human-abstract.md"), "# abstract\n")

    const layer = parseMiadiChronicleUri("miadi-chronicle:557/compaction/checkpoint-261015-02/human-abstract.md")
    assert.equal(layer.artifact, "compaction")
    assert.equal(layer.artifactName, "checkpoint-261015-02/human-abstract.md")
    assert.deepEqual(layer.episodeSegments, ["557"])
    assert.deepEqual(parseMiadiChronicleUri("miadi-chronicle:557/compaction/checkpoint-261015-02").episodeSegments, ["557"])
    assert.deepEqual(parseMiadiChronicleUri("miadi-chronicle:557/compaction").episodeSegments, ["557"])
    assert.equal(parseMiadiChronicleUri("miadi-chronicle:557/compaction/../x").artifactName, undefined)

    const one = JSON.parse(
      (await run(["resolve", "miadi-chronicle:557/compaction/checkpoint-261015-02/human-abstract.md", "--json"], { roots })).stdout,
    )
    assert.equal(one.artifact.kind, "compaction")
    assert.ok(one.path.endsWith(join("compaction", "checkpoint-261015-02", "human-abstract.md")))
    assert.ok(one.destinations.some((d) => d.kind === "room" && d.url.includes("file=compaction%2Fcheckpoint-261015-02%2Fhuman-abstract.md")))

    const folder = JSON.parse((await run(["resolve", "miadi-chronicle:557/compaction/checkpoint-261015-02", "--json"], { roots })).stdout)
    assert.ok(folder.path.endsWith("checkpoint-261015-02"))

    const none = JSON.parse((await run(["resolve", "miadi-chronicle:557/compaction/checkpoint-nope", "--json"], { roots })).stdout)
    assert.equal(none.artifact, null)
    assert.equal(none.modality, "standalone")
  } finally {
    await roots.cleanup()
  }
})

test("state-machine prefers the diagrams convention and lists the rest", async () => {
  const roots = await seed()
  try {
    const dir = await makeEpisode(roots.chronicleRoot, "2026-06-28-episode-103-film-preprod")
    await mkdir(join(dir, "diagrams"), { recursive: true })
    await writeFile(join(dir, "diagrams", "film-preprod.smdf.json"), "{}")
    await writeFile(join(dir, "diagrams", "film-postprod.smdf.json"), "{}")
    const { stdout } = await run(["resolve", "miadi-chronicle:103/state-machine", "--json"], {
      roots,
    })
    const result = JSON.parse(stdout)
    assert.equal(result.artifact.kind, "state-machine")
    assert.ok(result.artifact.path.endsWith("film-postprod.smdf.json"))
    assert.equal(result.artifact.alternates.length, 1)
  } finally {
    await roots.cleanup()
  }
})

test("state-machine falls back to smdf_files in the census", async () => {
  const roots = await seed()
  try {
    // The census already walks service → SMDF document → episode; when the
    // diagrams convention is empty, that link is the one that answers.
    const dir = await makeEpisode(roots.chronicleRoot, "2026-08-05-episode-312-loom")
    await writeFile(
      join(dir, "services-inventory.json"),
      JSON.stringify([{ name: "stateloom-hub", smdf_files: ["/repos/smcraft/statemachine.smdf.json"] }]),
    )
    const { stdout } = await run(["resolve", "miadi-chronicle:312/state-machine", "--json"], {
      roots,
    })
    const result = JSON.parse(stdout)
    assert.equal(result.artifact.path, "/repos/smcraft/statemachine.smdf.json")
  } finally {
    await roots.cleanup()
  }
})

test("an artifact missing from a resolved episode is standalone, not a failure", async () => {
  const roots = await seed()
  try {
    const { stdout } = await run(
      ["resolve", "miadi-chronicle:126/state-machine", "--json"],
      { roots },
    )
    const result = JSON.parse(stdout)
    assert.equal(result.resolution.resolved, true)
    assert.equal(result.artifact, null)
    // Harvest: the episode answered, the artifact layer did not.
    assert.equal(result.modality, "standalone")
    assert.ok(result.path.startsWith(roots.chronicleRoot))
  } finally {
    await roots.cleanup()
  }
})

test("--raw drops the escape; the default carries it", async () => {
  const roots = await seed()
  try {
    const plain = await run(["resolve", "miadi-chronicle:126"], { roots })
    const raw = await run(["resolve", "miadi-chronicle:126", "--raw"], { roots })
    assert.ok(plain.stdout.includes(`${ESC}]8;;`))
    assert.ok(!raw.stdout.includes(`${ESC}]8;;`))
    // Both keep the address legible — that is the non-negotiable half.
    assert.ok(plain.stdout.includes("<miadi-chronicle:126>"))
    assert.ok(raw.stdout.includes("<miadi-chronicle:126>"))
  } finally {
    await roots.cleanup()
  }
})

test("modality is printed on every human-readable run", async () => {
  // This assertion is the field's warrant. HTTP's equivalent (RFC 7234's
  // Warning header) was obsoleted for never being surfaced to users; if this
  // test ever goes away, the field should go with it.
  const roots = await seed()
  try {
    const { stdout } = await run(["resolve", "miadi-chronicle:126", "--raw"], { roots })
    assert.match(stdout, /modality: relational/)
  } finally {
    await roots.cleanup()
  }
})

test("a room door exists even when the vessel does not", async () => {
  // The room is served from a catalog entry, not from this disk — so an
  // episode whose folder is unreadable here still has somewhere to be read.
  const roots = await seed()
  try {
    const { stdout } = await run(
      ["resolve", "miadi-chronicle:126", "--json", "--web-url", "https://miadi.example/"],
      { roots },
    )
    const result = JSON.parse(stdout)
    const room = result.destinations.find((d) => d.kind === "room")
    assert.ok(room.url.startsWith("https://miadi.example/chronicle/"))
    assert.ok(!room.url.includes("//chronicle"))
  } finally {
    await roots.cleanup()
  }
})

// --- the wheel layer -------------------------------------------------------

test("a wheel node id is chronicle:<full folder name>", () => {
  // The observed format, not the expected one. The episode NUMBER is not a key
  // anywhere on the wheel.
  assert.equal(
    wheelNodeId("2026-08-05-episode-311-factory"),
    "chronicle:2026-08-05-episode-311-factory",
  )
})

test("wheel artifacts are keyed by episode_path, never by number", () => {
  // Measured on the live wheel: ?episode_number=320 returns 0 records for an
  // episode whose ?episode_path=<folder> returns 1 — the records carry no
  // episode_number field and the filter compares strictly.
  const url = wheelArtifactUrl("captures", "2026-08-12-episode-320-finishing", "http://wheel")
  assert.ok(url.includes("episode_path=2026-08-12-episode-320-finishing"))
  assert.ok(!url.includes("episode_number"))
  assert.equal(
    wheelArtifactUrl("inquiry", "ep", "http://wheel"),
    "http://wheel/api/inquiry-weaves?episode_path=ep",
  )
  assert.equal(
    wheelArtifactUrl("plans", "ep", "http://wheel"),
    "http://wheel/api/plan-perspectives?episode_path=ep",
  )
  // Vessel-backed kinds have no wheel endpoint.
  assert.equal(wheelArtifactUrl("inventory", "ep", "http://wheel"), null)
  assert.equal(wheelArtifactUrl("state-machine", "ep", "http://wheel"), null)
})

test("recordings is an alias for captures, not a separate kind", () => {
  const rec = parseMiadiChronicleUri("miadi-chronicle:320/recordings")
  const cap = parseMiadiChronicleUri("miadi-chronicle:320/captures")
  assert.equal(rec.artifact, "captures")
  assert.equal(cap.artifact, "captures")
})

test("wheel page doors are offered after the room, and are known to be unverifiable", () => {
  // /graph, /nodes and /relations are all "use client": the shell is identical
  // for any parameter and returns 200 for a fabricated node. Forgewright has
  // the same shape. Only GET /api/nodes/<id> discriminates.
  assert.deepEqual(
    WHEEL_PAGE_DOORS.map((d) => d.label),
    ["wheel·graph", "wheel·node", "wheel·relations"],
  )
})

test("a wheel-backed artifact adds a door and stays relational", async () => {
  const roots = await seed()
  try {
    const { stdout } = await run(
      ["resolve", "miadi-chronicle:126/captures", "--json"],
      { roots, env: { MW_API_URL: "http://wheel.example" } },
    )
    const result = JSON.parse(stdout)
    // No file is looked for — these live in the relational layer by design, so
    // reporting "absent from the vessel" would report the architecture as a gap.
    assert.equal(result.artifact, null)
    assert.equal(result.modality, "relational")
    const api = result.destinations.find((d) => d.kind === "wheel-api")
    assert.equal(api.label, "wheel·captures")
    assert.ok(api.url.startsWith("http://wheel.example/api/captures?episode_path="))
  } finally {
    await roots.cleanup()
  }
})

test("every wheel-backed kind is declared, so none silently looks for a file", () => {
  assert.deepEqual([...WHEEL_ARTIFACT_KINDS], ["captures", "inquiry", "plans", "ceremonies", "circles"])
})

// --- ceremonies and circles (SPEC §9, jgwill/Miadi#680) ------------------------

import { parseWheelRefUri, isWheelRefUri, resolveChronicleUri } from "../dist/chronicle-dsl.js"

test("a ceremony or circle reference carries the wheel id verbatim, rootless", () => {
  const circle = parseWheelRefUri("miadi-circle://circle:1790153219791:zv10r2?mc.show=card")
  assert.equal(circle.kind, "circle")
  assert.equal(circle.id, "circle:1790153219791:zv10r2")
  assert.equal(circle.canonical, "miadi-circle:circle:1790153219791:zv10r2")
  assert.equal(parseWheelRefUri("miadi-ceremony:ceremony:ep326:ilex-mobile-successor:001").id, "ceremony:ep326:ilex-mobile-successor:001")
  assert.equal(parseWheelRefUri("miadi-ceremony:a b"), null)
  assert.equal(isWheelRefUri("miadi-chronicle:349"), false)
})

test("the episode lists are wheel-backed artifacts with a wheel door", () => {
  assert.equal(parseMiadiChronicleUri("miadi-chronicle:349/ceremonies").artifact, "ceremonies")
  assert.deepEqual(parseMiadiChronicleUri("miadi-chronicle:349/circles").episodeSegments, ["349"])
  assert.ok(WHEEL_ARTIFACT_KINDS.includes("ceremonies") && WHEEL_ARTIFACT_KINDS.includes("circles"))
  assert.equal(
    wheelArtifactUrl("ceremonies", "2026-09-17-episode-349-x", "http://wheel"),
    "http://wheel/api/ceremonies?episode_path=2026-09-17-episode-349-x",
  )
})

test("resolve prints a ceremony's page on every front and the wheel's record, nothing more", async () => {
  const roots = await makeRoots()
  after(() => roots.cleanup())
  const { code, stdout } = await run(
    ["resolve", "miadi-ceremony:c63c657a-be40-443a-b20f-bcbdf9da9d30", "--json"],
    { roots, env: { MIADI_URL_BASE: "https://public.example", MIADI_CHRONICLE_MW_URL: "http://wheel.example" } },
  )
  assert.equal(code, 0)
  const result = JSON.parse(stdout)
  assert.equal(result.kind, "ceremony")
  assert.deepEqual(
    result.destinations.map((d) => d.url),
    [
      "http://127.0.0.1:3335/ceremony/c63c657a-be40-443a-b20f-bcbdf9da9d30",
      "https://public.example/ceremony/c63c657a-be40-443a-b20f-bcbdf9da9d30",
      "http://wheel.example/api/ceremonies/c63c657a-be40-443a-b20f-bcbdf9da9d30",
    ],
  )
  assert.equal(result.shareable, "https://public.example/ceremony/c63c657a-be40-443a-b20f-bcbdf9da9d30")
})

test("resolve opens a circle's page with its id encoded", async () => {
  const roots = await makeRoots()
  after(() => roots.cleanup())
  const { code, stdout } = await run(["resolve", "miadi-circle://circle:1:ab", "--raw"], {
    roots,
    env: { MIADI_CHRONICLE_MW_URL: "http://wheel.example" },
  })
  assert.equal(code, 0)
  assert.match(stdout, /circle \[circle·local\] \[wheel·record\] <miadi-circle:circle:1:ab>/)
  assert.match(stdout, /http:\/\/127\.0\.0\.1:3335\/circles\/circle%3A1%3Aab/)
  assert.match(stdout, /http:\/\/wheel\.example\/api\/nodes\/circle%3A1%3Aab/)
  assert.match(stdout, /canonical: miadi-circle:circle:1:ab/)
})

import { createServer } from "node:http"
import { resolveWheelRefForTerminal } from "../dist/chronicle-terminal.js"

test("--verify: a circle id must name a circle node, and a ceremony prefix names its one ceremony", async () => {
  const FULL = "c63c657a-be40-443a-b20f-bcbdf9da9d30"
  const server = createServer((req, res) => {
    const url = decodeURIComponent(req.url)
    const send = (status, body) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)) }
    if (url === "/api/nodes/node:human:1:a") return send(200, { id: "node:human:1:a", type: "human" })
    if (url === "/api/nodes/circle:1:b") return send(200, { id: "circle:1:b", type: "circle" })
    if (url === `/api/ceremonies/${FULL}`) return send(200, { id: FULL })
    if (url === "/api/ceremonies?limit=all") return send(200, { ceremonies: [{ id: FULL }, { id: "b8f931ce-0000-4000-8000-000000000001" }, { id: "b8f931ce-0000-4000-8000-000000000002" }] })
    send(404, { error: "not found" })
  })
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  after(() => server.close())
  const wheelUrl = `http://127.0.0.1:${server.address().port}`
  const verify = (uri) => resolveWheelRefForTerminal(uri, { bases: {}, wheelUrl, verify: true }).then((r) => r.wheel)

  const person = await verify("miadi-circle:node:human:1:a")
  assert.equal(person.exists, false)
  assert.match(person.error, /not a circle: human node/)
  assert.equal((await verify("miadi-circle:circle:1:b")).exists, true)
  const prefix = await verify("miadi-ceremony:c63c657a")
  assert.equal(prefix.exists, true)
  assert.equal(prefix.names, FULL)
  const ambiguous = await verify("miadi-ceremony:b8f931ce")
  assert.equal(ambiguous.exists, false)
  assert.match(ambiguous.error, /ambiguous: 2 ceremonies/)
  assert.equal((await verify("miadi-ceremony:ffffffff")).exists, false)
})

// --- a chapter's address (SPEC §15, jgwill/Miadi#1347) ----------------------

test("a chapter's address resolves its episode, opens the room on the chapter, and names its file", async () => {
  const roots = await seed()
  const dir = join(roots.chronicleRoot, "2026-07-13-episode-126-mila-ai-indigenous-gathering")
  await writeFile(join(dir, "chapter-03-the-gathering.md"), "# Chapter 3 · The gathering\n")
  const { code, stdout } = await run(["resolve", "miadi-chronicle://126/chapter-3", "--json"], {
    roots,
    env: { MIADI_WEB_BASE: "http://127.0.0.1:3335" },
  })
  assert.equal(code, 0)
  const answer = JSON.parse(stdout)
  assert.equal(answer.resolution.target.number, 126)
  assert.equal(answer.parsed.episodeSegment, "chapter-3")
  assert.deepEqual(answer.parsed.episodeSegments, ["126"])
  assert.equal(answer.resolution.target.route, "/chronicle/2026-07-13-episode-126-mila-ai-indigenous-gathering?segment=chapter-3")
  assert.equal(answer.path, join(dir, "chapter-03-the-gathering.md"))
})

test("only a name of the segment grammar after an episode is a chapter", () => {
  const segment = (uri) => parseMiadiChronicleUri(uri).episodeSegment
  assert.equal(segment("miadi-chronicle:587/chapter-08-simple-take-iris"), "chapter-08-simple-take-iris")
  assert.equal(segment("miadi-chronicle:583/587/interlude-07-08-what-it-holds"), "interlude-07-08-what-it-holds")
  assert.equal(segment("miadi-chronicle:1003/part-02"), "part-02")
  // A lone name has no episode; a file has an extension; a diagram, a packet and a checkpoint keep their own names.
  for (const other of ["chapter-03", "596/chapter-03-asgo-script.md", "596/chapter-choosing", "311/diagrams/chapter-01", "550/foundations/part-1", "557/compaction/part-1", "092/126"]) {
    assert.equal(segment(`miadi-chronicle:${other}`), undefined, other)
  }
  assert.equal(parseMiadiChronicleUri("miadi-chronicle://596/chapter-03#the-film").canonical, "miadi-chronicle:596/chapter-03#the-film")
})

test("a chapter is named by its number alone, and never opens the episode of that number", () => {
  const parsed = parseMiadiChronicleUri("miadi-chronicle://598/2#who-reads-it")
  assert.equal(parsed.episodeSegment, "chapter-02")
  assert.deepEqual(parsed.episodeSegments, ["598"])
  assert.equal(parsed.canonical, "miadi-chronicle:598/chapter-02#who-reads-it")
  const segment = (path) => parseMiadiChronicleUri(`miadi-chronicle:${path}`).episodeSegment
  assert.equal(segment("598/02"), "chapter-02")
  assert.equal(segment("44/12"), "chapter-12")
  assert.equal(segment("583/587/8"), "chapter-08")
  assert.equal(segment("2026-12-22-episode-598-what-an-episode-is-made-of/2"), "chapter-02")
  // Three digits are an episode reached through another (SPEC §1), and a number after a folder of the episode is a path.
  for (const other of ["092/126", "339/340", "092/005", "57/captures/2", "550/foundations/2", "557/compaction/2", "311/diagrams/2", "2"]) {
    assert.equal(segment(other), undefined, other)
  }
  // The episode numbered 2 exists: the address still answers for 598, or for nothing.
  const entries = [{ name: "2026-05-01-episode-002-two", number: 2 }, { name: "2026-12-22-episode-598-made-of", number: 598 }]
  const { resolution } = resolveChronicleUri("miadi-chronicle://598/2", entries)
  assert.equal(resolution.target.route, "/chronicle/2026-12-22-episode-598-made-of?segment=chapter-02")
  for (const lost of ["599/2", "598/captures/2", "nowhere/2"]) {
    assert.equal(resolveChronicleUri(`miadi-chronicle://${lost}`, entries).resolution.resolved, false, lost)
  }
  assert.equal(resolveChronicleUri("miadi-chronicle://598/002", entries).resolution.target.number, 2)
})
