/**
 * Every external binary is probed BEFORE it is used.
 *
 * The probe walks `PATH` and asks the filesystem for the executable bit. It
 * does not spawn anything, so a missing tool costs nothing and — more to the
 * point — cannot surface as an ENOENT stack trace out of `node:child_process`.
 * What a caller gets instead is `MissingBinaryError`, which names the binary,
 * what it is for, and the package that carries it.
 *
 * This is `atelier_render.sh`'s `need_bin`, kept as a value rather than a
 * message: runtime floors are declared up front, not discovered mid-render.
 */

import { accessSync, constants, statSync } from "node:fs";
import { delimiter, isAbsolute, join } from "node:path";

import { MissingBinaryError } from "./errors.js";

/** A binary, what it is for here, and how a host gets it. */
export interface BinarySpec {
  readonly bin: string;
  readonly purpose: string;
  readonly install: string;
}

/**
 * The toolchain, declared. Each entry is the argument to a refusal, so the
 * refusal cannot drift from what the step actually runs.
 */
export const BINARIES = Object.freeze({
  abc2midi: Object.freeze({
    bin: "abc2midi",
    purpose:
      "ABC → MIDI as a SECOND provider, for ABC that carries %%MIDI directives " +
      "(drummap, per-voice program, inline [Q:]) — see IN_PROCESS_LOSS in ./render",
    install: "apt install abcmidi",
  }),
  fluidsynth: Object.freeze({
    bin: "fluidsynth",
    purpose: "MIDI → audio (the midi-to-audio capability)",
    install: "apt install fluidsynth fluid-soundfont-gm",
  }),
  ffmpeg: Object.freeze({
    bin: "ffmpeg",
    purpose: "audio encode (the audio-encode capability)",
    install: "apt install ffmpeg",
  }),
  ffprobe: Object.freeze({
    bin: "ffprobe",
    purpose: "measuring the duration of rendered audio",
    install: "apt install ffmpeg   (ffprobe ships with it)",
  }),
  abcm2ps: Object.freeze({
    bin: "abcm2ps",
    purpose: "engraving ABC into SVG pages",
    install: "apt install abcm2ps",
  }),
  rsvgConvert: Object.freeze({
    bin: "rsvg-convert",
    purpose: "rasterising an engraved SVG page into PNG",
    install: "apt install librsvg2-bin",
  }),
  convert: Object.freeze({
    bin: "convert",
    purpose: "tiling a tall engraved page into readable columns",
    install: "apt install imagemagick",
  }),
  identify: Object.freeze({
    bin: "identify",
    purpose: "measuring an engraved page before deciding its column count",
    install: "apt install imagemagick",
  }),
} as const satisfies Readonly<Record<string, BinarySpec>>);

export type BinaryName = keyof typeof BINARIES;

/**
 * Resolve a binary against `PATH` without spawning it.
 *
 * An absolute or explicitly relative name is checked directly, which is how
 * `MIADI_JEREMYAI_RENDER_BIN` can point at a tool that is not on `PATH`.
 */
export function whichBinary(
  bin: string,
  pathEnv: string | undefined = process.env["PATH"],
): string | undefined {
  if (bin.length === 0) return undefined;
  if (isAbsolute(bin) || bin.startsWith("./") || bin.startsWith("../")) {
    return executable(bin) ? bin : undefined;
  }
  for (const dir of (pathEnv ?? "").split(delimiter)) {
    if (dir.length === 0) continue;
    const candidate = join(dir, bin);
    if (executable(candidate)) return candidate;
  }
  return undefined;
}

/** Present and executable? No side effects, no spawn, no throw. */
export function probeBinary(
  bin: string,
  pathEnv: string | undefined = process.env["PATH"],
): boolean {
  return whichBinary(bin, pathEnv) !== undefined;
}

/**
 * The resolved path, or a refusal that says which binary and what it is for.
 *
 * Call this before every step. The whole point is that the failure arrives
 * before any partial artefact is on disk.
 */
export function requireBinary(
  spec: BinarySpec,
  pathEnv: string | undefined = process.env["PATH"],
): string {
  const found = whichBinary(spec.bin, pathEnv);
  if (found === undefined) {
    throw new MissingBinaryError(spec.bin, spec.purpose, spec.install);
  }
  return found;
}

/** Which of a set are present. Used by `capabilities()` — an honest partial. */
export function probeAll(
  specs: readonly BinarySpec[],
  pathEnv: string | undefined = process.env["PATH"],
): { readonly present: readonly string[]; readonly missing: readonly BinarySpec[] } {
  const present: string[] = [];
  const missing: BinarySpec[] = [];
  for (const spec of specs) {
    if (probeBinary(spec.bin, pathEnv)) present.push(spec.bin);
    else missing.push(spec);
  }
  return { present, missing };
}

function executable(path: string): boolean {
  try {
    if (!statSync(path).isFile()) return false;
    accessSync(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}
