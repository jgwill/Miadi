// Producer — the "publish voice" core capability. Resolves persona/lang/voice,
// shells the verbatim Edge-TTS engine (tts-generate.py) into a throwaway temp
// root, lifts the MP3 into the AudioStore and the record into the KV ledger.
// The Python engine stays free / no-API-key; we never re-implement TTS here.
import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { getAudioStore, tmpDirBase, type AudioStore } from "./audio-store";
import { getLedger, type VoiceLedger } from "./ledger";
import { resolveVoice, VOICE_MAP } from "./voice-map";
import type { VoiceLang, VoiceMessage, VoiceSource } from "./types";

const execFileAsync = promisify(execFile);

export interface ProduceOptions {
  text: string;
  persona?: string;
  lang?: VoiceLang;
  source?: VoiceSource;
  projectPath?: string;
  metadata?: Record<string, unknown>;
}

export interface ProduceDeps {
  ledger?: VoiceLedger;
  store?: AudioStore;
}

/** Personas the verbatim Python engine accepts via --persona (argparse choices). */
const PYTHON_KNOWN_PERSONAS = new Set(Object.keys(VOICE_MAP.persona_to_lang));

function scriptPath(): string {
  // Prefer an explicit absolute path (survives Next bundling, where
  // import.meta.url points into .next/ and the relative walk would miss).
  if (process.env.ASSEMBLY_VOICE_TTS_SCRIPT) {
    return process.env.ASSEMBLY_VOICE_TTS_SCRIPT;
  }
  try {
    const here = path.dirname(fileURLToPath(import.meta.url));
    return path.resolve(here, "../scripts/tts-generate.py");
  } catch {
    return path.resolve(process.cwd(), "packages/voice/scripts/tts-generate.py");
  }
}

function python(): string {
  return process.env.ASSEMBLY_VOICE_PYTHON || "/usr/bin/python3";
}

interface PyEntry {
  id: string;
  timestamp: string;
  audio_file: string;
  pwd?: string;
  persona?: string;
  lang?: string;
}

async function readLastEntry(root: string): Promise<PyEntry> {
  const raw = await fs.readFile(path.join(root, "messages.json"), "utf-8");
  const manifest = JSON.parse(raw) as { messages: PyEntry[] };
  const entry = manifest.messages[manifest.messages.length - 1];
  if (!entry) throw new Error("TTS engine produced no manifest entry");
  return entry;
}

/**
 * Produce a spoken message: Edge-TTS → AudioStore → ledger append.
 * Returns the appended VoiceMessage.
 */
export async function produce(
  opts: ProduceOptions,
  deps: ProduceDeps = {},
): Promise<VoiceMessage> {
  const text = (opts.text ?? "").trim();
  if (!text) throw new Error("text is required");

  const store = deps.store ?? getAudioStore();
  const ledger = deps.ledger ?? getLedger();

  const { lang, persona, voice } = resolveVoice({
    persona: opts.persona,
    lang: opts.lang,
  });
  const source: VoiceSource = opts.source ?? "agent";

  const root = await fs.mkdtemp(path.join(tmpDirBase(), "assembly-voice-"));
  try {
    const args = [scriptPath(), "--text", text, "--lang", lang, "--source", source];
    if (PYTHON_KNOWN_PERSONAS.has(persona)) args.push("--persona", persona);
    if (opts.projectPath) args.push("--project-path", opts.projectPath);

    await execFileAsync(python(), args, {
      cwd: root,
      env: {
        ...process.env,
        // Confine the engine to the throwaway temp root. Override the audio dir
        // and manifest to RELATIVE names so a Node-level absolute
        // ASSEMBLY_VOICE_AUDIO_DIR (the LocalAudioStore target) does not make
        // the engine write straight into the store and skip the lift step.
        ASSEMBLY_VOICE_ROOT: root,
        ASSEMBLY_VOICE_AUDIO_DIR: "audio",
        ASSEMBLY_VOICE_MESSAGES_FILE: "messages.json",
      },
      maxBuffer: 1024 * 1024,
    });

    const entry = await readLastEntry(root);
    const audioAbs = path.join(root, entry.audio_file);
    const bytes = await fs.readFile(audioAbs);

    const key = `${entry.id}.mp3`;
    const putResult = await store.put(key, bytes, "audio/mpeg");

    const pwd =
      opts.projectPath ||
      process.env.ASSEMBLY_VOICE_DEFAULT_PWD ||
      entry.pwd ||
      process.cwd();

    const metadata: Record<string, unknown> = { voice, ...(opts.metadata ?? {}) };
    if (putResult.url) metadata.audio_url = putResult.url;

    const record: VoiceMessage = {
      id: entry.id,
      timestamp: entry.timestamp,
      text,
      lang,
      persona,
      audio_file: putResult.key,
      pwd,
      listened: false,
      source,
      metadata,
    };
    if (opts.projectPath) record.project_path = opts.projectPath;

    await ledger.append(record);
    return record;
  } finally {
    await fs.rm(root, { recursive: true, force: true }).catch(() => {});
  }
}
