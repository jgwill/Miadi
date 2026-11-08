// The pure half of a dialogue publish: what a dialogue may contain, the joined
// record's spoken text, and the ffmpeg arguments that join the turns. Kept free
// of producer.ts (import.meta, the TTS and ledger graph) so the CJS test harness
// exercises it directly (jgwill/Miadi#920).
import { isKnownPersona } from "./voice-map";
import { ASSEMBLY_PERSONAS } from "./personas";
import type { VoiceLang } from "./types";

/** One spoken turn of a dialogue, in the order it is heard. */
export interface DialogueTurn {
  /** A producible persona id. An unknown persona is refused, never replaced. */
  persona: string;
  text: string;
  lang?: VoiceLang;
}

/** The persona the joined record carries. It is no speaker, so no voice maps to it. */
export const DIALOGUE_PERSONA = "dialogue";

/** Longest dialogue one publish produces. Forty turns is about ten minutes spoken. */
export const MAX_DIALOGUE_TURNS = 40;

/** Silence after each turn in the joined track, so one speaker does not run into the next. */
export const DEFAULT_TURN_GAP_MS = 350;

/**
 * Everything wrong with a dialogue's turns, in words a caller can act on.
 * Empty means every turn can be produced. Checked before any audio is made, so
 * a refused dialogue costs no TTS and leaves no partial dialogue in the ledger.
 */
export function checkDialogueTurns(turns: unknown, maxTextLength: number): string[] {
  if (!Array.isArray(turns)) return ["turns must be an array of { persona, text }"];
  if (turns.length === 0) return ["turns is empty"];
  const problems: string[] = [];
  if (turns.length > MAX_DIALOGUE_TURNS) {
    problems.push(`a dialogue has at most ${MAX_DIALOGUE_TURNS} turns; this one has ${turns.length}`);
  }
  turns.forEach((raw, i) => {
    const where = `turn ${i + 1}`;
    if (typeof raw !== "object" || raw === null) {
      problems.push(`${where}: not an object`);
      return;
    }
    const t = raw as { persona?: unknown; text?: unknown; lang?: unknown };
    if (typeof t.persona !== "string" || !isKnownPersona(t.persona)) {
      problems.push(`${where}: unknown persona ${JSON.stringify(t.persona)}`);
    }
    if (typeof t.text !== "string" || !t.text.trim()) {
      problems.push(`${where}: text is empty`);
    } else if (t.text.length > maxTextLength) {
      problems.push(`${where}: text exceeds ${maxTextLength} characters`);
    }
    if (t.lang !== undefined && t.lang !== "fr" && t.lang !== "en") {
      problems.push(`${where}: lang must be "fr" or "en"`);
    }
  });
  return problems;
}

/** The personas a dialogue speaks with, in order of first appearance. */
export function dialogueCast(turns: readonly DialogueTurn[]): string[] {
  return [...new Set(turns.map((t) => t.persona))];
}

/** The joined record's text: each turn labelled with its persona's name, a blank line between. */
export function dialogueText(turns: readonly DialogueTurn[]): string {
  return turns
    .map((t) => `${ASSEMBLY_PERSONAS[t.persona]?.name ?? t.persona}: ${t.text.trim()}`)
    .join("\n\n");
}

/**
 * ffmpeg arguments that join the turn files, in order, into one mp3. Each input
 * is resampled to 24 kHz mono (what Edge-TTS produces; the Piper path may not),
 * padded with `gapMs` of silence, then concatenated.
 */
export function joinArgs(inputs: readonly string[], output: string, gapMs = DEFAULT_TURN_GAP_MS): string[] {
  if (inputs.length === 0) throw new Error("nothing to join");
  const pad = gapMs > 0 ? `,apad=pad_dur=${(gapMs / 1000).toFixed(3)}` : "";
  const chains = inputs.map(
    (_, i) => `[${i}:a]aresample=24000,aformat=sample_fmts=fltp:channel_layouts=mono${pad}[a${i}]`,
  );
  const concat = `${inputs.map((_, i) => `[a${i}]`).join("")}concat=n=${inputs.length}:v=0:a=1[out]`;
  return [
    "-loglevel", "error", "-y",
    ...inputs.flatMap((f) => ["-i", f]),
    "-filter_complex", `${chains.join(";")};${concat}`,
    "-map", "[out]",
    "-codec:a", "libmp3lame", "-q:a", "4",
    output,
  ];
}
