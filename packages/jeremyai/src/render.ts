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
 *
 * ══════════════════════════════════════════════════════════════════════════
 * THE DIFF ARRIVED, 2026-08-17. THE CONDITION ABOVE IS MET.
 * ══════════════════════════════════════════════════════════════════════════
 *
 * Two real atelier pieces were rendered twice — once through
 * `@miadi/ava8-abcjs@0.3.1#abcToMidiBytes` (abcjs 6.6.4, bare node), once
 * through `abc2midi` 4.88 — and both files read back with
 * `atelier_midi.py verify`, which parses the rendered SMF rather than the
 * generator's intent.
 *
 * SUBJECT A — `op-013-paranoia-percA.abc`: four voices, `%%MIDI channel 10`,
 * `%%MIDI drummap C 36 / F 42`, three `%%MIDI program`, four
 * `%%MIDI control 7`, header `Q:1/4=66` and one inline `[Q:1/4=100]`.
 * Both renders: 457 notes, division 480, 230 channel-10 hits.
 *
 *   TEMPO EVENTS        abc2midi 2  (66.00 @ tick 0, 100.00 @ tick 15360)
 *                       abcjs    1  (66.00 @ tick 0)
 *                       → the inline [Q:] is GONE. Playback seconds still
 *                         agree (117.89 vs 117.95) because abcjs bakes the
 *                         change into note durations, so the loss is invisible
 *                         to an ear and total to anything reading the tempo map.
 *
 *   CHANNEL-10 NOTES    abc2midi {36 ×78 kick, 42 ×152 closed hat}
 *                       abcjs    {60 ×78,      65 ×152}
 *                       → `%%MIDI drummap` is GONE; abcjs emits the WRITTEN
 *                         pitches on channel 10, where GM hears 60 as a hi
 *                         bongo and 65 as a high timbale. The kit is not
 *                         quieter or different — it is a different instrument.
 *
 *   PROGRAM CHANGES     abc2midi 0xC0/0xC1/0xC3/0xC4 — programs 60, 89, 33 on
 *                                the channels their voices play
 *                       abcjs    0xC0 only — every program change addressed to
 *                                channel 1, so channels 2, 3 and 10 receive
 *                                none and channel 1 keeps whichever came last
 *
 *   `%%MIDI control 7`  abc2midi all four emitted, per voice
 *                       abcjs    all four DROPPED, announced on stdout as
 *                                "MIDI seq: midi cmd not handled: control"
 *                                while the call returns normally
 *
 * SUBJECT B — `boucle-de-minuit-8.abc`, an independent piece with
 * `%%MIDI drummap E 36`: abc2midi 32 hits at 36; abcjs 32 hits at 64. Same
 * loss, second file.
 *
 * WHAT DID NOT HAPPEN, stated because a claim that overshoots is worth less
 * than one that holds: WRITTEN DYNAMICS ARE NOT DROPPED. `!p!` and `!f!` on
 * subject B produce a velocity spread in both renders (abc2midi 7 distinct
 * note-on velocities, abcjs 13). And `%%MIDI channel 10` IS honoured — abcjs
 * does put the percussion voice on channel 10. Only the four losses above are
 * measured; anything else remains unmeasured rather than asserted.
 *
 * SO: ABC→MIDI is now an edge with TWO providers — `ALTERNATIVE_EDGES` and
 * `ABC_TO_MIDI_PROVIDERS` below. It is still NOT in `CAPABILITY_EDGES`, and
 * `IN_PROCESS` is unchanged, because Miadi does have ABC→MIDI: the honest
 * statement is "two implementations, one of which loses these four things",
 * not "a capability the host may lack".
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
 *   abc --(orpheus)--> midi --(midi-to-audio)--> audio-pcm --(audio-encode)--> audio-compressed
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
  "abc-to-midi": "@miadi/orpheus-abcjs#abcToMidiBytes",
  "abc-to-score": "@miadi/orpheus-abcjs#renderScoreToSvgString",
} as const);

/**
 * `.abc` is the SOURCE, not a rendition — so it cannot be a `RenditionFormat`,
 * and an edge out of it is not a `CapabilityEdge`. This type keeps that
 * distinction rather than widening `RenditionFormat` to make one record fit.
 */
export type SourceFormat = "abc";

/** An edge FROM the source. Same shape as `CapabilityEdge`, different domain. */
export interface TranscriptionEdge {
  readonly from: SourceFormat;
  readonly to: RenditionFormat;
}

/**
 * A step Miadi performs in-process AND can also perform through a binary.
 * Not an absence — a choice, and one the source material decides.
 */
export type AlternativeCapability = "abc-to-midi";

export const ALTERNATIVE_EDGES: Readonly<
  Record<AlternativeCapability, TranscriptionEdge>
> = Object.freeze({
  "abc-to-midi": Object.freeze({ from: "abc", to: "midi" }),
});

/** One implementation of an edge, and what it is measured to hold or lose. */
export interface EdgeProvider {
  readonly id: string;
  readonly kind: "in-process" | "external-binary";
  /** Directives this provider carries into the rendered file. */
  readonly holds: readonly string[];
  /** Directives measured to be lost. Empty means measured, not assumed. */
  readonly drops: readonly string[];
  /** When to reach for this one. */
  readonly preferWhen: string;
}

/**
 * The two providers of ABC→MIDI, in preference order for ABC that carries
 * `%%MIDI` directives. For a bare tune the in-process path is the right choice
 * every time: it needs no binary and loses nothing measurable.
 */
export const ABC_TO_MIDI_PROVIDERS: readonly EdgeProvider[] = Object.freeze([
  Object.freeze({
    id: "@miadi/orpheus-abcjs#abcToMidiBytes",
    kind: "in-process",
    holds: Object.freeze([
      "%%MIDI channel",
      "written dynamics (!p! !f!)",
      "header Q:",
      "note-event stream (457 notes, identical on subject A)",
    ]),
    drops: Object.freeze([
      "%%MIDI drummap",
      "inline [Q:] tempo change",
      "%%MIDI control",
      // Emitted, but every one of them addressed to channel 1 (0xC0), so the
      // voices on channels 2, 3 and 10 receive none. Present is not delivered.
      "%%MIDI program, per voice, on that voice's channel",
    ]),
    preferWhen: "the ABC carries no %%MIDI directive, or no binary may be spawned",
  }),
  Object.freeze({
    id: "abc2midi",
    kind: "external-binary",
    holds: Object.freeze([
      "%%MIDI drummap",
      "inline [Q:] tempo change",
      "%%MIDI control",
      "%%MIDI program, per voice, on that voice's channel",
      "%%MIDI channel",
    ]),
    drops: Object.freeze([]),
    preferWhen: "the ABC carries %%MIDI directives — a drum kit, a tempo change",
  }),
]);

/**
 * The measured diff, as data, so a successor can check it rather than trust
 * this file's prose. Numbers are counts read out of the RENDERED files.
 */
export const IN_PROCESS_LOSS = Object.freeze({
  measuredOn: "2026-08-17",
  inProcess: "@miadi/ava8-abcjs@0.3.1 (abcjs 6.6.4)",
  external: "abc2midi 4.88",
  verifiedWith: "atelier_midi.py verify",
  subjects: Object.freeze(["op-013-paranoia-percA.abc", "boucle-de-minuit-8.abc"]),
  tempoEvents: Object.freeze({ abc2midi: 2, abcjs: 1, subject: "op-013-paranoia-percA.abc" }),
  channelTenNotes: Object.freeze({
    abc2midi: Object.freeze([36, 42]),
    abcjs: Object.freeze([60, 65]),
    hits: 230,
    subject: "op-013-paranoia-percA.abc",
  }),
  programChangeChannels: Object.freeze({
    abc2midi: Object.freeze([1, 2, 5]),
    abcjs: Object.freeze([1]),
  }),
  controlChangesDropped: 4,
  /** Stated because it was checked and did NOT fail. */
  notLost: Object.freeze(["written dynamics", "%%MIDI channel 10", "note count"]),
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
  /** A Standard MIDI File, as `@miadi/orpheus-abcjs`'s `abcToMidiBytes` returns it. */
  readonly midi: Uint8Array;
  /**
   * Absolute path to a local `.sf2`. NOT a URL — `@miadi/orpheus-abcjs`'s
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
