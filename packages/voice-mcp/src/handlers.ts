// The working handlers behind the six tools.
//
// WHAT IS IMPLEMENTED HERE, AND WHY EXACTLY THIS MUCH. Four tools —
// `voice_publish_to_episode`, `voice_play_episode`, `voice_list_episode_voices`
// and `voice_resolve_episode` — need only two things that already exist: the
// HTTP surface at `/api/voice/*` (through `@miadi/voice-client`) and the folder
// list under `MIADI_CHRONICLE_ROOT`. They are implemented.
//
// Two are not: `voice_create_episode` and `voice_episode_closing_status` mint
// and prove a chronicle vessel, which means `mkepisode`, a wheel registration
// and the five-stage closing gate. Those keep throwing `NotImplementedError`
// naming their contract, because a tool that reports a stage it did not prove is
// worse than a tool that refuses.
//
// AND THE PART DELIBERATELY LEFT UNBUILT. Resolution here consults exactly what
// it is given: an explicit reference, a caller-supplied `cwd`, or an existing
// record's binding. It does not rank those against a session origin or search
// the wheel — the ranked discovery order is owed by the voice-episode-binding
// spec (see SPEC-LINKS.md § What the missing document blocks), and inventing one
// here would make this file a second source of truth for a rule that has an
// owner. When nothing given answers, the tool says so; `episode: null` with a
// reason is a valid answer, not a failure.

import {
  VoiceApiError,
  createVoiceClient,
  episodeOf,
  episodeNodeId,
  episodeFromPath,
  type VoiceApiClient,
  type VoiceMessage,
} from "@miadi/voice-client";

import { listEpisodeFolders, matchRef } from "./chronicle.js";
import { NotImplementedError, type VoiceMcpConfig, type VoiceMcpHandlers } from "./contract.js";
import type {
  EpisodeResolution,
  EpisodeResolutionMethod,
  ListEpisodeVoicesInput,
  ListEpisodeVoicesResult,
  PlayEpisodeResult,
  PlayableVoice,
  PublishToEpisodeInput,
  PublishToEpisodeResult,
} from "./types.js";

/** How many alternatives an unresolved answer offers. Enough to choose from. */
const ALTERNATIVES_SHOWN = 5;

interface ResolveContext {
  episode?: string;
  cwd?: string;
  messageId?: string;
}

export function createHttpHandlers(
  config: VoiceMcpConfig,
  client: VoiceApiClient = createVoiceClient({
    baseUrl: config.apiUrl,
    token: config.apiToken ?? null,
    tier: config.tokenTier,
  }),
): VoiceMcpHandlers {
  /** The unresolved answer, carrying the newest episodes as alternatives. */
  async function unresolved(reason: string): Promise<EpisodeResolution> {
    const folders = await listEpisodeFolders(config.chronicleRoot);
    return {
      episode: null,
      nodeId: null,
      method: "unresolved",
      reason,
      alternatives: folders.slice(0, ALTERNATIVES_SHOWN).map((episode) => ({
        episode,
        method: "wheel-search" as EpisodeResolutionMethod,
        reason: "recent episode in the chronicle root — offered, not chosen",
      })),
    };
  }

  function resolved(
    episode: string,
    method: EpisodeResolutionMethod,
    reason: string,
    alternatives: EpisodeResolution["alternatives"] = [],
  ): EpisodeResolution {
    return { episode, nodeId: episodeNodeId(episode), method, reason, alternatives };
  }

  async function resolve(ctx: ResolveContext): Promise<EpisodeResolution> {
    const folders = await listEpisodeFolders(config.chronicleRoot);

    // 1 — What the caller said. An explicit reference that does not resolve is
    // refused rather than quietly replaced with a guess.
    if (ctx.episode?.trim()) {
      const match = matchRef(ctx.episode, folders);
      if (match.folder) {
        return resolved(match.folder, "explicit-ref", `reference "${ctx.episode}" names this folder`);
      }
      const why =
        match.candidates.length > 1
          ? `"${ctx.episode}" matches ${match.candidates.length} folders; choosing between them is not this tool's call`
          : `"${ctx.episode}" matches no folder under ${config.chronicleRoot}`;
      const answer = await unresolved(why);
      // The ambiguous candidates ARE the alternatives worth showing. When there
      // are none, the recent episodes `unresolved()` offers stay — a caller who
      // named a folder that does not exist still needs somewhere to look.
      return match.candidates.length > 0
        ? {
            ...answer,
            alternatives: match.candidates.map((episode) => ({
              episode,
              method: "explicit-ref" as EpisodeResolutionMethod,
              reason: `also matches "${ctx.episode}"`,
            })),
          }
        : answer;
    }

    // 2 — What an existing record already says about itself.
    if (ctx.messageId) {
      const record = await client.message(ctx.messageId);
      if (!record) return unresolved(`no voice record ${ctx.messageId}`);
      const reading = episodeOf(record);
      if (reading.episode) {
        return resolved(
          reading.episode,
          "voice-record-binding",
          reading.binding === "declared"
            ? `record ${ctx.messageId} declares this episode`
            : `record ${ctx.messageId} names this episode in its path`,
        );
      }
      return unresolved(`record ${ctx.messageId} carries no episode binding`);
    }

    // 3 — Where the caller is standing, when it said where that is.
    if (ctx.cwd) {
      const fromPath = episodeFromPath(ctx.cwd);
      if (fromPath && folders.includes(fromPath)) {
        return resolved(fromPath, "cwd", `working directory is inside ${fromPath}`);
      }
      return unresolved(`working directory ${ctx.cwd} is not inside an episode folder`);
    }

    return unresolved(
      "no episode reference, message id or working directory was given, and the ranked " +
        "discovery order is owed by the voice-episode-binding spec — this tool will not guess one",
    );
  }

  /** A ledger record as something playable, or the reason it is not. */
  function playable(message: VoiceMessage): PlayableVoice | { messageId: string; reason: string } {
    const url = client.audioUrl(message);
    if (!url) {
      return {
        messageId: message.id,
        reason:
          "record carries no audio_file — legal for the non-TTS integration messages, which are text-only",
      };
    }
    const reading = episodeOf(message);
    return {
      messageId: message.id,
      url,
      ...(config.audioRoot && message.audio_file
        ? { path: `${config.audioRoot.replace(/\/$/, "")}/${message.audio_file}` }
        : {}),
      contentType: "audio/mpeg",
      persona: message.persona,
      lang: message.lang,
      timestamp: message.timestamp,
      text: message.text,
      listened: message.listened,
      // The record-level binding, mapped onto the resolution vocabulary: a
      // declared binding was written with the record; a path binding was read
      // off the directory the publisher was standing in.
      binding:
        reading.binding === "declared"
          ? "voice-record-binding"
          : reading.binding === "path"
            ? "cwd"
            : "unresolved",
    };
  }

  function split(messages: readonly VoiceMessage[]): {
    voices: PlayableVoice[];
    unplayable: Array<{ messageId: string; reason: string }>;
  } {
    const voices: PlayableVoice[] = [];
    const unplayable: Array<{ messageId: string; reason: string }> = [];
    for (const m of messages) {
      const p = playable(m);
      if ("url" in p) voices.push(p);
      else unplayable.push(p);
    }
    return { voices, unplayable };
  }

  return {
    async playEpisode(input): Promise<PlayEpisodeResult> {
      const resolution = await resolve({ episode: input.episode });
      if (!resolution.episode) return { resolution, voices: [], unplayable: [] };

      const bound = await client.episodeVoices(resolution.episode);
      // Newest first: "play me what we said" means the latest, not the oldest.
      const ordered = [...bound].reverse();
      const limited = input.limit ? ordered.slice(0, input.limit) : ordered;
      const { voices, unplayable } = split(limited);
      return { resolution, voices, unplayable };
    },

    async resolveEpisode(input): Promise<EpisodeResolution> {
      return resolve({ episode: input.episode, cwd: input.cwd, messageId: input.messageId });
    },

    async publishToEpisode(input: PublishToEpisodeInput): Promise<PublishToEpisodeResult> {
      const resolution = await resolve({ episode: input.episode });

      // An episode was named and did not resolve: refuse. Publishing it unbound
      // would produce exactly the record this whole surface exists to stop
      // producing — audio nobody can address afterwards.
      if (input.episode && !resolution.episode) {
        throw new Error(
          `refusing to publish: ${resolution.reason}. ` +
            `Publish without an episode to leave the voice unbound deliberately, or name one that exists.`,
        );
      }

      let message: VoiceMessage;
      try {
        message = await client.publish({
          text: input.text,
          ...(resolution.episode ? { episode: resolution.episode } : {}),
          ...(input.persona ? { persona: input.persona } : {}),
          ...(input.lang ? { lang: input.lang } : {}),
          source: input.source ?? "agent",
          // Passed through verbatim. This package does not check it: the rule
          // is the server's, and a second opinion here would only be a second
          // thing to keep in step. The 400 it answers with names every problem
          // and carries the shape to send, so surfacing it is the useful act.
          origin: input.origin,
        });
      } catch (e) {
        // The tier failure is the one worth restating at the tool boundary: an
        // agent reading a raw 401 has no way to know which variable to set.
        if (e instanceof VoiceApiError && e.status === 401) throw new Error(e.message);
        throw e;
      }

      const p = playable(message);
      if (!("url" in p)) {
        throw new Error(
          `published ${message.id} but it has no playable audio: ${p.reason}. ` +
            `The record is in the ledger; the producer is what to look at.`,
        );
      }
      return { message, resolution, playable: p };
    },

    async listEpisodeVoices(input: ListEpisodeVoicesInput): Promise<ListEpisodeVoicesResult> {
      const resolution = await resolve({ episode: input.episode });
      if (!resolution.episode) return { resolution, total: 0, voices: [] };

      const bound = await client.episodeVoices(resolution.episode);
      const needle = input.query?.toLowerCase();
      const filtered = bound.filter((m) => {
        if (needle && !m.text.toLowerCase().includes(needle)) return false;
        if (input.persona && m.persona !== input.persona) return false;
        if (input.lang && m.lang !== input.lang) return false;
        if (input.listened !== undefined && m.listened !== input.listened) return false;
        return true;
      });

      const ordered = [...filtered].reverse();
      const limited = input.limit ? ordered.slice(0, input.limit) : ordered;
      // `total` counts the matches, not the page: a caller that asked for 10 of
      // 40 needs to know there are 40.
      return { resolution, total: filtered.length, voices: split(limited).voices };
    },

    async createEpisode() {
      throw new NotImplementedError(
        "voice_create_episode",
        "voice-mcp.spec.md § Tool 4 · voice_create_episode and " +
          "§ The closing gate is part of the tool, not after it",
      );
    },

    async episodeClosingStatus() {
      throw new NotImplementedError(
        "voice_episode_closing_status",
        "voice-mcp.spec.md § Tool 6 · voice_episode_closing_status",
      );
    },
  };
}
