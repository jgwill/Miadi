/**
 * The seat, filled.
 *
 * `./render` has declared `AudioRenderer` since 2026-08-08 with the note
 * *"Meant to probe the host. No probe is written yet."* This is the probe, and
 * the render behind it.
 *
 * It drives binaries, so this module — unlike `@miadi/orpheus-core` — is NOT
 * browser-safe and does not pretend to be. `node:child_process` and `node:fs`
 * are reached directly, and the package's own contract test asserts that the
 * type-only surface (`./render`) stays importable without them.
 *
 * An honest partial is not a failure: `render()` returns what the host could
 * do and names in `unmet` what it could not, exactly as `AudioRenderResult`
 * has always promised. It refuses only when a capability was ASKED FOR and the
 * binary that serves it is absent — and then it refuses by name.
 */

import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { BINARIES, probeBinary, type BinarySpec } from "./binaries.js";
import { MissingBinaryError } from "./errors.js";
import {
  audioDurationSeconds,
  encodeAudio,
  midiToAudio,
} from "./toolchain.js";
import type {
  AudioCapability,
  AudioRenderRequest,
  AudioRenderResult,
  AudioRenderer,
  Rendition,
} from "./render.js";

/** Which binary serves which capability. One place, so a probe cannot drift. */
export const CAPABILITY_BINARIES: Readonly<Record<AudioCapability, readonly BinarySpec[]>> =
  Object.freeze({
    "midi-to-audio": Object.freeze([BINARIES.fluidsynth]),
    "audio-encode": Object.freeze([BINARIES.ffmpeg]),
  });

export interface BinaryAudioRendererOptions {
  /** Absolute path to a `.sf2`. Overridden per-request by `soundfontPath`. */
  readonly soundfontPath?: string;
  /** fluidsynth's own default of 0.2 renders needlessly quiet files. */
  readonly gain?: number;
  readonly sampleRate?: number;
  readonly bitrateKbps?: number;
  /**
   * Keep the working directory and its logs after the render. Off by default;
   * turn it on when a render is being investigated rather than consumed.
   */
  readonly keepWorkDir?: boolean;
  /** Parent for the per-render working directory. Defaults to the OS temp dir. */
  readonly workRoot?: string;
}

/** What the render did, beyond the bytes — kept because a caller will want it. */
export interface BinaryRenderReport {
  readonly soundfont?: string;
  readonly durationSeconds?: number;
  readonly workDir: string;
  readonly logPaths: readonly string[];
}

export interface BinaryAudioRenderResult extends AudioRenderResult {
  readonly report: BinaryRenderReport;
}

/**
 * `AudioRenderer` over fluidsynth and ffmpeg.
 *
 * `id` names the implementation, not the package, because `Lineage.renderedBy`
 * records it and a catalog entry should say which toolchain made the sound.
 */
export class BinaryAudioRenderer implements AudioRenderer {
  readonly id = "jeremyai/binary-toolchain@0.2.0";

  constructor(private readonly options: BinaryAudioRendererOptions = {}) {}

  /**
   * What this host can actually do, right now. Probes only — nothing is
   * spawned, so calling this is free and cannot throw.
   */
  async capabilities(): Promise<readonly AudioCapability[]> {
    const able: AudioCapability[] = [];
    for (const [capability, specs] of Object.entries(CAPABILITY_BINARIES) as Array<
      [AudioCapability, readonly BinarySpec[]]
    >) {
      if (specs.every((spec) => probeBinary(spec.bin))) able.push(capability);
    }
    return able;
  }

  /**
   * MIDI in, sound out.
   *
   * The chain runs only as far as it is asked to: `want` naming only
   * `midi-to-audio` stops at the WAV. Asking for `audio-encode` without
   * `midi-to-audio` still renders the WAV, because the encode consumes it —
   * `CAPABILITY_EDGES` says so — but only the compressed rendition is returned.
   */
  async render(request: AudioRenderRequest): Promise<BinaryAudioRenderResult> {
    const want = new Set<AudioCapability>(request.want);
    const unmet: AudioCapability[] = [];
    for (const capability of want) {
      const specs = CAPABILITY_BINARIES[capability];
      const missing = specs.find((spec) => !probeBinary(spec.bin));
      if (missing !== undefined) {
        throw new MissingBinaryError(missing.bin, missing.purpose, missing.install);
      }
    }

    const root = this.options.workRoot ?? tmpdir();
    await mkdir(root, { recursive: true });
    const workDir = await mkdtemp(join(root, "jeremyai-render-"));
    const logDir = join(workDir, "logs");
    const logPaths: string[] = [];
    const renditions: Rendition[] = [];
    let soundfont: string | undefined;
    let durationSeconds: number | undefined;

    try {
      if (request.midi.byteLength === 0) {
        throw new TypeError(
          "AudioRenderRequest.midi is empty; there is nothing to sound. " +
            "A zero-byte input is the failure this package exists to catch.",
        );
      }

      const midiPath = join(workDir, "in.mid");
      await writeFile(midiPath, request.midi);

      const needsWav = want.has("midi-to-audio") || want.has("audio-encode");
      let wavPath: string | undefined;
      if (needsWav) {
        const rendered = await midiToAudio({
          midiPath,
          wavPath: join(workDir, "out.wav"),
          ...(this.pickSoundfont(request) !== undefined
            ? { soundfontPath: this.pickSoundfont(request) as string }
            : {}),
          ...(this.options.gain !== undefined ? { gain: this.options.gain } : {}),
          ...(this.options.sampleRate !== undefined
            ? { sampleRate: this.options.sampleRate }
            : {}),
          logDir,
        });
        wavPath = rendered.path;
        soundfont = rendered.soundfont;
        logPaths.push(rendered.logPath);

        if (probeBinary(BINARIES.ffprobe.bin)) {
          durationSeconds = await audioDurationSeconds(wavPath, logDir);
          logPaths.push(join(logDir, "ffprobe.log"));
        }

        if (want.has("midi-to-audio")) {
          renditions.push(await rendition("audio-pcm", wavPath));
        }
      }

      if (want.has("audio-encode") && wavPath !== undefined) {
        const encoded = await encodeAudio({
          wavPath,
          outPath: join(workDir, "out.m4a"),
          ...(this.options.bitrateKbps !== undefined
            ? { bitrateKbps: this.options.bitrateKbps }
            : {}),
          logDir,
        });
        logPaths.push(encoded.logPath);
        renditions.push(await rendition("audio-compressed", encoded.path));
      }

      return {
        renditions,
        unmet,
        report: {
          ...(soundfont !== undefined ? { soundfont } : {}),
          ...(durationSeconds !== undefined ? { durationSeconds } : {}),
          workDir,
          logPaths,
        },
      };
    } finally {
      if (this.options.keepWorkDir !== true) {
        await rm(workDir, { recursive: true, force: true }).catch(() => undefined);
      }
    }
  }

  private pickSoundfont(request: AudioRenderRequest): string | undefined {
    return request.soundfontPath ?? this.options.soundfontPath;
  }
}

async function rendition(
  format: Rendition["format"],
  path: string,
): Promise<Rendition> {
  const bytes = await readFile(path);
  if (bytes.byteLength === 0) {
    // Belt and braces: `runStep` already proved this non-empty. Saying it twice
    // costs a stat and removes the one outcome nobody may ship.
    throw new TypeError(`${path} is empty after a step that reported success`);
  }
  return {
    format,
    bytes: new Uint8Array(bytes),
    digest: createHash("sha256").update(bytes).digest("hex"),
  };
}
