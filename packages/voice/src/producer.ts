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

/** Hard cap on spoken text (shared by routes for the 400 boundary check). */
export const MAX_TEXT_LENGTH = Number(process.env.ASSEMBLY_VOICE_MAX_TEXT || 4000);

/** Max length for opaque trace/source strings (session/pane/pack ids, source). */
export const MAX_FIELD_LENGTH = 200;

/** Subprocess wall-clock budget for the Edge-TTS engine. */
const TTS_TIMEOUT_MS = Number(process.env.ASSEMBLY_VOICE_TTS_TIMEOUT_MS || 120_000);

/** A `pwd` safe to embed in `cd <pwd>` / `ssh … "cd <pwd> && exec bash"` copy
 *  strings: absolute-path-ish, no spaces or shell metacharacters. Returns the
 *  value if valid, else undefined (caller falls back to a trusted default). */
export function sanitizePwd(candidate?: string | null): string | undefined {
  if (typeof candidate !== "string") return undefined;
  const v = candidate.trim();
  if (!v || v.length > 512) return undefined;
  return /^[A-Za-z0-9._/~-]+$/.test(v) ? v : undefined;
}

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
  if (text.length > MAX_TEXT_LENGTH)
    throw new Error(`text exceeds ${MAX_TEXT_LENGTH} characters`);

  const store = deps.store ?? getAudioStore();
  const ledger = deps.ledger ?? getLedger();

  const { lang, persona, voice } = resolveVoice({
    persona: opts.persona,
    lang: opts.lang,
  });
  const source: VoiceSource = opts.source ?? "agent";
  const safeProjectPath = sanitizePwd(opts.projectPath);

  const root = await fs.mkdtemp(path.join(tmpDirBase(), "assembly-voice-"));
  try {
    const args = [scriptPath(), "--text", text, "--lang", lang, "--source", source];
    if (PYTHON_KNOWN_PERSONAS.has(persona)) args.push("--persona", persona);
    if (safeProjectPath) args.push("--project-path", safeProjectPath);

    try {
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
        timeout: TTS_TIMEOUT_MS,
      });
    } catch (e) {
      const err = e as NodeJS.ErrnoException & { killed?: boolean; signal?: string };
      if (err.killed || err.signal === "SIGTERM" || err.code === "ETIMEDOUT") {
        throw new Error(`TTS engine timed out after ${TTS_TIMEOUT_MS}ms`);
      }
      throw e;
    }

    const entry = await readLastEntry(root);
    const audioAbs = path.join(root, entry.audio_file);
    const bytes = await fs.readFile(audioAbs);

    const key = `${entry.id}.mp3`;
    const putResult = await store.put(key, bytes, "audio/mpeg");

    // pwd is embedded in copy-to-clipboard shell strings — only sanitized,
    // trusted values may reach it (never raw client input or the engine's cwd).
    const pwd =
      safeProjectPath ??
      sanitizePwd(process.env.ASSEMBLY_VOICE_DEFAULT_PWD) ??
      sanitizePwd(entry.pwd) ??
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
    if (safeProjectPath) record.project_path = safeProjectPath;

    await ledger.append(record);
    return record;
  } finally {
    await fs.rm(root, { recursive: true, force: true }).catch(() => {});
  }
}
