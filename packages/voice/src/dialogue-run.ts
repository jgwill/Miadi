// The body of a dialogue publish, with every collaborator passed in: the
// single-voice producer, the audio store, the ledger and the join. `dialogue.ts`
// supplies the real ones; tests supply fakes. Kept free of producer.ts and the
// ledger's Redis client so the CJS test harness can run it (jgwill/Miadi#920).
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

import { tmpDirBase, type AudioStore } from "./audio-store";
import { sanitizePwd } from "./pwd";
import { episodeBindingFor } from "./types";
import type { VoiceLang, VoiceMessage, VoiceSource } from "./types";
import type { VoiceOriginInput } from "./origin";
import type { VoiceLedger } from "./ledger";
import {
  checkDialogueTurns,
  dialogueCast,
  dialogueText,
  joinArgs,
  DEFAULT_TURN_GAP_MS,
  DIALOGUE_PERSONA,
  type DialogueTurn,
} from "./dialogue-plan";

const execFileAsync = promisify(execFile);

export interface ProduceDialogueOptions {
  turns: DialogueTurn[];
  /** The publisher's return address, required as for `produce()`. */
  origin: VoiceOriginInput;
  /** Chronicle folder name, already validated by the caller's gate. */
  episode?: string;
  /** Language for turns that do not name one. */
  lang?: VoiceLang;
  source?: VoiceSource;
  projectPath?: string;
  /** Caller's id for the dialogue. A UUID is made when absent. An id the ledger already holds is refused. */
  dialogueId?: string;
  /** Silence after each turn in the joined track. */
  gapMs?: number;
  /** Passengers for every record. `dialogue`, `voice` and `audio_url` are the producer's own keys. */
  metadata?: Record<string, unknown>;
  /** Called after each turn is in the ledger, so a caller can report progress. */
  onTurn?: (record: VoiceMessage, turn: number, of: number) => void;
}

export interface DialogueResult {
  dialogue: { id: string; of: number; cast: string[] };
  /** One record per turn, in dialogue order. */
  turns: VoiceMessage[];
  /** The joined track. */
  joined: VoiceMessage;
}

/** The single-voice producer's shape, as `produce()` has it. */
export type ProduceOne = (
  opts: {
    text: string;
    persona?: string;
    lang?: VoiceLang;
    source?: VoiceSource;
    projectPath?: string;
    origin: VoiceOriginInput;
    episode?: string;
    metadata?: Record<string, unknown>;
  },
  deps: { ledger: VoiceLedger; store: AudioStore },
) => Promise<VoiceMessage>;

export interface RunDialogueDeps {
  produceOne: ProduceOne;
  store: AudioStore;
  ledger: VoiceLedger;
  maxTextLength: number;
  /** Runs ffmpeg with the given arguments. Default: the `ffmpeg` on PATH or `ASSEMBLY_VOICE_FFMPEG`. */
  join?: (args: string[]) => Promise<void>;
}

/** A dialogue refused before any audio was made. */
export class DialogueInputError extends Error {
  constructor(readonly problems: string[]) {
    super(`dialogue refused: ${problems.join("; ")}`);
  }
}

/** A dialogue that stopped part-way. The turns already produced stay in the ledger and are named. */
export class DialoguePartialError extends Error {
  constructor(message: string, readonly produced: string[]) {
    super(message);
  }
}

/** Keys a caller may not set on a record: the producer states them about its own output. */
const PRODUCER_KEYS = ["dialogue", "voice", "audio_url"];

function callerPassengers(metadata: Record<string, unknown> | undefined): Record<string, unknown> {
  const out = { ...(metadata ?? {}) };
  for (const k of PRODUCER_KEYS) delete out[k];
  return out;
}

async function runFfmpeg(args: string[]): Promise<void> {
  await execFileAsync(process.env.ASSEMBLY_VOICE_FFMPEG || "ffmpeg", args, { maxBuffer: 1024 * 1024, timeout: 300_000 });
}

async function readAudio(store: AudioStore, key: string): Promise<Buffer> {
  const got = await store.fetch(key);
  if (!got) throw new Error(`audio ${key} is not in the ${store.name} store`);
  if (got.kind === "bytes") return got.bytes;
  const res = await fetch(got.url);
  if (!res.ok) throw new Error(`audio ${key} answered HTTP ${res.status} at its store URL`);
  return Buffer.from(await res.arrayBuffer());
}

function dialogueIdOf(m: VoiceMessage): string | undefined {
  const d = m.metadata?.dialogue as { id?: unknown } | undefined;
  return typeof d?.id === "string" ? d.id : undefined;
}

export async function runDialogue(opts: ProduceDialogueOptions, deps: RunDialogueDeps): Promise<DialogueResult> {
  const problems = checkDialogueTurns(opts.turns, deps.maxTextLength);
  if (problems.length) throw new DialogueInputError(problems);

  const { store, ledger } = deps;
  const id = opts.dialogueId?.trim() || randomUUID();
  if (opts.dialogueId?.trim()) {
    // A retry under the same id would write every turn number twice, and the
    // joined track could not say which attempt it holds.
    const held = (await ledger.read()).messages.filter((m) => dialogueIdOf(m) === id).length;
    if (held > 0) {
      throw new DialogueInputError([`dialogue ${id} already has ${held} records in the ledger; give a new dialogue_id`]);
    }
  }
  const of = opts.turns.length;
  const cast = dialogueCast(opts.turns);
  const caller = callerPassengers(opts.metadata);

  // One turn at a time: the ledger's timestamps then follow the dialogue's order,
  // which is the order every reader that sorts by time will play.
  const turns: VoiceMessage[] = [];
  for (const [i, turn] of opts.turns.entries()) {
    try {
      turns.push(
        await deps.produceOne(
          {
            text: turn.text,
            persona: turn.persona,
            lang: turn.lang ?? opts.lang,
            source: opts.source,
            projectPath: opts.projectPath,
            origin: opts.origin,
            episode: opts.episode,
            metadata: { ...caller, dialogue: { id, turn: i + 1, of } },
          },
          { ledger, store },
        ),
      );
    } catch (e) {
      // Nothing is in the ledger yet: the original refusal (an origin that is
      // not live, a declaration that is incomplete) travels unchanged.
      if (turns.length === 0) throw e;
      const why = e instanceof Error ? e.message : String(e);
      throw new DialoguePartialError(`turn ${i + 1} of ${of} was not produced: ${why}`, turns.map((t) => t.id));
    }
    opts.onTurn?.(turns[turns.length - 1]!, i + 1, of);
  }

  const produced = () => turns.map((t) => t.id);
  const root = await fs.mkdtemp(path.join(tmpDirBase(), "assembly-dialogue-"));
  try {
    const inputs: string[] = [];
    for (const [i, t] of turns.entries()) {
      if (!t.audio_file) throw new DialoguePartialError(`turn ${i + 1} has no audio to join`, produced());
      const file = path.join(root, `turn-${String(i + 1).padStart(2, "0")}.mp3`);
      await fs.writeFile(file, await readAudio(store, t.audio_file));
      inputs.push(file);
    }
    const out = path.join(root, "dialogue.mp3");
    try {
      await (deps.join ?? runFfmpeg)(joinArgs(inputs, out, opts.gapMs ?? DEFAULT_TURN_GAP_MS));
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e);
      throw new DialoguePartialError(`the ${of} turns were produced but not joined: ${why}`, produced());
    }

    const joinedId = randomUUID();
    const put = await store.put(`${joinedId}.mp3`, await fs.readFile(out), "audio/mpeg");
    const last = turns[turns.length - 1]!;
    const metadata: Record<string, unknown> = {
      ...caller,
      voice: DIALOGUE_PERSONA,
      dialogue: { id, of, cast, turns: produced(), joined: true },
    };
    if (put.url) metadata.audio_url = put.url;

    const projectPath = sanitizePwd(opts.projectPath);
    const joined: VoiceMessage = {
      id: joinedId,
      timestamp: new Date().toISOString(),
      text: dialogueText(opts.turns),
      lang: opts.lang ?? turns[0]!.lang,
      persona: DIALOGUE_PERSONA,
      audio_file: put.key,
      pwd: projectPath ?? last.pwd,
      listened: false,
      source: opts.source ?? "agent",
      metadata,
    };
    if (projectPath) joined.project_path = projectPath;
    // The address the last turn was verified at: the same publisher, a moment later.
    if (last.origin) joined.origin = last.origin;
    joined.episode_binding = episodeBindingFor(opts.episode, new Date().toISOString());
    await ledger.append(joined);

    return { dialogue: { id, of, cast }, turns, joined };
  } finally {
    await fs.rm(root, { recursive: true, force: true }).catch(() => {});
  }
}
