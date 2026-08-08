/**
 * The renders Miadi does NOT carry in-process.
 *
 * ABC→MIDI and ABC→score are deliberately absent from `AudioCapability`:
 * `@miadi/ava8-abcjs@0.3.1` publishes both, headless in bare node, with no
 * external binary — see `IN_PROCESS` below. Naming them as "capabilities a host
 * may lack" would tell the next reader that Miadi has no ABC→MIDI, which is false.
 *
 * What is left is the two steps no published Miadi package performs: turning a
 * MIDI file into sound, and encoding that sound. Those still cross a process
 * boundary, and that boundary is what this module names.
 *
 * PARITY IS NOT PROVEN, AND THAT MATTERS HERE. `abcToMidiBytes` reaches
 * `abcjs.synth.getMidiFile` — a player's MIDI emitter. `abc2midi` implements
 * more of ABC 2.1 (`%%MIDI` directives, gchord accompaniment, per-voice program
 * changes, grace-note timing), and `abcm2ps` is engraver-grade page layout.
 * `IN_PROCESS` therefore records that Miadi HAS an implementation, never that it
 * has the better one. If a diff against the transition form shows abcjs dropping
 * directives, ABC→MIDI returns as an alternative implementation — an edge with a
 * second provider — and never as an absence.
 */

/** Forms a melody can take on disk. `.abc` itself is not a rendition — it is the source. */
export type RenditionFormat = "midi" | "score" | "audio-pcm" | "audio-compressed";

/** The two steps that still need a binary. */
export type AudioCapability = "midi-to-audio" | "audio-encode";

/** A capability is an EDGE, not a product: it consumes one form and emits another. */
export interface CapabilityEdge {
  readonly from: RenditionFormat;
  readonly to: RenditionFormat;
}

/**
 * The chain, expressible because each capability names both ends:
 *   abc --(ava8)--> midi --(midi-to-audio)--> audio-pcm --(audio-encode)--> audio-compressed
 */
export const CAPABILITY_EDGES: Readonly<Record<AudioCapability, CapabilityEdge>> =
  Object.freeze({
    "midi-to-audio": { from: "midi", to: "audio-pcm" },
    "audio-encode": { from: "audio-pcm", to: "audio-compressed" },
  });

/**
 * Where Miadi already renders, so no future agent re-seams it.
 * Verified against `@miadi/ava8-abcjs@0.3.1` on 2026-08-08.
 */
export const IN_PROCESS = Object.freeze({
  "abc-to-midi": "@miadi/ava8-abcjs#abcToMidiBytes",
  "abc-to-score": "@miadi/ava8-abcjs#renderScoreToSvgString",
} as const);

/** The environment seam, mirroring `MIADI_PLAN_INSIGHT_BIN`. */
export const ENV_RENDER_BIN = "MIADI_JEREMYAI_RENDER_BIN" as const;
export const ENV_SOUNDFONT = "MIADI_SOUNDFONT" as const;
/** Read for compatibility with the transition form. Never written. */
export const ENV_SOUNDFONT_LEGACY = "JAMAI_SOUNDFONT" as const;

/** One rendered output. Bytes, not a path — the renderer writes nothing. */
export interface Rendition {
  readonly format: RenditionFormat;
  /** The rendered bytes. `Uint8Array` matches `abcToMidiBytes`'s return type exactly. */
  readonly bytes: Uint8Array;
  /** sha256 of `bytes`, when the renderer computed one. */
  readonly digest?: string;
}

export interface AudioRenderRequest {
  /** A Standard MIDI File, as `@miadi/ava8-abcjs`'s `abcToMidiBytes` returns it. */
  readonly midi: Uint8Array;
  /**
   * Absolute path to a local `.sf2`. NOT a URL — `@miadi/ava8-abcjs`'s
   * `defaultSoundFontUrl` is a URL for the browser player, and fluidsynth needs
   * a path. Two published meanings for one word; this field is the path one.
   */
  readonly soundfontPath?: string;
  readonly want: readonly AudioCapability[];
}

export interface AudioRenderResult {
  readonly renditions: readonly Rendition[];
  /** Steps the host could not satisfy. An honest partial is not a failure. */
  readonly unmet: readonly AudioCapability[];
}

/** The seam. One adapter over the transition form, a later one over anything else. */
export interface AudioRenderer {
  readonly id: string;
  /** Meant to probe the host. No probe is written yet. */
  capabilities(): Promise<readonly AudioCapability[]>;
  render(request: AudioRenderRequest): Promise<AudioRenderResult>;
}
