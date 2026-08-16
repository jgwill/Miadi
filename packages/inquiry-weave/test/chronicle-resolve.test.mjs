/**
 * The terminal surface — SPEC-TERMINAL.md v1.2.
 *
 * The rules under test are the ones the foundations packet earned, so each
 * case names what would break if it regressed rather than restating the code.
 */
import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { join, dirname } from "node:path"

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
  assert.deepEqual([...WHEEL_ARTIFACT_KINDS], ["captures", "inquiry", "plans"])
})

// --- the installer ---------------------------------------------------------

test("install writes both files, is idempotent, and --force overwrites", async () => {
  const { installTerminalHandler, uninstallTerminalHandler, PLUGIN_CLASS } = await import(
    "../dist/terminal-install.js"
  )
  const { mkdtemp, readFile, writeFile, mkdir } = await import("node:fs/promises")
  const { tmpdir } = await import("node:os")
  const home = await mkdtemp(join(tmpdir(), "iw-terminal-"))

  const first = installTerminalHandler({
    homeDir: home,
    env: { MIADI_URL_BASE: "https://public.example", MW_API_URL: "http://wheel.example" },
  })
  assert.deepEqual(first.files.map((f) => f.state), ["written", "written", "written"])

  // The OS mechanism, not a workaround: a systemd user environment drop-in is
  // how a GUI process gets a variable a shell rc would never reach it with.
  const dropin = await readFile(first.files[1].path, "utf8")
  assert.ok(first.files[1].path.endsWith(".config/environment.d/50-miadi-chronicle.conf"))
  assert.ok(dropin.includes("MIADI_URL_BASE=https://public.example"))
  assert.ok(dropin.includes("MW_API_URL=http://wheel.example"))

  // Running it twice is safe — the repair path must not need a clean machine.
  assert.deepEqual(
    installTerminalHandler({ homeDir: home, env: {} }).files.map((f) => f.state),
    ["exists", "exists", "exists"],
  )
  assert.deepEqual(
    installTerminalHandler({ homeDir: home, force: true, env: {} }).files.map((f) => f.state),
    ["written", "written", "written"],
  )

  // The plugin's regex is triple-quoted: the pattern contains a double quote,
  // and r"..." closed the string early — a SyntaxError that stopped Terminator
  // from loading it at all.
  const plugin = await readFile(first.files[0].path, "utf8")
  assert.ok(plugin.includes("match = r'''"))
  assert.ok(plugin.includes(`class ${PLUGIN_CLASS}(plugin.URLHandler)`))

  // A GUI process inherits no environment, so the wrapper carries its own.
  const wrapper = await readFile(first.files[2].path, "utf8")
  for (const name of [
    "MIADI_CHRONICLE_ROOT",
    "MIADI_URL_BASE",
    "MIADI_URL_BASE_INTERNAL",
    "MW_API_URL",
  ]) {
    assert.ok(wrapper.includes(`export ${name}=`), `${name} must be baked in`)
  }

  // enabled_plugins is only touched on request, and always with a backup.
  const configPath = join(home, ".config", "terminator", "config")
  await mkdir(dirname(configPath), { recursive: true })
  await writeFile(configPath, "[global_config]\n  enabled_plugins = APTURLHandler\n")
  const enabled = installTerminalHandler({ homeDir: home, force: true, enable: true, env: {} })
  assert.equal(enabled.configState, "enabled")
  assert.ok(enabled.backupPath)
  assert.ok((await readFile(configPath, "utf8")).includes(PLUGIN_CLASS))
  assert.equal(
    installTerminalHandler({ homeDir: home, force: true, enable: true, env: {} }).configState,
    "already-enabled",
  )

  const removed = uninstallTerminalHandler({ homeDir: home })
  assert.equal(removed.removed.length, 3)
  assert.equal(removed.configState, "disabled")
  assert.ok(!(await readFile(configPath, "utf8")).includes(PLUGIN_CLASS))
})

test("--dry-run writes nothing", async () => {
  const { installTerminalHandler } = await import("../dist/terminal-install.js")
  const { mkdtemp, access } = await import("node:fs/promises")
  const { tmpdir } = await import("node:os")
  const home = await mkdtemp(join(tmpdir(), "iw-terminal-dry-"))
  const result = installTerminalHandler({ homeDir: home, dryRun: true, env: {} })
  assert.deepEqual(result.files.map((f) => f.state), ["would-write", "would-write", "would-write"])
  await assert.rejects(() => access(result.files[0].path))
})
