/**
 * @miadi/abc-render — the render seam for ABC notation.
 *
 * This package owns ONE boundary: the contract between Miadi and the external
 * toolchain that turns ABC source into a score, a MIDI file and audio.
 *
 * It deliberately renders nothing. The generator of record during the
 * transition remains `Gerico1007/jamai-melody`'s `bin/jamai-publish-melody`
 * (see PROVENANCE.md). This package names the seam so both sides can be held
 * to the same shape while parity is proven — the `@miadi/plan-insight`
 * convergence style, where nothing gets deleted before parity is proven.
 *
 * It says nothing about what an artefact IS. `Melody` as an artefact type is an
 * open decision on miadisabelle/gmtermux#46 and this package does not vote.
 */

/** The four rendered forms a single ABC source can yield. */
export type RenditionFormat = "midi" | "audio" | "score" | "source";

/**
 * The external programs the seam shells out to, named rather than assumed.
 * Each is a *capability*, not a hardcoded binary: a host may satisfy `audio`
 * with fluidsynth+lame or with ffmpeg alone.
 */
export type RenderCapability =
  | "abc-to-midi"
  | "midi-to-audio"
  | "audio-encode"
  | "abc-to-score";

/** Which capability produces which form. Stated so a host can be probed. */
export const CAPABILITY_PRODUCES: Readonly<Record<RenderCapability, RenditionFormat>> =
  Object.freeze({
    "abc-to-midi": "midi",
    "midi-to-audio": "audio",
    "audio-encode": "audio",
    "abc-to-score": "score",
  });

/**
 * The environment seam, mirroring `MIADI_PLAN_INSIGHT_BIN`.
 *
 * `MIADI_ABC_RENDER_BIN` names the generator of record. While it is unset or
 * points at the jamai-melody script, the shell prototype is authoritative.
 */
export const ENV_RENDER_BIN = "MIADI_ABC_RENDER_BIN" as const;
export const ENV_SOUNDFONT = "MIADI_SOUNDFONT" as const;
/** Read for compatibility with the transition form's own contract. */
export const ENV_SOUNDFONT_LEGACY = "JAMAI_SOUNDFONT" as const;

/** One rendered output, addressed by the form it takes. */
export interface Rendition {
  readonly format: RenditionFormat;
  /** Path relative to the artifact folder — never absolute, never escaping it. */
  readonly relativePath: string;
  readonly bytes?: number;
  /** sha256 of the rendered bytes, when the renderer computed one. */
  readonly digest?: string;
}

/** What a renderer is asked to do. Source in, renditions out. */
export interface RenderRequest {
  /** ABC notation source, verbatim. The package never rewrites it. */
  readonly abc: string;
  /** Stable slug for the output basenames. */
  readonly slug: string;
  readonly formats: readonly RenditionFormat[];
  readonly soundfont?: string;
}

export interface RenderResult {
  readonly slug: string;
  readonly renditions: readonly Rendition[];
  /** Capabilities the host could not satisfy — an honest partial is not a failure. */
  readonly unmet: readonly RenderCapability[];
}

/**
 * The seam itself. An adapter implements this over the transition-form script,
 * a later one over a Miadi-native renderer, and the caller cannot tell.
 */
export interface AbcRenderer {
  readonly id: string;
  capabilities(): Promise<readonly RenderCapability[]>;
  render(request: RenderRequest): Promise<RenderResult>;
}

/**
 * NON-GOALS, stated so they are not drifted into:
 *  - This package does not write files. Artifact authority belongs elsewhere.
 *  - It does not own `melodies.json`. That record is `@miadi/jeremyai`'s.
 *  - It does not serve anything. Serving stays a deploy target, per #39.
 *  - It does not define an artefact type. See miadisabelle/gmtermux#46.
 */
export const NON_GOALS = Object.freeze([
  "writes no files",
  "does not own the published catalog",
  "does not serve artifacts",
  "does not define an artefact type",
] as const);
