// The working handlers behind the six tools.
//
// WHAT IS IMPLEMENTED HERE, AND WHY EXACTLY THIS MUCH. Four tools —
// `voice_publish_to_episode`, `voice_play_episode`, `voice_list_episode_voices`
// and `voice_resolve_episode` — need only two things that already exist: the
// HTTP surface at `/api/voice/*` (through `@miadi/voice-client`) and the folder
// list under `MIADI_CHRONICLE_ROOT`. They are implemented.
//
// The remaining two — `voice_create_episode` and `voice_episode_closing_status`
// — mint and prove a chronicle vessel: `mkepisode`, the wheel registration, and
// the five-stage closing gate, implemented in `closing.ts` (2026-08-12, ep320).
// The gate is part of the tool, not after it: every stage is proven by running
// its probe and reporting what the command actually said, `owed` is a
// first-class state, and stages 2/3 (commit, push) stay the human's — the tool
// emits their exact commands and never runs them.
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
  episodeFolderOf,
  episodeFromPath,
  type VoiceApiClient,
  type VoiceMessage,
  type VoiceOriginInput,
} from "@miadi/voice-client";

import { isEpisodeFolder, listEpisodeFolders, matchRef } from "./chronicle.js";
import { mintEpisode, numberIsFree, proveClosing, refusePoisonedWheel } from "./closing.js";
import type { VoiceMcpConfig, VoiceMcpHandlers } from "./contract.js";
import type {
  ClosingStatusResult,
  CreateEpisodeInput,
  CreateEpisodeResult,
  EpisodeResolution,
  EpisodeResolutionMethod,
  ListEpisodeVoicesInput,
  ListEpisodeVoicesResult,
  PlayEpisodeResult,
  PlayableVoice,
  PublishToEpisodeInput,
  PublishToEpisodeResult,
  PublishDialogueInput,
  PublishDialogueResult,
} from "./types.js";

/** How many alternatives an unresolved answer offers. Enough to choose from. */
const ALTERNATIVES_SHOWN = 5;

interface ResolveContext {
  episode?: string;
  cwd?: string;
  messageId?: string;
}


/**
 * The one part of an address a reboot does not change. This server runs in the
 * caller's pane, so when the origin names that pane it reads the Claude session
 * id from its own environment instead of asking the agent to type it. The voice
 * layer follows that id on the binding line when the pane id has perished in a
 * restart (@miadi/voice origin-verify, 2026-10-07). Nothing else is added or checked.
 */
export function withOccupant(
  origin: VoiceOriginInput,
  env: Record<string, string | undefined> = process.env,
): VoiceOriginInput {
  const id = env.CLAUDE_CODE_SESSION_ID;
  if (!origin || origin.occupantId || !id || origin.multiplexer !== "tmux" || !origin.pane) return origin;
  if (origin.pane !== env.TMUX_PANE) return origin;
  return { ...origin, occupantId: id };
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

  const api: VoiceMcpHandlers = {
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
          origin: withOccupant(input.origin),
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

    async publishDialogue(input: PublishDialogueInput): Promise<PublishDialogueResult> {
      const resolution = await resolve({ episode: input.episode });
      if (input.episode && !resolution.episode) {
        throw new Error(
          `refusing to publish: ${resolution.reason}. ` +
            `Publish without an episode to leave the dialogue unbound deliberately, or name one that exists.`,
        );
      }

      let res;
      try {
        res = await client.publishDialogue({
          turns: input.turns,
          ...(resolution.episode ? { episode: resolution.episode } : {}),
          ...(input.lang ? { lang: input.lang } : {}),
          ...(input.dialogueId ? { dialogue_id: input.dialogueId } : {}),
          ...(input.gapMs !== undefined ? { gap_ms: input.gapMs } : {}),
          ...(input.metadata ? { metadata: input.metadata } : {}),
          source: input.source ?? "agent",
          origin: withOccupant(input.origin),
        });
      } catch (e) {
        if (e instanceof VoiceApiError && e.status === 401) throw new Error(e.message);
        throw e;
      }

      const joined = playable(res.joined);
      if (!("url" in joined)) {
        throw new Error(
          `dialogue ${res.dialogue.id} was produced but its joined track ${res.joined.id} has no playable audio: ${joined.reason}.`,
        );
      }
      const turns = res.turns.map(playable).filter((p): p is PlayableVoice => "url" in p);
      return { dialogue: res.dialogue, resolution, joined, turns };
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

    async createEpisode(input: CreateEpisodeInput): Promise<CreateEpisodeResult> {
      refusePoisonedWheel(config.wheelUrl);
      if (!Number.isInteger(input.number) || input.number <= 0) {
        throw new Error(`number must be a positive integer, got ${input.number}`);
      }
      if (!input.title?.trim()) throw new Error("title is required — it becomes the folder slug");
      if (!input.goal?.trim()) {
        throw new Error("goal is required — the desired result this episode advances");
      }
      if (!input.references?.length) {
        throw new Error(
          "at least one owner/repo#n reference is required — it is the provenance " +
            "anchor, and the first becomes the card's source_issue",
        );
      }

      // Free over local ∪ origin/main, never the local root alone
      // ([episode-addressing spec § Number Allocation]).
      const allocation = await numberIsFree(config, input.number);
      if (!allocation.free) throw new Error(`refusing to mint: ${allocation.observed}`);

      const mint = await mintEpisode(config, input);
      const report = await proveClosing(config, mint.folder);

      const result: CreateEpisodeResult = {
        episode: mint.folder,
        nodeId: episodeNodeId(mint.folder),
        path: mint.vesselPath,
        audience: input.audience ?? "community",
        closing: report.closing,
        owedActions: report.owedActions,
      };

      // The first voice publishes like any other voice — same return-address
      // contract, no shortcut. It makes the episode audible at birth. Note the
      // spec's caution: a large first voice into an unpushed vessel narrows the
      // room to rename if another host takes the number first.
      if (input.firstVoice) {
        result.firstVoice = await api.publishToEpisode({
          text: input.firstVoice.text,
          episode: mint.folder,
          ...(input.firstVoice.persona ? { persona: input.firstVoice.persona } : {}),
          ...(input.firstVoice.lang ? { lang: input.firstVoice.lang } : {}),
          source: "episode-first-voice",
          origin: withOccupant(input.firstVoice.origin),
        });
      }
      return result;
    },

    async episodeClosingStatus(input: { episode: string }): Promise<ClosingStatusResult> {
      if (!input.episode?.trim()) {
        throw new Error("episode is required: the folder name, chronicle:<folder>, or ep<NNN>");
      }
      const folders = await listEpisodeFolders(config.chronicleRoot);
      const match = matchRef(input.episode, folders);
      let folder = match.folder;

      if (!folder && match.candidates.length > 1) {
        throw new Error(
          `"${input.episode}" matches ${match.candidates.length} folders ` +
            `(${match.candidates.join(", ")}) — it resolves to neither; choosing is not this tool's call`,
        );
      }
      // A well-formed folder name absent on disk is a valid subject, not an
      // error: the wheel may still hold its card, and that is GHOST-NODE drift
      // this tool exists to report.
      if (!folder) {
        const bare = episodeFolderOf(input.episode.trim());
        if (isEpisodeFolder(bare)) folder = bare;
      }
      if (!folder) {
        throw new Error(
          `"${input.episode}" matches no folder under ${config.chronicleRoot} and is not ` +
            `a well-formed episode reference (folder name, chronicle:<folder>, or ep<NNN>)`,
        );
      }

      const report = await proveClosing(config, folder);
      return {
        episode: folder,
        closing: report.closing,
        drift: report.drift,
        owedActions: report.owedActions,
      };
    },
  };
  return api;
}
