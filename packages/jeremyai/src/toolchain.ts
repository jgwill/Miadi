/**
 * The steps that cross a process boundary, each one running under `./run`'s
 * four rules.
 *
 *   midi --fluidsynth--> wav --ffmpeg--> m4a
 *   abc  --abcm2ps--> svg --rsvg-convert--> png --convert--> columns
 *   abc  --abc2midi--> mid            (the SECOND provider; see ./render)
 *
 * Nothing here is piped, every tool writes a log that is read back, every
 * binary is probed before it is used, and every artefact is proven non-empty
 * before it is returned. A step that fails deletes what it wrote.
 */

import { mkdir, readdir } from "node:fs/promises";
import { join } from "node:path";

import { BINARIES, probeBinary, requireBinary } from "./binaries.js";
import { NoOutputError } from "./errors.js";
import {
  columnCount,
  parseDimensions,
  runLogged,
  runStep,
  type Dimensions,
  type StepResult,
} from "./run.js";
import { findSoundfont } from "./soundfont.js";

/** Every step takes a directory for its logs. They are artefacts too. */
export interface StepBase {
  /** Where each tool's log file is written. Created if absent. */
  readonly logDir: string;
}

/** What one step produced. */
export interface Produced {
  readonly path: string;
  readonly bytes: number;
  readonly logPath: string;
  readonly warnings: readonly string[];
}

// --------------------------------------------------------------------------
// abc → midi, as the SECOND provider
// --------------------------------------------------------------------------

export interface AbcToMidiRequest extends StepBase {
  readonly abcPath: string;
  readonly midiPath: string;
}

/**
 * ABC → MIDI through `abc2midi`.
 *
 * This is NOT a re-implementation of what Miadi already has in-process. It is
 * the second provider of one edge, and it exists because the diff in
 * `./render`'s `IN_PROCESS_LOSS` showed the in-process path dropping
 * `%%MIDI drummap`, inline `[Q:]` and per-voice program addressing. Choose the
 * provider per source, not per taste.
 *
 * RULE 1 lives here in its original home: `abc2midi` returns 0 while printing
 * errors, so the log is read and any line containing "error" fails the step,
 * after which the `.mid` it wrote is deleted.
 */
export async function abcToMidiFile(request: AbcToMidiRequest): Promise<Produced> {
  await mkdir(request.logDir, { recursive: true });
  const step = await runStep({
    spec: BINARIES.abc2midi,
    args: [request.abcPath, "-o", request.midiPath],
    logPath: join(request.logDir, "abc2midi.log"),
    artefact: request.midiPath,
  });
  return produced(step);
}

// --------------------------------------------------------------------------
// midi → audio
// --------------------------------------------------------------------------

export interface MidiToAudioRequest extends StepBase {
  readonly midiPath: string;
  readonly wavPath: string;
  /** Absolute path to a `.sf2`. Omit to use the documented search. */
  readonly soundfontPath?: string;
  /** fluidsynth's own default of 0.2 renders needlessly quiet files. */
  readonly gain?: number;
  readonly sampleRate?: number;
}

export interface Rendered extends Produced {
  readonly soundfont: string;
}

/** MIDI → WAV through fluidsynth. */
export async function midiToAudio(request: MidiToAudioRequest): Promise<Rendered> {
  await mkdir(request.logDir, { recursive: true });
  const soundfont = request.soundfontPath ?? findSoundfont();
  const step = await runStep({
    spec: BINARIES.fluidsynth,
    args: [
      "-ni",
      "-F",
      request.wavPath,
      "-r",
      String(request.sampleRate ?? 44_100),
      "-g",
      String(request.gain ?? 0.8),
      soundfont,
      request.midiPath,
    ],
    logPath: join(request.logDir, "fluidsynth.log"),
    artefact: request.wavPath,
    // fluidsynth announces the sample-rate/format of the file it is writing on
    // stderr; nothing it prints on a good render matches /error/i.
  });
  return { ...produced(step), soundfont };
}

// --------------------------------------------------------------------------
// audio encode
// --------------------------------------------------------------------------

export interface EncodeRequest extends StepBase {
  readonly wavPath: string;
  readonly outPath: string;
  readonly bitrateKbps?: number;
  readonly codec?: string;
}

/** WAV → AAC/M4A through ffmpeg. */
export async function encodeAudio(request: EncodeRequest): Promise<Produced> {
  await mkdir(request.logDir, { recursive: true });
  const step = await runStep({
    spec: BINARIES.ffmpeg,
    args: [
      "-y",
      "-v",
      "error",
      "-i",
      request.wavPath,
      "-c:a",
      request.codec ?? "aac",
      "-b:a",
      `${request.bitrateKbps ?? 192}k`,
      request.outPath,
    ],
    logPath: join(request.logDir, "ffmpeg.log"),
    artefact: request.outPath,
  });
  return produced(step);
}

/**
 * Duration in seconds, measured on the rendered file rather than computed from
 * the score. Returns `undefined` when ffprobe says nothing readable — a silent
 * probe is not a failed render (RULE 3's principle, applied to audio).
 */
export async function audioDurationSeconds(
  audioPath: string,
  logDir: string,
): Promise<number | undefined> {
  await mkdir(logDir, { recursive: true });
  requireBinary(BINARIES.ffprobe);
  const result = await runLogged({
    spec: BINARIES.ffprobe,
    args: [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      audioPath,
    ],
    logPath: join(logDir, "ffprobe.log"),
  });
  if (result.code !== 0) return undefined;
  const seconds = Number.parseFloat(result.log.trim());
  return Number.isFinite(seconds) ? seconds : undefined;
}

// --------------------------------------------------------------------------
// engrave
// --------------------------------------------------------------------------

export interface EngraveRequest extends StepBase {
  readonly abcPath: string;
  readonly outDir: string;
  /** Page files are `<basename>_pNNN.svg` / `.png`. */
  readonly basename: string;
  readonly dpi?: number;
}

export interface EngravedPage {
  readonly svg: string;
  readonly png: string;
  readonly bytes: number;
  readonly dimensions: Dimensions;
  readonly columns: number;
  /** Present only when the page was tall enough to be worth tiling. */
  readonly columnsPng?: string;
  readonly columnsBytes?: number;
}

export interface EngraveResult {
  readonly pages: readonly EngravedPage[];
  readonly warnings: readonly string[];
  readonly logPath: string;
}

/**
 * ABC → SVG → PNG → column-tiled PNG.
 *
 * `-k 8192`: abcm2ps overflows on long single-staff pieces and its message is
 * not helpful. The margin is given up front rather than discovered.
 *
 * Two abcm2ps lines are known-harmless when a voice uses `clef=perc` —
 * `Symbol 'pnthd' not defined` and `svg close: stack not empty`, both SVG
 * percussion note heads — so they are allowlisted by name rather than by
 * loosening the error scan.
 *
 * If abcm2ps refuses with "Note too much dotted", the ABC holds an impossible
 * figure: `z5` in 4/4 is not a note value. Split it (`z4 z`) at the source.
 */
export async function engrave(request: EngraveRequest): Promise<EngraveResult> {
  await mkdir(request.logDir, { recursive: true });
  await mkdir(request.outDir, { recursive: true });

  requireBinary(BINARIES.abcm2ps);
  requireBinary(BINARIES.rsvgConvert);

  const prefix = join(request.outDir, `${request.basename}_p`);
  const engraveStep = await runStep({
    spec: BINARIES.abcm2ps,
    args: ["-q", "-g", "-k", "8192", "-O", prefix, request.abcPath],
    logPath: join(request.logDir, "abcm2ps.log"),
    benign: [/Symbol 'pnthd' not defined/, /svg close: stack not empty/],
  });

  const entries = await readdir(request.outDir);
  const svgNames = entries
    .filter((name) => name.startsWith(`${request.basename}_p`) && name.endsWith(".svg"))
    .sort();
  if (svgNames.length === 0) {
    throw new NoOutputError(BINARIES.abcm2ps.bin, `${prefix}NNN.svg`);
  }

  const dpi = request.dpi ?? 144;
  const canTile = probeBinary(BINARIES.identify.bin) && probeBinary(BINARIES.convert.bin);
  const pages: EngravedPage[] = [];

  for (const name of svgNames) {
    const svg = join(request.outDir, name);
    const png = `${svg.slice(0, -4)}.png`;
    const raster = await runStep({
      spec: BINARIES.rsvgConvert,
      args: ["-f", "png", "-d", String(dpi), "-p", String(dpi), "-o", png, svg],
      logPath: join(request.logDir, `rsvg-convert-${name}.log`),
      artefact: png,
    });

    // RULE 3. The PNG now EXISTS. Nothing after this line may invalidate it:
    // `identify` prints no trailing newline and once killed a `set -e` script
    // right here, after the artefact had already been written.
    let dimensions: Dimensions = { width: 0, height: 0, measured: false };
    if (canTile) {
      const measure = await runLogged({
        spec: BINARIES.identify,
        args: ["-format", "%w %h", png],
        logPath: join(request.logDir, `identify-${name}.log`),
      });
      if (measure.code === 0) dimensions = parseDimensions(measure.log);
    }

    const columns = columnCount(dimensions.width, dimensions.height);
    let columnsPng: string | undefined;
    let columnsBytes: number | undefined;
    if (canTile && dimensions.measured && columns > 1) {
      const tiled = `${svg.slice(0, -4)}-columns.png`;
      const tile = await runStep({
        spec: BINARIES.convert,
        args: [
          png,
          "-crop",
          `1x${columns}@`,
          "+repage",
          "-background",
          "white",
          "+append",
          tiled,
        ],
        logPath: join(request.logDir, `convert-${name}.log`),
        artefact: tiled,
      });
      columnsPng = tiled;
      columnsBytes = tile.bytes ?? 0;
    }

    pages.push({
      svg,
      png,
      bytes: raster.bytes ?? 0,
      dimensions,
      columns,
      ...(columnsPng !== undefined ? { columnsPng } : {}),
      ...(columnsBytes !== undefined ? { columnsBytes } : {}),
    });
  }

  return {
    pages,
    warnings: engraveStep.warnings,
    logPath: engraveStep.logPath,
  };
}

function produced(step: StepResult): Produced {
  return {
    path: step.artefact ?? "",
    bytes: step.bytes ?? 0,
    logPath: step.logPath,
    warnings: step.warnings,
  };
}
