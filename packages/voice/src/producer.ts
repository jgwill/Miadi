// Producer — the "publish voice" core capability. Resolves persona/lang/voice,
// shells the verbatim Edge-TTS engine (tts-generate.py) into a throwaway temp
// root, lifts the MP3 into the AudioStore and the record into the KV ledger.
// The Python engine stays free / no-API-key; we never re-implement TTS here.
import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { hostname, userInfo } from "node:os";

import { getAudioStore, tmpDirBase, type AudioStore } from "./audio-store";
import { posNum } from "./env";
import { getLedger, type VoiceLedger } from "./ledger";
import { sanitizePwd } from "./pwd";
import { resolveVoice, VOICE_MAP } from "./voice-map";
import { episodeBindingFor } from "./types";
import type { VoiceLang, VoiceMessage, VoiceSource } from "./types";
import { requireOrigin, type VoiceOriginInput } from "./origin";
import {
  OriginUnverifiedError,
  probeOriginTarget,
  type OriginProbeResult,
} from "./origin-verify";

export { sanitizePwd } from "./pwd";

const execFileAsync = promisify(execFile);

export interface ProduceOptions {
  text: string;
  persona?: string;
  lang?: VoiceLang;
  source?: VoiceSource;
  projectPath?: string;
  /**
   * The publisher's declaration of where it can be answered. **Required.**
   * Server-stamped fields (serverHost, reach, attested) are added by
   * `requireOrigin`; an absent or unanswerable declaration is refused with
   * `OriginDeclarationError` before any TTS runs.
   */
  origin: VoiceOriginInput;
  /**
   * The chronicle folder this voice belongs to, already folder-shape-validated
   * by the caller's gate (the publish route refuses a mis-shaped one with 400).
   * Stamped as a top-level `episode_binding` OUTSIDE the metadata spread, so a
   * publisher's metadata cannot override where its voice lives
   * (voice-episode-binding.spec.md § The Binding Record).
   */
  episode?: string;
  metadata?: Record<string, unknown>;
}

export interface ProduceDeps {
  ledger?: VoiceLedger;
  store?: AudioStore;
  /** Test seam for the live-inventory probe. Production uses the real one. */
  probeOrigin?: (origin: ReturnType<typeof requireOrigin>) => Promise<OriginProbeResult>;
}

/** Personas the verbatim Python engine accepts via --persona (argparse choices). */
const PYTHON_KNOWN_PERSONAS = new Set(Object.keys(VOICE_MAP.persona_to_lang));

/** Hard cap on spoken text (shared by routes for the 400 boundary check). */
export const MAX_TEXT_LENGTH = posNum(process.env.ASSEMBLY_VOICE_MAX_TEXT, 4000);

/** Max length for opaque trace/source strings (session/pane/pack ids, source). */
export const MAX_FIELD_LENGTH = 200;

/**
 * Subprocess wall-clock budget for the Edge-TTS engine. The engine renders at
 * about the speed of speech: on 2026-10-07 a 2181-character reply took 133 s
 * and the flat 120 s budget refused it, so no voice over ~1900 characters could
 * be published. The budget is now at least seven minutes and grows with the
 * text, so the longest text MAX_TEXT_LENGTH admits still fits with headroom.
 * ASSEMBLY_VOICE_TTS_TIMEOUT_MS raises the floor.
 */
const TTS_TIMEOUT_MS = posNum(process.env.ASSEMBLY_VOICE_TTS_TIMEOUT_MS, 420_000);
const TTS_MS_PER_CHAR = 150;

export function ttsBudgetMs(chars: number): number {
  return Math.max(TTS_TIMEOUT_MS, chars * TTS_MS_PER_CHAR);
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
  /** The voice that spoke. Absent from an engine older than jgwill/Miadi#1410. */
  voice?: string;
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

  // The return address is settled BEFORE the engine runs. Two reasons, in this
  // order: a voice with no way home must never reach the ledger at all, and a
  // refusal that arrives after 20 seconds of Edge-TTS has already spent the
  // thing it was meant to prevent. This is the single funnel into the ledger —
  // route, adapter and any future caller pass through here, so the gate cannot
  // be walked around by adding another door upstream.
  const origin = requireOrigin(opts.origin, hostname(), userInfo().username);

  // ...and then the server LOOKS. Requiring the field taught agents to produce a
  // value; it did not teach them to read one. `cf66ab5d` declared herdr pane
  // "wH:p2" in session "default" on this host, as this user, and no such
  // workspace has ever existed here — the card rendered a Steer button that led
  // nowhere. A declaration this process can check and does not check is a
  // rumour with a green dot next to it.
  //
  // `absent` refuses. `unprovable` publishes and says so — see origin-verify.ts
  // for why the third answer is honest rather than a hedge.
  const probe = await (deps.probeOrigin ?? probeOriginTarget)(origin);
  if (probe.state === "absent") throw new OriginUnverifiedError(probe);
  origin.verification = {
    state: probe.state,
    probe: probe.probe,
    ...(probe.observed ? { observed: probe.observed } : {}),
    ...(probe.reason ? { reason: probe.reason } : {}),
    at: probe.at,
  };
  // Earned, not claimed: only a live probe promotes the attestation.
  if (probe.state === "live") origin.attested = "server";
  // The occupant was found in the pane a restore resumed it in: answer it there.
  if (probe.followed && origin.target.multiplexer === "tmux") {
    origin.target = { ...origin.target, session: probe.followed.session, pane: probe.followed.pane };
  }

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
        timeout: ttsBudgetMs(text.length),
      });
    } catch (e) {
      const err = e as NodeJS.ErrnoException & { killed?: boolean; signal?: string };
      if (err.killed || err.signal === "SIGTERM" || err.code === "ETIMEDOUT") {
        throw new Error(`TTS engine timed out after ${ttsBudgetMs(text.length)}ms`);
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
    // The final cwd fallback is sanitized too: if it fails the safe-path gate,
    // pwd stays undefined and the card disables its cd/ssh copy buttons.
    //
    // `origin.cwd` sits second, above the engine's own `entry.pwd`, because
    // `entry.pwd` is the THROWAWAY TEMP ROOT this function just created — the
    // engine runs with `cwd: root`. That is how a card published through the MCP
    // server on 2026-08-04 offered `cd /tmp/assembly-voice-ZOvpIN`, a directory
    // deleted in the `finally` below before the listener could read the card.
    // The publisher's declared cwd is where it actually stands.
    const pwd =
      safeProjectPath ??
      sanitizePwd(origin.cwd) ??
      sanitizePwd(process.env.ASSEMBLY_VOICE_DEFAULT_PWD) ??
      sanitizePwd(entry.pwd) ??
      sanitizePwd(process.cwd());

    // `voice` and `audio_url` state what the producer made; a caller's copy of
    // either is dropped, or a passenger could point the play URL at another
    // file (jgwill/Miadi#920, review F2).
    const { voice: _v, audio_url: _u, ...passengers } = opts.metadata ?? {};
    const metadata: Record<string, unknown> = { voice: entry.voice ?? voice, ...passengers };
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

    // The return address, resolved at the top of this function. The server's own
    // hostname is stamped rather than taken from the caller, and `reach` is the
    // server's verdict on whether the declared target is answerable at all — a
    // publisher cannot talk its way into "steerable". `attested` stays
    // "self-declared" until an agent can register its pane, which is the honest
    // state and must be rendered as such.
    record.origin = origin;

    // The episode binding — top-level, stamped AFTER the metadata spread above,
    // so no caller metadata key can override it. `null` is written, not
    // omitted: absence and "this voice belongs to no episode" are different
    // facts, and the negative is recorded (voice-episode-binding.spec.md § The
    // Binding Record). `metadata.episode` keeps being written by the route for
    // now — 41 live records and every pre-#604 reader depend on it.
    record.episode_binding = episodeBindingFor(opts.episode, new Date().toISOString());

    await ledger.append(record);
    return record;
  } finally {
    await fs.rm(root, { recursive: true, force: true }).catch(() => {});
  }
}
