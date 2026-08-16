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
import {
  parseMiadiChronicleUri,
  resolveChronicleRef,
  judgeFragment,
  type ArtifactKind,
  type ChronicleResolution,
  type FragmentVerdict,
  type ParsedChronicleUri,
  type ResolvableEpisode,
} from "./chronicle-dsl.js"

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
}

export interface OpenLadder {
  /** What a window manager should be handed, or null when nothing resolved. */
  url: string | null
  /** Which rung answered. */
  rung: "artifact" | "readme" | "vessel" | "web" | "none"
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
 * On this stack SSH is the normal case — the chronicle wheel is reached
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
): Promise<ArtifactTarget | null> {
  if (kind === "inventory") {
    const path = join(episodeDir, "services-inventory.json")
    return (await exists(path)) ? { kind, path } : null
  }
  return findStateMachine(episodeDir)
}

/**
 * Choose what to open — the local vessel before anything on a network.
 *
 * This is local-first ideal #3, "The network is optional" (Kleppmann et al.,
 * Onward! 2019, doi:10.1145/3359591.3359737), stated in resolution terms.
 * Rung 3 is why it works with the web surface down: the episode folder always
 * exists once the episode resolved.
 *
 * The frame is PROGRESSIVE ENHANCEMENT, not graceful degradation. The baseline
 * — a delimited URI and a local path — is guaranteed to everyone; clickability
 * and the web route are enhancement layers. That is the honest frame precisely
 * because terminal capability cannot be detected: you cannot degrade from a
 * state you are unable to observe.
 */
export async function buildOpenLadder(
  resolution: ChronicleResolution,
  parsed: ParsedChronicleUri,
  chronicleRoot: string,
  webUrl?: string,
): Promise<{ ladder: OpenLadder; artifact: ArtifactTarget | null }> {
  const name = resolution.target.name
  if (!resolution.resolved || !name) {
    return { ladder: { url: null, rung: "none", modality: "none" }, artifact: null }
  }

  const episodeDir = join(chronicleRoot, name)

  if (parsed.artifact) {
    const artifact = await resolveArtifactTarget(parsed.artifact, episodeDir)
    if (artifact) {
      return {
        ladder: { url: fileUrl(artifact.path), rung: "artifact", modality: "relational" },
        artifact,
      }
    }
    // The episode resolved and the artifact did not. Standalone: the vessel
    // answered, the artifact layer did not. Reported, never inferred away.
    const readme = join(episodeDir, "README.md")
    return {
      ladder: {
        url: (await exists(readme)) ? fileUrl(readme) : fileUrl(episodeDir),
        rung: (await exists(readme)) ? "readme" : "vessel",
        modality: "standalone",
      },
      artifact: null,
    }
  }

  const readme = join(episodeDir, "README.md")
  if (await exists(readme)) {
    return {
      ladder: { url: fileUrl(readme), rung: "readme", modality: "relational" },
      artifact: null,
    }
  }
  if (await exists(episodeDir)) {
    return {
      ladder: { url: fileUrl(episodeDir), rung: "vessel", modality: "relational" },
      artifact: null,
    }
  }
  if (webUrl && resolution.target.route) {
    return {
      ladder: {
        url: `${webUrl.replace(/\/$/, "")}${resolution.target.route}`,
        rung: "web",
        modality: "standalone",
      },
      artifact: null,
    }
  }
  return { ladder: { url: null, rung: "none", modality: "none" }, artifact: null }
}

// ---------------------------------------------------------------------------
// The whole answer
// ---------------------------------------------------------------------------

export interface ChronicleResolveResult {
  ok: boolean
  uri: string
  /** Canonical rootless form — what a caller should persist or cite. */
  canonical: string
  parsed: {
    episodePath: string
    segments: string[]
    episodeSegments: string[]
    artifact: ArtifactKind | null
    query: Record<string, string>
    options: Record<string, string>
    fragment?: string
  }
  resolution: ChronicleResolution
  artifact: ArtifactTarget | null
  open: string | null
  rung: OpenLadder["rung"]
  modality: Modality
  /** Present only when the fragment names something positional. */
  fragmentWarning?: FragmentVerdict
}

export async function resolveForTerminal(
  uri: string,
  entries: ResolvableEpisode[],
  chronicleRoot: string,
  webUrl?: string,
): Promise<ChronicleResolveResult | null> {
  const parsed = parseMiadiChronicleUri(uri)
  if (!parsed) return null
  const resolution = resolveChronicleRef(parsed, entries)
  const { ladder, artifact } = await buildOpenLadder(
    resolution,
    parsed,
    chronicleRoot,
    webUrl,
  )
  const verdict = judgeFragment(parsed.fragment)
  return {
    ok: true,
    uri: parsed.uri,
    canonical: parsed.canonical,
    parsed: {
      episodePath: parsed.episodePath,
      segments: parsed.segments,
      episodeSegments: parsed.episodeSegments,
      artifact: parsed.artifact,
      query: parsed.query,
      options: parsed.options,
      fragment: parsed.fragment,
    },
    resolution,
    artifact,
    open: ladder.url,
    rung: ladder.rung,
    modality: ladder.modality,
    fragmentWarning: verdict && !verdict.durable ? verdict : undefined,
  }
}
