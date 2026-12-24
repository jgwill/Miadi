// Space-04 channel adapter (#457). Accepts `miadi.plan.audio_review.requested`,
// produces persona audio via the voice producer, returns a channel-agnostic
// delivery manifest, and emits `assembly.voice.ready` on Redis Streams +
// PubSub. Assembly-Voice specifics stay behind the ChannelAdapter contract so
// Telegram/other channels remain swappable. A dry-run path produces a manifest
// with no live TTS or network.
import { Redis } from "@upstash/redis";
import { produce as defaultProduce, type ProduceOptions } from "./producer";
import { checkOriginInput, type VoiceOriginInput } from "./origin";
import { resolveVoice } from "./voice-map";
import type { VoiceLang, VoiceMessage } from "./types";

export const AUDIO_REVIEW_REQUESTED = "miadi.plan.audio_review.requested";
export const ASSEMBLY_VOICE_READY = "assembly.voice.ready";

const STREAM_KEY = process.env.ASSEMBLY_VOICE_STREAM_KEY || "assembly:voice:events";
const PUBSUB_CHANNEL =
  process.env.ASSEMBLY_VOICE_PUBSUB_CHANNEL || "assembly-voice-events";

/** The inbound section-pack event. */
export interface AudioReviewRequest {
  type?: typeof AUDIO_REVIEW_REQUESTED;
  text: string;
  persona?: string;
  lang?: VoiceLang;
  /** delivery target (channel-specific address; opaque to the core runtime) */
  target?: string;
  source_session_id?: string;
  plan_pane_id?: string;
  review_pack_id?: string;
  project_path?: string;
  metadata?: Record<string, unknown>;
  /**
   * The requester's return address. **Required for a live delivery** — the
   * producer refuses a voice nobody can be steered back through, and this
   * adapter has no standing to invent one on the requester's behalf. A dry run
   * needs none: it produces no record.
   *
   * `plan_pane_id` is deliberately NOT promoted into this: a pane id with no
   * session and no multiplexer name is an address that resolves to whatever
   * `default` happens to be, which is how a reply reaches a stranger.
   */
  origin?: VoiceOriginInput;
}

export interface DeliveryReference {
  kind: "audio" | "message";
  url?: string;
  ref?: string;
}

/** Channel-agnostic delivery result. Channel specifics live under a namespaced
 *  field (here `assembly_voice`) so other channels can add their own. */
export interface DeliveryManifest {
  channel: string;
  ok: boolean;
  dry_run: boolean;
  delivered_at: string;
  source_session_id?: string;
  plan_pane_id?: string;
  review_pack_id?: string;
  target?: string;
  references: DeliveryReference[];
  assembly_voice?: {
    message_id?: string;
    audio_file?: string | null;
    audio_url?: string;
    persona: string;
    lang: VoiceLang;
    voice: string;
    event_id?: string;
    ready_event: typeof ASSEMBLY_VOICE_READY;
  };
  error?: string;
}

/** Any delivery channel behind the #457 boundary. */
export interface ChannelAdapter {
  readonly channel: string;
  deliver(
    req: AudioReviewRequest,
    opts?: { dryRun?: boolean },
  ): Promise<DeliveryManifest>;
}

export interface AssemblyVoiceAdapterDeps {
  produce?: (opts: ProduceOptions) => Promise<VoiceMessage>;
  redis?: Redis | null;
  /** Force dry-run for every delivery (offline mode). */
  dryRun?: boolean;
  nowIso?: () => string;
}

export class AssemblyVoiceAdapter implements ChannelAdapter {
  readonly channel = "assembly-voice";
  private produce: (opts: ProduceOptions) => Promise<VoiceMessage>;
  private redis: Redis | null;
  private forceDry: boolean;
  private nowIso: () => string;

  constructor(deps: AssemblyVoiceAdapterDeps = {}) {
    this.produce = deps.produce ?? defaultProduce;
    this.forceDry = deps.dryRun ?? false;
    this.nowIso = deps.nowIso ?? (() => new Date().toISOString());
    if (deps.redis !== undefined) {
      this.redis = deps.redis;
    } else if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) {
      this.redis = new Redis({
        url: process.env.KV_REST_API_URL,
        token: process.env.KV_REST_API_TOKEN,
      });
    } else {
      this.redis = null;
    }
  }

  async deliver(
    req: AudioReviewRequest,
    opts: { dryRun?: boolean } = {},
  ): Promise<DeliveryManifest> {
    const dryRun = this.forceDry || opts.dryRun === true;
    const base = {
      channel: this.channel,
      delivered_at: this.nowIso(),
      source_session_id: req.source_session_id,
      plan_pane_id: req.plan_pane_id,
      review_pack_id: req.review_pack_id,
      target: req.target,
    };

    if (!req.text || !req.text.trim()) {
      return { ...base, ok: false, dry_run: dryRun, references: [], error: "text is required" };
    }

    // Dry-run: resolve voice metadata only; no TTS, no storage, no network.
    if (dryRun) {
      const { lang, persona, voice } = resolveVoice({ persona: req.persona, lang: req.lang });
      return {
        ...base,
        ok: true,
        dry_run: true,
        references: [{ kind: "audio", ref: `(dry-run) ${voice}` }],
        assembly_voice: {
          persona,
          lang,
          voice,
          ready_event: ASSEMBLY_VOICE_READY,
        },
      };
    }

    // Live delivery writes a record, so it owes a return address like every
    // other publisher. Checked here rather than left to `produce()` so the
    // answer is a delivery manifest with the reason in it, not an exception
    // crossing a channel boundary that promises manifests.
    const originProblems = checkOriginInput(req.origin);
    if (originProblems.length > 0) {
      return {
        ...base,
        ok: false,
        dry_run: false,
        references: [],
        error: `refusing to deliver: no usable return address. ${originProblems.join("; ")}`,
      };
    }

    // Live: produce audio → ledger, then emit the ready event.
    try {
      const message = await this.produce({
        text: req.text,
        persona: req.persona,
        lang: req.lang,
        source: "assembly-voice",
        projectPath: req.project_path,
        origin: req.origin as VoiceOriginInput,
        metadata: {
          ...(req.metadata ?? {}),
          source_session_id: req.source_session_id,
          plan_pane_id: req.plan_pane_id,
          review_pack_id: req.review_pack_id,
        },
      });

      const audioUrl = message.metadata?.audio_url as string | undefined;
      const resolved = resolveVoice({ persona: message.persona, lang: message.lang });
      const { lang, persona } = resolved;
      // The voice that spoke, which is another than the persona's when it speaks on the host.
      const voice = typeof message.metadata?.voice === "string" ? message.metadata.voice : resolved.voice;

      const eventId = await this.emitReady(req, message, audioUrl);

      const references: DeliveryReference[] = [
        {
          kind: "audio",
          ref: message.audio_file ?? undefined,
          url: audioUrl ?? (message.audio_file ? `/api/voice/audio/${message.audio_file}` : undefined),
        },
        { kind: "message", ref: message.id },
      ];

      return {
        ...base,
        ok: true,
        dry_run: false,
        references,
        assembly_voice: {
          message_id: message.id,
          audio_file: message.audio_file,
          audio_url: audioUrl,
          persona,
          lang,
          voice,
          event_id: eventId,
          ready_event: ASSEMBLY_VOICE_READY,
        },
      };
    } catch (e) {
      return {
        ...base,
        ok: false,
        dry_run: false,
        references: [],
        error: e instanceof Error ? e.message : "delivery failed",
      };
    }
  }

  /** Emit exactly one `assembly.voice.ready` to Redis Streams + PubSub.
   *  Returns the stream entry id (traceability handle), or undefined if no
   *  Redis is configured. */
  private async emitReady(
    req: AudioReviewRequest,
    message: VoiceMessage,
    audioUrl: string | undefined,
  ): Promise<string | undefined> {
    if (!this.redis) return undefined;
    const payload = {
      type: ASSEMBLY_VOICE_READY,
      message_id: message.id,
      audio_file: message.audio_file ?? "",
      audio_url: audioUrl ?? "",
      persona: message.persona,
      lang: message.lang,
      text_preview: message.text.slice(0, 160),
      source_session_id: req.source_session_id ?? "",
      plan_pane_id: req.plan_pane_id ?? "",
      review_pack_id: req.review_pack_id ?? "",
      target: req.target ?? "",
      delivered_at: this.nowIso(),
    };
    // Stream: field values must be strings.
    const fields: Record<string, string> = {};
    for (const [k, v] of Object.entries(payload)) fields[k] = String(v);
    const eventId = await this.redis.xadd(STREAM_KEY, "*", fields);
    await this.redis.publish(PUBSUB_CHANNEL, JSON.stringify(payload));
    return typeof eventId === "string" ? eventId : undefined;
  }
}

/** Default live adapter (KV from env). */
export function getAssemblyVoiceAdapter(
  deps?: AssemblyVoiceAdapterDeps,
): AssemblyVoiceAdapter {
  return new AssemblyVoiceAdapter(deps);
}
