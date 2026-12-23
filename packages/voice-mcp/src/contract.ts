// Configuration, the handler surface, and the refusal used by the tools that
// are still specified rather than built.
//
// Separate from index.ts so that `handlers.ts` (which implements this surface)
// and `index.ts` (which registers it) do not import each other.

import { readFileSync } from "node:fs";

import { resolveVoiceToken, type TokenTier } from "@miadi/voice-client";

import type {
  ClosingStatusResult,
  CreateEpisodeInput,
  CreateEpisodeResult,
  EpisodeResolution,
  ListEpisodeVoicesInput,
  ListEpisodeVoicesResult,
  PlayEpisodeResult,
  PublishToEpisodeInput,
  PublishDialogueInput,
  PublishDialogueResult,
  PublishToEpisodeResult,
} from "./types.js";

/**
 * Runtime configuration, read once. Defaults are the verified live values on
 * this host rather than invented placeholders.
 */
export interface VoiceMcpConfig {
  /** Miadi server holding the voice routes. Verified live on 3335. */
  apiUrl: string;
  /**
   * The credential presented to the write-gated routes. Resolved by TIER from
   * `MIADI_API_TOKEN_WRITER` then `MIADI_API_TOKEN_READER` — the portal's two
   * names, where the name states the tier (`lib/api-tokens.ts`). The older
   * `MIADI_API_TOKEN` is deliberately not read: it was one of eight names for
   * two ideas, and holding a reader-tier value under a writer-sounding name is
   * exactly how the previous MCP server's writes came back 401 with nothing in
   * the name to explain why.
   */
  apiToken?: string;
  /** Which grade the resolved token is, so a 401 can say so. */
  tokenTier: TokenTier;
  /**
   * WHERE the credential came from — `env`, the path of the `.env` that supplied
   * it, or `none`. A server that can only say "token=none" tells an operator that
   * something is wrong and nothing about where to put the fix; saying which file
   * was read, and which files were looked at and missed, turns a dead tool into a
   * one-line repair. Never carries the value itself.
   */
  tokenSource: string;
  /**
   * The Chronicle wheel. `http://127.0.0.1:8040` is the only correct value for
   * chronicle work; `mw.tail3b11eb.ts.net` is Gaia's ceremony wheel and is
   * offline since 2026-07-29. A card registered there is lost.
   */
  wheelUrl: string;
  /** Root holding the `YYYY-MM-DD-episode-NNN-slug` folders. */
  chronicleRoot: string;
  /** Git root — one level ABOVE `chronicleRoot`. A wrong `-C` reports a clean
   *  tree for a chronicle it cannot see. */
  chronicleGitRoot: string;
  /** Node entry point for `mkepisode`. */
  mkepisodePath?: string;
  /**
   * Where `LocalAudioStore` keeps the MP3s. Offered so a caller on the same host
   * can play a file directly instead of streaming it back from the server.
   * Absent when the Blob store is the active driver.
   */
  audioRoot?: string;
}

/**
 * The `.env` files consulted when the process environment carries no token,
 * in order. A stdio MCP server inherits whatever environment its host chose to
 * hand it, and an unexpanded `${MIADI_API_TOKEN_WRITER}` in a `.mcp.json`
 * arrives as an empty string — indistinguishable, from inside, from a host that
 * never had the value. The repo's own `.env` is where the token actually lives
 * on this host, so the server reads it rather than being silently degraded to
 * reads by a config-file typo.
 */
function envFileCandidates(env: NodeJS.ProcessEnv): string[] {
  const explicit = env.MIADI_ENV_FILE?.trim();
  if (explicit) return [explicit];
  const src = env.MIADI_SRC?.trim();
  return [...(src ? [`${src}/.env`] : []), "/a/src/Miadi/.env"];
}

/**
 * Reads ONLY the two tier-named token keys out of a `.env`. Deliberately not a
 * dotenv implementation and deliberately not exported: this is a fallback for
 * one credential, not a second configuration mechanism competing with the
 * process environment. Never throws — an unreadable file is simply not a source.
 */
function tokensFromEnvFile(path: string): Record<string, string> {
  const wanted = new Set(["MIADI_API_TOKEN_WRITER", "MIADI_API_TOKEN_READER"]);
  const found: Record<string, string> = {};
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return found;
  }
  for (const line of text.split("\n")) {
    const match = /^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    const [, key, rawValue] = match;
    if (!wanted.has(key)) continue;
    const value = rawValue.trim().replace(/^["']|["']$/g, "");
    // An unexpanded placeholder is absence wearing a value's clothes.
    if (!value || value.startsWith("${")) continue;
    found[key] = value;
  }
  return found;
}

/**
 * The wheel variables, in the one order every caller reads them.
 * `MIADI_CHRONICLE_MW_URL` is the variable of record; `MW_API_URL_OVERRIDE` and
 * `MW_API_URL` are legacy fallbacks, read only when it is unset.
 */
export const MW_URL_ENV_VARS = Object.freeze([
  "MIADI_CHRONICLE_MW_URL",
  "MW_API_URL_OVERRIDE",
  "MW_API_URL",
] as const);

/** The wheel url named by the environment, or `undefined` when none is set. */
export function mwUrlFromEnv(env: NodeJS.ProcessEnv): string | undefined {
  for (const name of MW_URL_ENV_VARS) {
    const value = env[name];
    if (typeof value === "string" && value.trim() !== "") return value.trim();
  }
  return undefined;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): VoiceMcpConfig {
  const chronicleRoot =
    env.MIADI_CHRONICLE_ROOT || "/srv/miadi/episodes/miadi-chronicle";

  let token = resolveVoiceToken(env as Record<string, string | undefined>);
  let tokenSource = token.token ? "env" : "none";

  if (!token.token) {
    const looked: string[] = [];
    for (const path of envFileCandidates(env)) {
      looked.push(path);
      const fromFile = tokensFromEnvFile(path);
      if (!Object.keys(fromFile).length) continue;
      const merged = resolveVoiceToken({
        ...(env as Record<string, string | undefined>),
        ...fromFile,
      });
      if (merged.token) {
        token = merged;
        tokenSource = path;
        break;
      }
    }
    if (!token.token) tokenSource = `none (looked: ${looked.join(", ")})`;
  }

  return {
    apiUrl: env.MIADI_API_URL || "http://127.0.0.1:3335",
    apiToken: token.token ?? undefined,
    tokenTier: token.tier,
    tokenSource,
    wheelUrl: mwUrlFromEnv(env) || "http://127.0.0.1:8040",
    chronicleRoot,
    chronicleGitRoot: env.MIADI_CHRONICLE_GIT_ROOT || "/srv/miadi/episodes",
    // The installed `mkepisode` on PATH unless a host names another: a path to one
    // checkout kept running its July copy, which writes no audience (jgwill/Miadi#950).
    mkepisodePath: env.MIADI_MKEPISODE_PATH || undefined,
    audioRoot: env.ASSEMBLY_VOICE_AUDIO_DIR || "/srv/miadi/voice-audio",
  };
}

/**
 * Thrown by the tools that are specified but not yet built. It names the
 * governing specification section, so the lane that implements one is pointed at
 * its contract rather than left to infer one.
 */
export class NotImplementedError extends Error {
  constructor(
    readonly tool: string,
    readonly specSection: string,
  ) {
    super(
      `not implemented: ${tool}. The behaviour is specified in ${specSection}. ` +
        `See SPEC-LINKS.md.`,
    );
    this.name = "NotImplementedError";
  }
}

/**
 * The six capabilities, as one interface. `handlers.ts` supplies a working set
 * for four of them; the scaffold set below refuses all six. Keeping them in one
 * type makes the surface reviewable in a single glance and testable by
 * substitution.
 */
export interface VoiceMcpHandlers {
  /** 1 — Play. Resolve an episode to voice audio and return something playable. */
  playEpisode(input: { episode?: string; limit?: number }): Promise<PlayEpisodeResult>;

  /** 2 — Find the adequate episode for an agent's context. */
  resolveEpisode(input: {
    episode?: string;
    cwd?: string;
    sessionId?: string;
    messageId?: string;
  }): Promise<EpisodeResolution>;

  /** 3 — Publish voice already bound to an episode. */
  publishToEpisode(input: PublishToEpisodeInput): Promise<PublishToEpisodeResult>;

  /** 3b — Publish a dialogue: several personas in order, joined into one track (jgwill/Miadi#920). */
  publishDialogue(input: PublishDialogueInput): Promise<PublishDialogueResult>;

  /** 4 — Mint the vessel when no existing episode fits, and report its gate. */
  createEpisode(input: CreateEpisodeInput): Promise<CreateEpisodeResult>;

  /** 5 — List and search the voices bound to an episode. */
  listEpisodeVoices(input: ListEpisodeVoicesInput): Promise<ListEpisodeVoicesResult>;

  /** 6 — Re-prove the five closing stages, read-only. */
  episodeClosingStatus(input: { episode: string }): Promise<ClosingStatusResult>;
}

/** Every tool refusing and naming its contract. Kept for tests and for a
 *  deployment that wants the surface declared without any behaviour behind it. */
export function createScaffoldHandlers(): VoiceMcpHandlers {
  return {
    async playEpisode() {
      throw new NotImplementedError(
        "voice_play_episode",
        "voice-mcp.spec.md § Tool 1 · voice_play_episode, and " +
          "[voice-episode-binding spec § Playback path]",
      );
    },
    async resolveEpisode() {
      throw new NotImplementedError(
        "voice_resolve_episode",
        "voice-mcp.spec.md § Tool 2 · voice_resolve_episode, and " +
          "[voice-episode-binding spec § Discovery resolution order]",
      );
    },
    async publishToEpisode() {
      throw new NotImplementedError(
        "voice_publish_to_episode",
        "voice-mcp.spec.md § Tool 3 · voice_publish_to_episode, and " +
          "[voice-episode-binding spec § Enforcement decision table]",
      );
    },
    async publishDialogue() {
      throw new NotImplementedError("voice_publish_dialogue", "jgwill/Miadi#920");
    },
    async createEpisode() {
      throw new NotImplementedError(
        "voice_create_episode",
        "voice-mcp.spec.md § Tool 4 · voice_create_episode and " +
          "§ The closing gate is part of the tool, not after it",
      );
    },
    async listEpisodeVoices() {
      throw new NotImplementedError(
        "voice_list_episode_voices",
        "voice-mcp.spec.md § Tool 5 · voice_list_episode_voices",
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
