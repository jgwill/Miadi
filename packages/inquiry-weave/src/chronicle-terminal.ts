/**
 * The terminal surface for miadi-chronicle references.
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC-TERMINAL.md (v1.2).
 * Grounded in foundations/resource-addressing-and-terminal-hypermedia/.
 *
 * Two jobs the pure module cannot do, because both touch the world:
 *
 *  - the OPEN LADDER: turn a resolution into one thing a window manager can
 *    act on, preferring what is on this disk over what is on a network.
 *  - OSC 8 EMISSION: hand a terminal a link whose label is not its target.
 *
 * Why OSC 8 rather than letting the terminal find URLs in the text: regex
 * linkification is an UNMARKED-ANCHOR mechanism (Grønbæk & Trigg, CACM 37(2),
 * 1994) — the anchor carries no marker, its location must be computed by
 * scanning, and its VALUE IS THE MATCHED TEXT. So under linkification the
 * displayed label and the target are necessarily the same string, and
 * `{{ … | label="Mila gathering" }}` cannot be expressed at all. OSC 8 is a
 * marked anchor: declared, retrievable from the selection, carrying a value
 * independent of what is shown. That is a property of the two anchoring
 * models, not of any terminal's version number.
 */

import { hostname } from "node:os"
import { readdir, stat, readFile } from "node:fs/promises"
import { join } from "node:path"
import { parse as parseYaml } from "yaml"
import { resolveMwUrl } from "./env.js"
import {
  parseMiadiChronicleUri,
  parseWheelRefUri,
  wheelNodeId,
  WHEEL_ARTIFACT_KINDS,
  resolveChronicleRef,
  judgeFragment,
  type ArtifactKind,
  type ChronicleResolution,
  type FragmentVerdict,
  type ParsedChronicleUri,
  type ResolvableEpisode,
  type WheelRefKind,
  EPISODE_FOUNDATION_SEGMENT,
} from "./chronicle-dsl.js"
import { observeEpisodeSegments, segmentsNamed } from "@miadi/episodic-memory-schema"
import { foundationRoute, parseFoundationUri } from "./foundation-dsl.js"
import { capabilityCitation, capabilityPageRoute, parseCapabilityUri } from "./capability-dsl.js"
import { featureCitation, featurePageRoute, parseFeatureUri } from "./feature-dsl.js"
import { parseTmuxUri, tmuxCitation, tmuxOpenRoute } from "./tmux-dsl.js"
import { parsePersonUri, personCitation, personRecordRoute } from "./person-dsl.js"

// ---------------------------------------------------------------------------
// OSC 8
// ---------------------------------------------------------------------------

/** Written as an escape sequence, never as a literal byte — a raw 0x1B in
 *  source is invisible to review and one careless editor save from being
 *  eaten. */
const ESC = "\u001b"
/** OSC — ECMA-48 §8.3.89. `ESC ]`, the 7-bit representation. */
const OSC = `${ESC}]`
/**
 * ST — ECMA-48 §8.3.143. `ESC \`, NOT BEL.
 *
 * BEL as an OSC terminator is xterm legacy from X11R4 (December 1989); xterm
 * itself has accepted and preferred ST — "the documented string terminator in
 * ECMA-48" — since XFree86-3.1.2Ee (August 1996).
 *
 * (The canonical OSC 8 gist misattributes ST to ECMA-48 §8.3.89. That section
 * is OSC. ST is §8.3.143.)
 */
const ST = `${ESC}\\`

/** VTE and iTerm2 both refuse URIs beyond this. */
export const MAX_OSC8_URI_BYTES = 2083

/**
 * Percent-encode anything outside the OSC command-string repertoire.
 *
 * ECMA-48 §5.6 constrains a command string to bit combinations 00/08–00/13 and
 * 02/00–07/14. In practice for a URI that means bytes 32–126: anything else is
 * undefined behaviour and must be escaped before it reaches the wire.
 */
export function encodeForOsc8(uri: string): string {
  let out = ""
  for (const char of uri) {
    const code = char.codePointAt(0) ?? 0
    if (code >= 0x20 && code <= 0x7e) {
      out += char
      continue
    }
    for (const byte of new TextEncoder().encode(char)) {
      out += `%${byte.toString(16).toUpperCase().padStart(2, "0")}`
    }
  }
  return out
}

export interface Osc8Options {
  /**
   * Hover-grouping hint, NOT a data channel. VTE caps ids near 250 bytes and
   * reserves the right to change that without notice, and the OSC 8 spec
   * instructs multiplexers and pagers to PREFIX incoming ids with a
   * pane-unique string — so anything meaningful packed in here gets truncated
   * and namespaced by layers we do not control.
   *
   * The spec's own rule: simple line-oriented utilities SHOULD NOT assign an
   * id; full-screen applications SHOULD. This defaults to omitting it.
   */
  id?: string
}

/**
 * Wrap a label in an OSC 8 hyperlink.
 *
 * Emitted unconditionally, because there is no alternative. The OSC 8 spec
 * says so in its own words: "Currently there's no way of detecting whether the
 * terminal emulator supports hyperlinks." Any behaviour that branches on
 * support is unimplementable, and backward compatibility is guaranteed one
 * layer down — a terminal that parses OSC per ECMA-48 discards the payload and
 * shows the label.
 *
 * Returns the bare label when the URI exceeds the byte ceiling: a link that
 * would be truncated mid-URI is worse than no link, because it points
 * somewhere real and wrong.
 */
export function osc8(uri: string, label: string, options: Osc8Options = {}): string {
  const encoded = encodeForOsc8(uri)
  if (Buffer.byteLength(encoded, "utf8") > MAX_OSC8_URI_BYTES) return label
  const params = options.id ? `id=${encodeForOsc8(options.id)}` : ""
  return `${OSC}8;${params};${encoded}${ST}${label}${OSC}8;;${ST}`
}

/**
 * A chronicle reference as a terminal writes it: the marked anchor AND the
 * address in plain sight.
 *
 * Not a fallback — two requirements met at once. The OSC 8 spec: hyperlinks
 * "should not be the only means of figuring out the target." Engelbart's open
 * hyperdocument requirement: every address stays "understandable and readable
 * by a user." And the angle brackets are RFC 3986 Appendix C's explicit
 * recommendation for delimiting a URI in running text, which is what makes the
 * line survive `script`, CI capture, a pipe to a file, GNU screen, and xterm —
 * none of which will ever render the escape.
 */
export function terminalRef(
  uri: string,
  label: string,
  target: string,
  options: Osc8Options = {},
): string {
  return `${osc8(target, label, options)} <${uri}>`
}

// ---------------------------------------------------------------------------
// The open ladder
// ---------------------------------------------------------------------------

/**
 * How complete an answer this resolution is.
 *
 * This is a discretised HARVEST report in Fox & Brewer's sense (HotOS-VII,
 * 1999): yield is whether the reference resolved at all, harvest is "the
 * fraction of the data reflected in the response, i.e. the completeness of the
 * answer." `resolved` is the yield; this is the harvest.
 *
 * Its consumer is named, deliberately: `resolveLines()` below prints it on
 * every human-readable run. HTTP shipped exactly this field once — RFC 7234
 * §5.5's `Warning`, including code 112 "Disconnected Operation" — and RFC 9111
 * §8.3 obsoleted it because it "is not widely generated or surfaced to users."
 * A modality nobody renders is dead metadata within two releases.
 */
export type Modality = "relational" | "standalone" | "none"

export interface ArtifactTarget {
  kind: ArtifactKind
  /** Absolute path on this host. */
  path: string
  /** Other candidates the same reference matched — never hidden (SPEC §1). */
  alternates?: string[]
  /** For `prototypes`: what episode.yaml holds, each with its published address.
   *  The editing address lives on the wheel node only, so it is never here. */
  prototypes?: HeldPrototype[]
}

export interface HeldPrototype {
  id: string
  title?: string
  url: string
}

/** The `prototypes:` entries of an episode.yaml, by `id` (or the older `slug`). */
async function heldPrototypes(episodeDir: string): Promise<HeldPrototype[]> {
  try {
    const doc = parseYaml(await readFile(join(episodeDir, "episode.yaml"), "utf8")) as { prototypes?: unknown }
    if (!Array.isArray(doc?.prototypes)) return []
    return doc.prototypes.flatMap((entry) => {
      const p = entry as Record<string, unknown>
      const id = typeof p.id === "string" ? p.id : typeof p.slug === "string" ? p.slug : undefined
      const url = typeof p.url === "string" && /^https?:\/\//.test(p.url) ? p.url : undefined
      if (!id || !url) return []
      return [{ id, url, ...(typeof p.title === "string" ? { title: p.title } : {}) }]
    })
  } catch {
    // no manifest, or not yaml — the episode holds no prototype we can name
    return []
  }
}

/**
 * The default chronicle room. Verified live 2026-08-16: `/chronicle` and
 * `/chronicle/<folder>` both answer 200 on 127.0.0.1:3335, the same server the
 * voice layer already talks to. The 2026-08-07 draft assumed the surface was
 * down because it probed :3000 — the wrong port — and built a ladder around an
 * outage that was not happening.
 */
export const DEFAULT_LOCAL_BASE = "http://127.0.0.1:3335"

/**
 * The chronicle room has three addresses and one identity.
 *
 * Measured 2026-08-16: `/chronicle/<folder>` answers 200 on all three —
 * `127.0.0.1:3335`, the tailnet front (`$MIADI_URL_BASE_INTERNAL`), and the
 * ngrok front (`$MIADI_URL_BASE`). Same room, three doors, and which door is
 * reachable depends entirely on where the reader is standing.
 *
 * This is ARK's Name Mapping Authority rule arriving as a real requirement:
 * the resolver's hostport is **identity-inert** — "ARKs that differ only in
 * the optional NMA part identify the same object", and the host is
 * "temporary, disposable, and replaceable". So the base never enters
 * `canonical`. `miadi-chronicle:311` is the name; a base is chosen at render
 * time, by audience.
 *
 * Which is also why the earlier draft's single `open` was wrong twice over —
 * it picked a file when it should have picked a room, and it would have
 * picked one room when there are three and the right one depends on who is
 * reading.
 */
export interface WebBases {
  /** This host only. Fastest, and useless to anyone else. */
  local?: string
  /** Tailnet — private, reaches other machines on the tailscale network. */
  internal?: string
  /** Public front. The only one that survives being pasted somewhere. */
  public?: string
}

export type BaseKind = "local" | "internal" | "public"

/**
 * Read the bases from the environment. Nothing is probed — reachability is a
 * claim about the reader's network, not about this process, and a resolver
 * that silently dropped an unreachable base would hide exactly the fact a
 * reader elsewhere needs.
 */
export function readWebBases(env: NodeJS.ProcessEnv = process.env): WebBases {
  return {
    local: env.MIADI_WEB_URL || DEFAULT_LOCAL_BASE,
    internal: env.MIADI_URL_BASE_INTERNAL || undefined,
    public: env.MIADI_URL_BASE || undefined,
  }
}

function pickBase(bases: WebBases, order: BaseKind[]): { url: string; kind: BaseKind } | null {
  for (const kind of order) {
    const url = bases[kind]
    if (url) return { url: url.replace(/\/$/, ""), kind }
  }
  return null
}

/** One door. A reference has several; which one is right depends on the reader. */
export interface Destination {
  kind: "room" | "prototype" | "wheel-api" | "wheel-page" | "artifact-file" | "readme" | "vessel"
  /** Where the base came from, for the room kinds. */
  base?: BaseKind
  /** Short human label — what a terminal prints inside the anchor. */
  label: string
  url: string
}

export interface Destinations {
  /**
   * Every door, in offer order. A chronicle reference is not one place: the
   * same episode is a room on three fronts and a file on this disk, and which
   * is useful depends on where the reader is standing and what they came for.
   *
   * William's doors principle, in the resolver: *"Depending on the Door you
   * enter Guillaume's world, you don't get the content presented the same
   * way."*
   */
  all: Destination[]
  /** The default pick — `all[0]`, or null when nothing resolved. */
  open: string | null
  openKind: Destination["kind"] | "none"
  /**
   * The door that survives being pasted somewhere else. A localhost URL in a
   * chronicle, an issue or a voice record is a link that works for exactly one
   * reader on exactly one machine.
   */
  shareable: string | null
  /**
   * Bytes on this host, for whatever consumes bytes — a script, an agent, an
   * editor, a diff. Always present when the episode resolved, independent of
   * any web surface. This is the local-first guarantee kept where it belongs:
   * local-first is about data ownership and availability, never about
   * presentation.
   */
  path: string | null
  modality: Modality
}

/**
 * `file://` URLs carry this host's name, always.
 *
 * Browsers ignore the authority in a file URL. OSC 8 explicitly forbids that
 * laxity BECAUSE IT BREAKS UNDER SSH: a terminal is required to refuse opening
 * a local file when the hostname does not match, and to treat empty or
 * "localhost" as local. RFC 8089 formalises `file-auth = "localhost" / host`,
 * so that "a client on another system [can] know that it cannot access the
 * file system."
 *
 * On this stack ssh is the normal case — the chronicle wheel is reached
 * through a tunnel — so `file:///srv/miadi/...` would be a link that opens
 * confidently, on the wrong machine's disk.
 */
export function fileUrl(absolutePath: string, host: string = hostname()): string {
  const encoded = absolutePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/")
  return `file://${encodeURIComponent(host)}${encoded}`
}

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

/**
 * Locate a `state-machine` artifact inside an episode.
 *
 * Primary: the `<episode>/diagrams/<name>.smdf.json` convention, which
 * jgwill/smcraft's own rispecs/78-forgewright-episode-rendering.plan.md calls
 * proven. Several matches list as alternates, per SPEC §1's ambiguity rule —
 * ambiguity is data, never an error.
 *
 * Fallback: `services-inventory.json` entries carry `smdf_files`, so the
 * census already walks service → SMDF document → episode. When the convention
 * is empty, the census answers. The chronicle owns episode identity; smcraft
 * owns document identity (a normalized absolute path), and it can already read
 * an episode OUT of a path (`episodeOf`) but has no way back. This is that
 * inverse, and it belongs on this side.
 */
async function findStateMachine(episodeDir: string): Promise<ArtifactTarget | null> {
  const diagrams = join(episodeDir, "diagrams")
  try {
    const found = (await readdir(diagrams))
      .filter((name) => name.endsWith(".smdf.json"))
      .sort()
      .map((name) => join(diagrams, name))
    if (found.length > 0) {
      return {
        kind: "state-machine",
        path: found[0],
        alternates: found.length > 1 ? found.slice(1) : undefined,
      }
    }
  } catch {
    // no diagrams/ directory — fall through to the census
  }

  try {
    const raw = await readFile(join(episodeDir, "services-inventory.json"), "utf8")
    const entries = JSON.parse(raw) as Array<{ smdf_files?: string[] }>
    const files = [
      ...new Set(entries.flatMap((entry) => entry.smdf_files ?? [])),
    ].sort()
    if (files.length > 0) {
      return {
        kind: "state-machine",
        path: files[0],
        alternates: files.length > 1 ? files.slice(1) : undefined,
      }
    }
  } catch {
    // no census, or it is not the shape we expect — data, not an error
  }
  return null
}

export async function resolveArtifactTarget(
  kind: ArtifactKind,
  episodeDir: string,
  name?: string,
): Promise<ArtifactTarget | null> {
  // Wheel-backed kinds have no file in the vessel; they are answered by the
  // relational layer and are attached as doors instead.
  if ((WHEEL_ARTIFACT_KINDS as readonly string[]).includes(kind)) return null
  if (kind === "foundations") {
    // `550/foundations` is the directory; `550/foundations/<topic>` the packet,
    // read from its README when it has one (SPEC §10).
    const dir = name ? join(episodeDir, EPISODE_FOUNDATION_SEGMENT, name) : join(episodeDir, EPISODE_FOUNDATION_SEGMENT)
    if (name && (await exists(join(dir, "README.md")))) return { kind, path: join(dir, "README.md") }
    return (await exists(dir)) ? { kind, path: dir } : null
  }
  if (kind === "prototypes") {
    // `120/prototypes` lists what episode.yaml holds; `120/prototypes/<id>` one of them (SPEC §11).
    const held = (await heldPrototypes(episodeDir)).filter((p) => !name || p.id === name)
    return held.length > 0 ? { kind, path: join(episodeDir, "episode.yaml"), prototypes: held } : null
  }
  if (kind === "capabilities") {
    // `568/capabilities` is what episode.yaml holds of what repositories provide (SPEC §13).
    const path = join(episodeDir, "episode.yaml")
    try {
      const doc = parseYaml(await readFile(path, "utf8")) as { capabilities?: unknown }
      return Array.isArray(doc?.capabilities) && doc.capabilities.length > 0 ? { kind, path } : null
    } catch {
      return null
    }
  }
  if (kind === "compaction") {
    // `557/compaction`, `557/compaction/<checkpoint>` or one layer file in it (SPEC §12).
    const path = join(episodeDir, "compaction", ...(name ? name.split("/") : []))
    return (await exists(path)) ? { kind, path } : null
  }
  if (kind === "inventory") {
    const path = join(episodeDir, "services-inventory.json")
    return (await exists(path)) ? { kind, path } : null
  }
  return findStateMachine(episodeDir)
}

/**
 * The wheel's own doors, and the one endpoint that can be believed.
 *
 * Measured 2026-08-16: `/graph`, `/nodes` and `/relations` all begin
 * `"use client"`. Fetching `/nodes?node=<a real episode id>` and grepping the
 * HTML for the episode name returns **zero hits** — the shell is byte-identical
 * for any parameter, and focus happens in the browser after it fetches
 * `/api/nodes`. `/graph?direction=nowhere` is a 200 too.
 *
 * Forgewright behaves the same way: `?episode=9999-99-99-episode-000-nope`
 * → 200. Two services, two codebases, one trap.
 *
 * **So an HTTP 200 from any of these pages is not evidence the episode
 * exists.** `GET /api/nodes/<id>` is — it returns the node or a real 404
 * (`{"error":"Node not found: chronicle:nope"}`). A resolver that hands a human
 * a page URL without checking it first is handing them a silently empty wheel.
 */
export const WHEEL_PAGE_DOORS = [
  { path: "/graph", label: "wheel·graph" },
  { path: "/nodes", label: "wheel·node" },
  { path: "/relations", label: "wheel·relations" },
] as const

export function wheelUrl(env: NodeJS.ProcessEnv = process.env): string {
  return resolveMwUrl(env)
}

/**
 * Where a wheel-backed artifact actually lives.
 *
 * Every one is keyed by `episode_path` — the full folder name. The number is
 * not a key: `?episode_number=320` returns 0 records for an episode whose
 * `?episode_path=<folder>` returns 1, because the records carry no
 * `episode_number` field and the filter compares strictly.
 */
export function wheelArtifactUrl(
  kind: ArtifactKind,
  episodeFolder: string,
  base: string,
): string | null {
  const key = `episode_path=${encodeURIComponent(episodeFolder)}`
  switch (kind) {
    case "captures":
      return `${base}/api/captures?${key}`
    case "inquiry":
      return `${base}/api/inquiry-weaves?${key}`
    case "plans":
      return `${base}/api/plan-perspectives?${key}`
    case "ceremonies":
      return `${base}/api/ceremonies?${key}`
    case "circles":
      // Circles are nodes; the episode each was opened for is on its
      // metadata.episode_path, and the nodes door has no filter for it.
      return `${base}/api/nodes?type=circle`
    default:
      return null
  }
}

export interface WheelVerdict {
  checked: boolean
  exists: boolean
  nodeId: string
  status?: number
  error?: string
}

/**
 * Ask the wheel whether this episode is actually on it.
 *
 * Opt-in (`--verify`) because it is a network call, and because a resolution
 * that answers from the catalog on disk is already true about the disk. What
 * this adds is the other half: whether the relational layer knows the episode
 * too. Both answers are real, and they can disagree — forgewright's UI sees a
 * 28-episode registry while its own disk routes resolve episodes the registry
 * has never heard of.
 */
export async function verifyOnWheel(
  episodeFolder: string,
  base: string,
  timeoutMs = 8000,
): Promise<WheelVerdict> {
  const nodeId = wheelNodeId(episodeFolder)
  const url = `${base}/api/nodes/${encodeURIComponent(nodeId)}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { signal: controller.signal })
    return { checked: true, exists: response.ok, nodeId, status: response.status }
  } catch (error) {
    // Unreachable is not absent. A wheel that cannot be asked has not said no.
    return { checked: true, exists: false, nodeId, error: (error as Error).message }
  } finally {
    clearTimeout(timer)
  }
}

/** The text of the chapter, interlude or part an address names, or null when the episode has none by that name. */
async function episodeSegmentFile(episodeDir: string, reference: string): Promise<string | null> {
  try {
    const { segments } = observeEpisodeSegments(
      (await readdir(episodeDir, { withFileTypes: true })).map((entry) => ({ relativePath: entry.name, directory: entry.isDirectory() })),
    )
    const [id] = segmentsNamed(reference, segments.map((segment) => segment.id))
    const roles = segments.find((segment) => segment.id === id)?.roles
    const file = roles?.script ?? roles?.narration
    return file ? join(episodeDir, file) : null
  } catch {
    return null
  }
}

/**
 * Enumerate every door this reference opens.
 *
 * Two questions, never collapsed: *"where do I go to read this?"* is a room,
 * *"where does this live?"* is the vessel. The 2026-08-07 draft answered only
 * the second and called it `open`, which is how a chronicle link came to open
 * emacs on raw JSON.
 */
export async function buildDestinations(
  resolution: ChronicleResolution,
  parsed: ParsedChronicleUri,
  chronicleRoot: string,
  options: { bases?: WebBases; prefer?: BaseKind | "local-file"; wheelUrl?: string } = {},
): Promise<{ destinations: Destinations; artifact: ArtifactTarget | null }> {
  const empty: Destinations = {
    all: [],
    open: null,
    openKind: "none",
    shareable: null,
    path: null,
    modality: "none",
  }
  const name = resolution.target.name
  if (!resolution.resolved || !name) return { destinations: empty, artifact: null }

  const episodeDir = join(chronicleRoot, name)
  const artifact = parsed.artifact
    ? await resolveArtifactTarget(parsed.artifact, episodeDir, parsed.artifactName)
    : null

  // The local answer — always, whatever any web surface is doing.
  let path: string | null = null
  let fileKind: Destination["kind"] = "vessel"
  const segmentFile = parsed.episodeSegment ? await episodeSegmentFile(episodeDir, parsed.episodeSegment) : null
  if (artifact) {
    path = artifact.path
    fileKind = "artifact-file"
  } else if (segmentFile) {
    path = segmentFile
    fileKind = "artifact-file"
  } else if (await exists(join(episodeDir, "README.md"))) {
    path = join(episodeDir, "README.md")
    fileKind = "readme"
  } else if (await exists(episodeDir)) {
    path = episodeDir
  }

  // Harvest: an artifact ASKED FOR and not found is a partial answer even
  // though the episode resolved. Reported, never inferred away.
  const wheelBacked =
    parsed.artifact !== null &&
    (WHEEL_ARTIFACT_KINDS as readonly string[]).includes(parsed.artifact)
  const modality: Modality =
    parsed.artifact && !artifact && !wheelBacked ? "standalone" : "relational"

  const bases = options.bases ?? readWebBases()
  // An episode's own packet opens in the room on its README, the same `?file=`
  // door the room gives any vessel file.
  // A compaction layer opens the same way, on its own file.
  const route =
    parsed.artifact === "foundations" && parsed.artifactName && resolution.target.route && artifact?.path.endsWith("README.md")
      ? withQuery(resolution.target.route, `file=${encodeURIComponent(`${EPISODE_FOUNDATION_SEGMENT}/${parsed.artifactName}/README.md`)}`)
      : parsed.artifact === "compaction" && parsed.artifactName?.includes("/") && resolution.target.route && artifact
        ? withQuery(resolution.target.route, `file=${encodeURIComponent(`compaction/${parsed.artifactName}`)}`)
        : resolution.target.route
  const ROOM_LABEL: Record<BaseKind, string> = {
    local: "room·local",
    internal: "room·tailnet",
    public: "room·public",
  }

  const doors: Destination[] = []
  if (route) {
    for (const kind of ["local", "internal", "public"] as BaseKind[]) {
      const base = bases[kind]
      if (base) {
        doors.push({
          kind: "room",
          base: kind,
          label: ROOM_LABEL[kind],
          url: `${base.replace(/\/$/, "")}${route}`,
        })
      }
    }
  }
  // A prototype opens at its published address. One named prototype leads;
  // the list follows the room, which shows the episode that holds them.
  const prototypeDoors: Destination[] = (artifact?.prototypes ?? []).map((p) => ({
    kind: "prototype",
    label: `prototype·${p.id}`,
    url: p.url,
  }))
  if (parsed.artifact === "prototypes" && parsed.artifactName) doors.unshift(...prototypeDoors)
  else doors.push(...prototypeDoors)
  // The wheel: an artifact endpoint when one is asked for, then the three
  // page doors. Page doors are offered AFTER the room because they are
  // client-routed — see WHEEL_PAGE_DOORS: a 200 from them means nothing.
  const wheel = options.wheelUrl ?? wheelUrl()
  if (wheel) {
    const artifactUrl = parsed.artifact
      ? wheelArtifactUrl(parsed.artifact, name, wheel)
      : null
    if (artifactUrl) {
      doors.push({ kind: "wheel-api", label: `wheel·${parsed.artifact}`, url: artifactUrl })
    }
    const nodeId = encodeURIComponent(wheelNodeId(name))
    for (const door of WHEEL_PAGE_DOORS) {
      doors.push({ kind: "wheel-page", label: door.label, url: `${wheel}${door.path}?node=${nodeId}` })
    }
  }

  if (path) {
    doors.push({
      kind: fileKind,
      label: artifact ? `file·${parsed.artifact}` : segmentFile ? "file·chapter" : fileKind === "readme" ? "file·readme" : "file·vessel",
      url: fileUrl(path),
    })
  }

  // The caller may name which door leads. Everything else stays on offer —
  // a preference reorders the list, it never shortens it.
  const prefer = options.prefer
  if (prefer) {
    // `local-file` names the file-backed kinds specifically. "Anything that is
    // not a room" was wrong the moment the wheel's page doors arrived — they
    // are not rooms and not files, and they silently outranked the file.
    const FILE_KINDS: Destination["kind"][] = ["artifact-file", "readme", "vessel"]
    const wanted = (d: Destination) =>
      prefer === "local-file" ? FILE_KINDS.includes(d.kind) : d.base === prefer
    doors.sort((a, b) => Number(wanted(b)) - Number(wanted(a)))
  }

  const shareable = (parsed.artifact === "prototypes" && parsed.artifactName ? prototypeDoors[0]?.url : undefined)
    ?? doors.find((d) => d.base === "public")?.url
    ?? doors.find((d) => d.base === "internal")?.url
    ?? null

  return {
    destinations: {
      all: doors,
      open: doors[0]?.url ?? null,
      openKind: doors[0]?.kind ?? "none",
      shareable,
      path,
      modality,
    },
    artifact,
  }
}

/** Put a query before the fragment of a route. */
function withQuery(route: string, query: string): string {
  const hash = route.indexOf("#")
  const head = hash === -1 ? route : route.slice(0, hash)
  const tail = hash === -1 ? "" : route.slice(hash)
  return `${head}${head.includes("?") ? "&" : "?"}${query}${tail}`
}

// ---------------------------------------------------------------------------
// The whole answer
// ---------------------------------------------------------------------------

export interface ChronicleResolveResult {
  ok: boolean
  uri: string
  /** Canonical rootless form — what a caller should persist or cite, and what
   *  a future registered `x-scheme-handler/miadi-chronicle` app would receive. */
  canonical: string
  parsed: {
    episodePath: string
    segments: string[]
    episodeSegments: string[]
    artifact: ArtifactKind | null
    /** The chapter, interlude or part the address names, when it names one. */
    episodeSegment?: string
    query: Record<string, string>
    options: Record<string, string>
    fragment?: string
  }
  resolution: ChronicleResolution
  artifact: ArtifactTarget | null
  /** Every door, in offer order. */
  destinations: Destination[]
  /** The default pick — `destinations[0]`. */
  open: string | null
  openKind: Destinations["openKind"]
  /** The door that survives being pasted elsewhere. */
  shareable: string | null
  /** Bytes on this host. Independent of `open`. */
  path: string | null
  modality: Modality
  /** Present only when the fragment names something positional. */
  fragmentWarning?: FragmentVerdict
  /** Present only with --verify: what the wheel said about this episode. */
  wheel?: WheelVerdict
}

export async function resolveForTerminal(
  uri: string,
  entries: ResolvableEpisode[],
  chronicleRoot: string,
  options: {
    bases?: WebBases
    prefer?: BaseKind | "local-file"
    wheelUrl?: string
    verify?: boolean
  } = {},
): Promise<ChronicleResolveResult | null> {
  const parsed = parseMiadiChronicleUri(uri)
  if (!parsed) return null
  const resolution = resolveChronicleRef(parsed, entries)
  const { destinations, artifact } = await buildDestinations(
    resolution,
    parsed,
    chronicleRoot,
    options,
  )
  const verdict = judgeFragment(parsed.fragment)
  const wheel =
    options.verify && resolution.target.name
      ? await verifyOnWheel(resolution.target.name, options.wheelUrl ?? wheelUrl())
      : undefined
  return {
    ok: true,
    uri: parsed.uri,
    canonical: parsed.canonical,
    parsed: {
      episodePath: parsed.episodePath,
      segments: parsed.segments,
      episodeSegments: parsed.episodeSegments,
      artifact: parsed.artifact,
      ...(parsed.episodeSegment ? { episodeSegment: parsed.episodeSegment } : {}),
      query: parsed.query,
      options: parsed.options,
      fragment: parsed.fragment,
    },
    resolution,
    artifact,
    destinations: destinations.all,
    open: destinations.open,
    openKind: destinations.openKind,
    shareable: destinations.shareable,
    path: destinations.path,
    modality: destinations.modality,
    fragmentWarning: verdict && !verdict.durable ? verdict : undefined,
    wheel,
  }
}

// ---------------------------------------------------------------------------
// Ceremonies and circles (SPEC §9, jgwill/Miadi#680)
// ---------------------------------------------------------------------------

const HEX_PREFIX_RE = /^[0-9a-f][0-9a-f-]{7,34}$/i

async function getJson(url: string): Promise<{ status: number; body: unknown }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(url, { signal: controller.signal })
    return { status: response.status, body: response.ok ? await response.json() : null }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Does the wheel hold what this reference names? A circle id must name a
 * `circle` node, not any node (a person's id answers 200 on the same door),
 * and a ceremony written by the start of its UUID names the one ceremony that
 * starts with it (jgwill/Miadi#680 review, F9). Unreachable is not absent.
 */
async function verifyWheelRef(
  kind: WheelRefKind,
  id: string,
  recordUrl: string,
  wheel: string,
): Promise<NonNullable<WheelRefResolveResult["wheel"]>> {
  try {
    const record = await getJson(recordUrl)
    if (kind === "circle") {
      const node = record.body as { type?: string; node?: { type?: string } } | null
      const type = node?.node?.type ?? node?.type
      return { checked: true, exists: record.status === 200 && type === "circle", url: recordUrl, status: record.status, ...(record.status === 200 && type !== "circle" ? { error: `not a circle: ${type ?? "unknown"} node` } : {}) }
    }
    if (record.status === 200 || !HEX_PREFIX_RE.test(id)) {
      return { checked: true, exists: record.status === 200, url: recordUrl, status: record.status }
    }
    const listUrl = `${wheel}/api/ceremonies?limit=all`
    const list = await getJson(listUrl)
    const items = ((list.body as { ceremonies?: { id: string }[] } | null)?.ceremonies ?? []).map((c) => c.id)
    const hits = items.filter((c) => c.toLowerCase().startsWith(id.toLowerCase()))
    if (hits.length === 1) return { checked: true, exists: true, url: `${wheel}/api/ceremonies/${encodeURIComponent(hits[0])}`, status: 200, names: hits[0] }
    return { checked: true, exists: false, url: listUrl, status: list.status, ...(hits.length > 1 ? { error: `ambiguous: ${hits.length} ceremonies start with ${id}` } : {}) }
  } catch (error) {
    return { checked: true, exists: false, url: recordUrl, error: (error as Error).message }
  }
}

export interface WheelRefResolveResult {
  ok: boolean
  uri: string
  canonical: string
  kind: WheelRefKind
  id: string
  /** The page on each front, then the wheel's record. */
  destinations: Destination[]
  open: string | null
  shareable: string | null
  /** Present only with --verify: whether the wheel holds this id, and the whole id a prefix names. */
  wheel?: { checked: boolean; exists: boolean; url: string; status?: number; error?: string; names?: string }
}

/**
 * Where a ceremony or circle reference opens. Its page asks the reader to
 * sign in or take their seat, so the doors are URLs only: nothing the record
 * says is read or printed here. `--verify` asks the wheel whether the id
 * exists and reports the status, not the record.
 */
export async function resolveWheelRefForTerminal(
  uri: string,
  options: { bases?: WebBases; prefer?: BaseKind; wheelUrl?: string; verify?: boolean } = {},
): Promise<WheelRefResolveResult | null> {
  const parsed = parseWheelRefUri(uri)
  if (!parsed) return null
  const bases = options.bases ?? readWebBases()
  const route = `${parsed.kind === "ceremony" ? "/ceremony/" : "/circles/"}${encodeURIComponent(parsed.id)}`
  const doors: Destination[] = []
  const LABEL: Record<BaseKind, string> = { local: "local", internal: "tailnet", public: "public" }
  for (const kind of ["local", "internal", "public"] as BaseKind[]) {
    const base = bases[kind]
    if (base) doors.push({ kind: "room", base: kind, label: `${parsed.kind}·${LABEL[kind]}`, url: `${base.replace(/\/$/, "")}${route}` })
  }
  const wheel = options.wheelUrl ?? wheelUrl()
  const recordUrl = wheel
    ? `${wheel.replace(/\/$/, "")}${parsed.kind === "ceremony" ? "/api/ceremonies/" : "/api/nodes/"}${encodeURIComponent(parsed.id)}`
    : null
  if (recordUrl) doors.push({ kind: "wheel-api", label: "wheel·record", url: recordUrl })
  if (options.prefer) {
    const wanted = (d: Destination) => d.base === options.prefer
    doors.sort((a, b) => Number(wanted(b)) - Number(wanted(a)))
  }

  let verdict: WheelRefResolveResult["wheel"]
  if (options.verify && recordUrl && wheel) {
    verdict = await verifyWheelRef(parsed.kind, parsed.id, recordUrl, wheel.replace(/\/$/, ""))
  }

  return {
    ok: true,
    uri: parsed.uri,
    canonical: parsed.canonical,
    kind: parsed.kind,
    id: parsed.id,
    destinations: doors,
    open: doors[0]?.url ?? null,
    shareable: doors.find((d) => d.base === "public")?.url ?? doors.find((d) => d.base === "internal")?.url ?? null,
    ...(verdict ? { wheel: verdict } : {}),
  }
}

// ---------------------------------------------------------------------------
// Foundations (SPEC §10, jgwill/Miadi#713)
// ---------------------------------------------------------------------------

/**
 * Where this host keeps foundation packets as files, when it does: a repo's
 * `foundations/` or an installed `@miadi/foundations/foundations`. Read from
 * the environment, never probed.
 */
export function readFoundationsRoot(env: NodeJS.ProcessEnv = process.env): string | undefined {
  return env.MIADI_FOUNDATIONS_ROOT || undefined
}

export interface FoundationRefResolveResult {
  ok: boolean
  uri: string
  canonical: string
  slug: string
  file?: string
  /** The packet's page on each front, then the file on this host when there is one. */
  destinations: Destination[]
  open: string | null
  shareable: string | null
  /** Bytes on this host, when a foundations root is configured and holds the file. */
  path: string | null
}

/**
 * Where a foundation reference opens. A packet is public grounding, so every
 * front is offered; the file door appears only when this host has the packet
 * on disk. The name never carries a front: the front is the reader's.
 */
export async function resolveFoundationRefForTerminal(
  uri: string,
  options: { bases?: WebBases; prefer?: BaseKind | "local-file"; foundationsRoot?: string } = {},
): Promise<FoundationRefResolveResult | null> {
  const parsed = parseFoundationUri(uri)
  if (!parsed) return null
  const bases = options.bases ?? readWebBases()
  const route = foundationRoute(parsed)
  const LABEL: Record<BaseKind, string> = { local: "local", internal: "tailnet", public: "public" }
  const doors: Destination[] = []
  for (const kind of ["local", "internal", "public"] as BaseKind[]) {
    const base = bases[kind]
    if (base) doors.push({ kind: "room", base: kind, label: `foundation·${LABEL[kind]}`, url: `${base.replace(/\/$/, "")}${route}` })
  }
  let path: string | null = null
  const root = options.foundationsRoot ?? readFoundationsRoot()
  if (root) {
    const candidate = join(/*turbopackIgnore: true*/ root, parsed.slug, ...(parsed.file ? parsed.file.split("/") : ["README.md"]))
    if (await exists(candidate)) {
      path = candidate
      doors.push({ kind: "readme", label: parsed.file ? "file·packet" : "file·readme", url: fileUrl(candidate) })
    }
  }
  const prefer = options.prefer
  if (prefer) {
    const wanted = (d: Destination) => (prefer === "local-file" ? d.kind === "readme" : d.base === prefer)
    doors.sort((a, b) => Number(wanted(b)) - Number(wanted(a)))
  }
  return {
    ok: true,
    uri: parsed.uri,
    canonical: parsed.canonical,
    slug: parsed.slug,
    ...(parsed.file ? { file: parsed.file } : {}),
    destinations: doors,
    open: doors[0]?.url ?? null,
    shareable: doors.find((d) => d.base === "public")?.url ?? doors.find((d) => d.base === "internal")?.url ?? null,
    path,
  }
}

export interface CapabilityRefResolveResult {
  ok: boolean
  uri: string
  canonical: string
  /** The address as a person cites it, with `//`. */
  citation: string
  owner: string
  repo: string
  kind: string
  name: string
  /** The capability's page on each front. */
  destinations: Destination[]
  open: string | null
  shareable: string | null
}

/**
 * Where a capability address opens: its page on each front this host knows.
 * The page asks the registry, as the reader, what the capability is, which
 * file and commit it was read from, and what consumes it. Nothing is fetched
 * here: an address is opened, not proven, by a terminal.
 */
export function resolveCapabilityRefForTerminal(
  uri: string,
  options: { bases?: WebBases; prefer?: BaseKind } = {},
): CapabilityRefResolveResult | null {
  const parsed = parseCapabilityUri(uri)
  if (!parsed) return null
  const bases = options.bases ?? readWebBases()
  const route = capabilityPageRoute(parsed)
  const LABEL: Record<BaseKind, string> = { local: "local", internal: "tailnet", public: "public" }
  const doors: Destination[] = []
  for (const kind of ["local", "internal", "public"] as BaseKind[]) {
    const base = bases[kind]
    if (base) doors.push({ kind: "room", base: kind, label: `capability·${LABEL[kind]}`, url: `${base.replace(/\/$/, "")}${route}` })
  }
  if (options.prefer) {
    const prefer = options.prefer
    doors.sort((a, b) => Number(b.base === prefer) - Number(a.base === prefer))
  }
  return {
    ok: true,
    uri: parsed.uri,
    canonical: parsed.canonical,
    citation: capabilityCitation(parsed),
    owner: parsed.owner,
    repo: parsed.repo,
    kind: parsed.kind,
    name: parsed.name,
    destinations: doors,
    open: doors[0]?.url ?? null,
    shareable: doors.find((d) => d.base === "public")?.url ?? doors.find((d) => d.base === "internal")?.url ?? null,
  }
}

export interface FeatureRefResolveResult {
  ok: boolean
  uri: string
  canonical: string
  /** The address as a person cites it, with `//`. */
  citation: string
  owner: string
  repo: string
  slug: string
  /** The repository mapping's node id, `feature:<owner>/<repo>#<slug>`. */
  nodeId: string
  /** The feature's page on each front. */
  destinations: Destination[]
  open: string | null
  shareable: string | null
}

/**
 * Where a feature address opens: its page on each front this host knows
 * (jgwill/medicine-wheel#195). The page reads the owner hub's feature row: what
 * the feature is, the capability it realizes, the episodes that develop it.
 * Nothing is fetched here: an address is opened, not proven, by a terminal.
 */
export function resolveFeatureRefForTerminal(
  uri: string,
  options: { bases?: WebBases; prefer?: BaseKind } = {},
): FeatureRefResolveResult | null {
  const parsed = parseFeatureUri(uri)
  if (!parsed) return null
  const bases = options.bases ?? readWebBases()
  const route = featurePageRoute(parsed)
  const LABEL: Record<BaseKind, string> = { local: "local", internal: "tailnet", public: "public" }
  const doors: Destination[] = []
  for (const kind of ["local", "internal", "public"] as BaseKind[]) {
    const base = bases[kind]
    if (base) doors.push({ kind: "room", base: kind, label: `feature·${LABEL[kind]}`, url: `${base.replace(/\/$/, "")}${route}` })
  }
  if (options.prefer) {
    const prefer = options.prefer
    doors.sort((a, b) => Number(b.base === prefer) - Number(a.base === prefer))
  }
  return {
    ok: true,
    uri: parsed.uri,
    canonical: parsed.canonical,
    citation: featureCitation(parsed),
    owner: parsed.owner,
    repo: parsed.repo,
    slug: parsed.slug,
    nodeId: parsed.nodeId,
    destinations: doors,
    open: doors[0]?.url ?? null,
    shareable: doors.find((d) => d.base === "public")?.url ?? doors.find((d) => d.base === "internal")?.url ?? null,
  }
}

export interface PersonRefResolveResult {
  ok: boolean
  uri: string
  canonical: string
  /** The address as a person cites it, with `//`. */
  citation: string
  /** The wheel's node id of the person. */
  id: string
  /** `human` or `agent`, as the id spells it. */
  being: string
  /**
   * The identity door's record of the person on each front. No page shows one person to a
   * reader yet: an admin reads this record, and the front's resolve door answers a signed-in
   * reader the name and being (jgwill/Miadi#1058).
   */
  destinations: Destination[]
  open: string | null
  shareable: string | null
}

/** Where a person address is read: the identity record on each front this host knows. Nothing is fetched here. */
export function resolvePersonRefForTerminal(
  uri: string,
  options: { bases?: WebBases; prefer?: BaseKind } = {},
): PersonRefResolveResult | null {
  const parsed = parsePersonUri(uri)
  if (!parsed) return null
  const bases = options.bases ?? readWebBases()
  const route = personRecordRoute(parsed.id)
  const LABEL: Record<BaseKind, string> = { local: "local", internal: "tailnet", public: "public" }
  const doors: Destination[] = []
  for (const kind of ["local", "internal", "public"] as BaseKind[]) {
    const base = bases[kind]
    if (base) doors.push({ kind: "room", base: kind, label: `person·${LABEL[kind]}`, url: `${base.replace(/\/$/, "")}${route}` })
  }
  if (options.prefer) {
    const prefer = options.prefer
    doors.sort((a, b) => Number(b.base === prefer) - Number(a.base === prefer))
  }
  return {
    ok: true,
    uri: parsed.uri,
    canonical: parsed.canonical,
    citation: personCitation(parsed.id),
    id: parsed.id,
    being: parsed.being,
    destinations: doors,
    open: doors[0]?.url ?? null,
    shareable: doors.find((d) => d.base === "public")?.url ?? doors.find((d) => d.base === "internal")?.url ?? null,
  }
}

export interface TmuxRefResolveResult {
  ok: boolean
  uri: string
  canonical: string
  /** The address as a person cites it, with `//`. */
  citation: string
  account: string
  host: string
  session: string
  /** The open door on each front; the door decides who reaches the cockpit. */
  destinations: Destination[]
  open: string | null
  shareable: string | null
}

/**
 * Where a tmux address opens: the open door on each front this host knows.
 * Nothing is run or fetched here: whether the session is alive is the cockpit's
 * answer, not an address's.
 */
export function resolveTmuxRefForTerminal(
  uri: string,
  options: { bases?: WebBases; prefer?: BaseKind } = {},
): TmuxRefResolveResult | null {
  const parsed = parseTmuxUri(uri)
  if (!parsed) return null
  const bases = options.bases ?? readWebBases()
  const route = tmuxOpenRoute(parsed)
  const LABEL: Record<BaseKind, string> = { local: "local", internal: "tailnet", public: "public" }
  const doors: Destination[] = []
  for (const kind of ["local", "internal", "public"] as BaseKind[]) {
    const base = bases[kind]
    if (base) doors.push({ kind: "room", base: kind, label: `tmux·${LABEL[kind]}`, url: `${base.replace(/\/$/, "")}${route}` })
  }
  if (options.prefer) {
    const prefer = options.prefer
    doors.sort((a, b) => Number(b.base === prefer) - Number(a.base === prefer))
  }
  return {
    ok: true,
    uri: parsed.uri,
    canonical: parsed.canonical,
    citation: tmuxCitation(parsed),
    account: parsed.account,
    host: parsed.host,
    session: parsed.session,
    destinations: doors,
    open: doors[0]?.url ?? null,
    shareable: doors.find((d) => d.base === "public")?.url ?? doors.find((d) => d.base === "internal")?.url ?? null,
  }
}
