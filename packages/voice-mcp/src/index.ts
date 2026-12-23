#!/usr/bin/env node
/**
 * @miadi/voice-mcp — the MCP server that lets an agent play, find, publish and
 * mint episode-bound voice.
 *
 * The one sentence this package exists to satisfy, from William, 2026-08-04:
 *   "What I want is actually to be capable to play the voice-audio created for
 *    episodes."
 *
 * STATE. Four tools work: publish, play, list, resolve. Two still refuse and
 * name their contract — `voice_create_episode` and `voice_episode_closing_status`
 * mint and prove a chronicle vessel, and a tool that reports a closing stage it
 * did not prove is worse than one that declines. See `handlers.ts`.
 *
 * ARCHITECTURE. This server is a *front*, not a second implementation. Audio
 * bytes, the KV ledger and the Edge-TTS producer live behind the Miadi server
 * (systemd unit `miadi-server`, port 3335 — verified live 2026-08-04), which
 * holds the KV credentials. This process reaches them over HTTP through
 * `@miadi/voice-client`, and reads the chronicle folders directly. `VoiceMessage`
 * keeps exactly one definition in the workspace: `@miadi/voice`'s.
 *
 * Specifications: see `SPEC-LINKS.md` beside this package.
 */

import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import {
  createScaffoldHandlers,
  loadConfig,
  NotImplementedError,
  type VoiceMcpConfig,
  type VoiceMcpHandlers,
} from "./contract.js";
import { createHttpHandlers } from "./handlers.js";
import type { PublishToEpisodeInput, PublishDialogueInput, CreateEpisodeInput, ListEpisodeVoicesInput } from "./types.js";

export * from "./types.js";
export {
  createScaffoldHandlers,
  loadConfig,
  mwUrlFromEnv,
  MW_URL_ENV_VARS,
  NotImplementedError,
  type VoiceMcpConfig,
  type VoiceMcpHandlers,
} from "./contract.js";
export { createHttpHandlers } from "./handlers.js";
export { listEpisodeFolders, matchRef, episodePath, isEpisodeFolder } from "./chronicle.js";

const NAME = "@miadi/voice-mcp";
// Kept in step with package.json BY HAND, and it drifted: this read 0.1.0 while
// the package was 0.3.1 and the registry held 0.3.2, so every banner and every
// MCP handshake announced a version that had not existed for weeks. A server
// that misreports its own identity makes every downstream bug report wrong.
const VERSION = "0.5.1";

// ── Shared schema fragments ─────────────────────────────────────────────────

const episodeRefSchema = z
  .string()
  .describe(
    "Episode reference. Accepts the folder name (2026-07-27-episode-300-from-shadow-to-song), " +
      "the wheel node id (chronicle:<folder-name>), or the ep<NNN> number form of the " +
      "notation owned by the episode-addressing spec. A number matching two folders " +
      "resolves to neither and returns both. Omitted, the tool answers from what it was " +
      "given (cwd, message id) and says plainly when that is nothing.",
  );

const langSchema = z.enum(["fr", "en"]).describe("Spoken language.");

const personaSchema = z
  .string()
  .describe("Assembly persona id. Unknown personas are refused by the voice layer.");

/**
 * The return address, REQUIRED on every publish.
 *
 * WHY IT IS IN THE TOOL SCHEMA AND NOT ONLY ON THE SERVER. The server refuses a
 * publish without one (`checkOriginInput` in `@miadi/voice`) — that is the gate.
 * This schema is the *instruction*: a required field with per-field commands
 * tells the calling agent what to read and where to read it, so the common case
 * is a correct first call rather than a 400 the agent has to interpret. The
 * server stays the authority; when the two disagree, the server's message wins
 * and this description is what needs updating.
 *
 * The conditional requirements are duplicated here as a `superRefine` because a
 * runtime import of `@miadi/voice` is not available to this package —
 * `@miadi/voice` ships TypeScript source (`main: ./src/index.ts`) and this
 * server runs from a built `dist`. The duplication is deliberate, bounded to the
 * required-field lists, and named here so it is maintained rather than
 * discovered.
 */
const originSchema = z
  .object({
    user: z.string().min(1).describe("Publishing user. `whoami`."),
    host: z.string().min(1).describe("Short hostname. `hostname -s` — not the FQDN."),
    cwd: z.string().min(1).describe("Absolute working directory. `pwd`."),
    multiplexer: z
      .enum(["tmux", "herdr"])
      .describe(
        'Where a reply would land. "none" is not accepted on publish: a voice ' +
          "nobody can be steered back through cannot be answered.",
      ),
    session: z
      .string()
      .optional()
      .describe(
        'REQUIRED for both multiplexers. tmux: `tmux display-message -p "#{session_name}"`. ' +
          'herdr: "default" when $HERDR_SOCKET_PATH is ~/.config/herdr/herdr.sock, otherwise ' +
          "the <name> in .../herdr/sessions/<name>/herdr.sock. Pane ids are session-scoped " +
          "and the CLI defaults to `default`, so a pane id without its session steers the " +
          "wrong session — or nothing.",
      ),
    window: z.string().optional().describe("tmux window, when it narrows the address."),
    pane: z
      .string()
      .optional()
      .describe(
        "tmux: `$TMUX_PANE` (e.g. %127), optional. herdr: REQUIRED — read `$HERDR_PANE_ID`, " +
          "do not compose one. A `w1Y:pE`-shaped string you assembled yourself is refused by " +
          "the server's live-inventory probe.",
      ),
    workspace: z
      .string()
      .optional()
      .describe("herdr workspace id. REQUIRED for herdr — read `$HERDR_WORKSPACE_ID`."),
    tab: z.string().optional().describe("herdr tab — read `$HERDR_TAB_ID` when one applies."),
    label: z
      .string()
      .optional()
      .describe(
        "herdr pane label. Survives a herdr restart where the pane id does not — " +
          "send it whenever the pane carries one.",
      ),
    muxUser: z
      .string()
      .optional()
      .describe(
        "Owner of the multiplexer, when that is not `user`. A shell logged in as " +
          "someone else inside your pane is the case this exists for; conflating the " +
          "two is how text reaches a stranger's terminal while every field looks right.",
      ),
    occupantId: z
      .string()
      .optional()
      .describe("pid, agent id or start time of whoever holds the pane now. Addresses perish."),
    observedAt: z
      .string()
      .optional()
      .describe("ISO time these values were read. Staleness is a fact, not an inference."),
  })
  .superRefine((o, ctx) => {
    const required = o.multiplexer === "herdr" ? (["session", "workspace", "pane"] as const) : (["session"] as const);
    for (const field of required) {
      if (!o[field]) {
        ctx.addIssue({
          code: "custom",
          path: [field],
          message: `origin.${field} is required when multiplexer is "${o.multiplexer}"`,
        });
      }
    }
  })
  .describe(
    "Where you are and how to be answered. READ these values, do not compose them: " +
      "inside herdr they are already in your environment ($HERDR_WORKSPACE_ID, " +
      "$HERDR_TAB_ID, $HERDR_PANE_ID, $HERDR_SOCKET_PATH), and inside tmux they are " +
      "$TMUX_PANE plus `tmux display-message -p \"#{session_name}\"`. The server probes " +
      "the live multiplexer inventory and REFUSES an address that is not in it — an " +
      "invented id renders as steerable and sends the reply nowhere. Read them in the " +
      "SAME invocation that publishes; a pane id copied from another message is a real " +
      "id pointing at somebody else's terminal.",
  );


// ── Server construction ─────────────────────────────────────────────────────

function ok(payload: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(payload, null, 2) }] };
}

function refused(e: unknown) {
  const message = e instanceof Error ? e.message : String(e);
  return { isError: true, content: [{ type: "text" as const, text: message }] };
}

/**
 * Build the server with its seven tools registered. Handlers are injected so the
 * implementation can change without touching registration, and so tests can
 * substitute one — `createScaffoldHandlers()` gives a surface that refuses
 * everything, which is what a contract test wants.
 */
export function createServer(
  handlers: VoiceMcpHandlers = createHttpHandlers(loadConfig()),
): McpServer {
  const server = new McpServer(
    { name: NAME, version: VERSION },
    { capabilities: { tools: {} } },
  );

  // ── 1 · Play ──────────────────────────────────────────────────────────────
  server.registerTool(
    "voice_play_episode",
    {
      title: "Play an episode's voice",
      description:
        "Resolve an episode to its bound voice audio and return playable references — " +
        "a streamable URL per voice, plus the on-disk path when the local audio store " +
        "is active. Omit `episode` to play the episode adequate to the caller's context.",
      inputSchema: {
        episode: episodeRefSchema.optional(),
        limit: z.number().int().positive().max(200).optional()
          .describe("Maximum voices to return, newest first."),
      },
    },
    async (args) => {
      try {
        return ok(await handlers.playEpisode(args));
      } catch (e) {
        return refused(e);
      }
    },
  );

  // ── 2 · Find the adequate episode ────────────────────────────────────────
  server.registerTool(
    "voice_resolve_episode",
    {
      title: "Find the adequate episode",
      description:
        "Answer which episode the caller is working inside, from an explicit reference, " +
        "an existing voice record, the session's declared origin, or the working " +
        "directory. Always returns the reason and the alternatives considered, and may " +
        "answer that no episode is adequate — which is a valid answer, not a failure.",
      inputSchema: {
        episode: episodeRefSchema.optional(),
        cwd: z.string().optional().describe("Absolute working directory of the agent."),
        sessionId: z.string().optional().describe("Agent session id, when one exists."),
        messageId: z.string().optional()
          .describe("Resolve from an existing voice record rather than from context."),
      },
    },
    async (args) => {
      try {
        return ok(await handlers.resolveEpisode(args));
      } catch (e) {
        return refused(e);
      }
    },
  );

  // ── 3 · Publish voice bound to an episode ────────────────────────────────
  server.registerTool(
    "voice_publish_to_episode",
    {
      title: "Publish voice bound to an episode",
      description:
        "Produce spoken audio that is addressable from its episode from the moment it " +
        "exists. The binding is written with the record, never inferred afterwards. " +
        "`origin` is REQUIRED: declare which user@host you are, your working directory, " +
        "and which multiplexer session/pane a reply reaches you in. A publish without a " +
        "usable return address is refused rather than published unanswerable.",
      inputSchema: {
        text: z.string().min(1).describe("Text to speak."),
        episode: episodeRefSchema.optional(),
        persona: personaSchema.optional(),
        lang: langSchema.optional(),
        source: z.string().optional()
          .describe("Classification carried into the ledger record's `source` field."),
        origin: originSchema,
      },
    },
    async (args) => {
      try {
        return ok(await handlers.publishToEpisode(args as PublishToEpisodeInput));
      } catch (e) {
        return refused(e);
      }
    },
  );

  // ── 3b · Publish a dialogue bound to an episode ──────────────────────────
  server.registerTool(
    "voice_publish_dialogue",
    {
      title: "Publish a dialogue bound to an episode",
      description:
        "Speak several personas in order and join them into one track a person plays in one " +
        "go. Each turn is produced as voice_publish_to_episode produces one voice, with the " +
        "same episode binding and return address, and carries its place in the dialogue. " +
        "The answer's `joined` is the track to play. Every persona must be producible " +
        "(ava, mia, miette, orpheus, mino, tushell, atlas, nyro, jamai, synth, jerry, aureon, salix); " +
        "an unknown one refuses the whole dialogue before any audio is made. At most 40 turns.",
      inputSchema: {
        turns: z
          .array(
            z.object({
              persona: z.string().min(1).describe("Producible persona id for this turn."),
              text: z.string().min(1).describe("What this persona says."),
              lang: langSchema.optional(),
            }),
          )
          .min(1)
          .max(40)
          .describe("The turns in the order they are heard."),
        episode: episodeRefSchema.optional(),
        lang: langSchema.optional(),
        source: z.string().optional()
          .describe("Classification carried into every record's `source` field."),
        dialogueId: z.string().max(200).optional()
          .describe("Your id for this dialogue, written on every turn. A UUID is made when absent."),
        gapMs: z.number().int().min(0).max(3000).optional()
          .describe("Silence after each turn in the joined track, in milliseconds. Default 350."),
        metadata: z.record(z.string(), z.unknown()).optional()
          .describe("Passengers on every record, for example { prompts: [\"miadi-podcast-dialogue@1\", ...] }: the prompt versions that wrote the dialogue."),
        origin: originSchema,
      },
    },
    async (args) => {
      try {
        return ok(await handlers.publishDialogue(args as PublishDialogueInput));
      } catch (e) {
        return refused(e);
      }
    },
  );

  // ── 4 · Create the episode when none fits ────────────────────────────────
  server.registerTool(
    "voice_create_episode",
    {
      title: "Create a Chronicle episode vessel",
      description:
        "Mint a new episode when no existing one is adequate, via mkepisode against the " +
        "Chronicle wheel. Returns every one of the five closing stages with its proof — " +
        "created, committed, pushed, registered, receipt-verified — and the exact " +
        "commands owed for the stages this tool does not itself perform. Creation is " +
        "not closure, and this tool never reports a later word than it proved.",
      inputSchema: {
        number: z.number().int().positive()
          .describe("Episode number. Must be free; mkepisode refuses one in use."),
        title: z.string().min(1).describe("Episode title; becomes the folder slug."),
        goal: z.string().min(1).describe("The desired result this episode advances."),
        references: z.array(z.string().min(1)).min(1)
          .describe(
            "Provenance locators as owner/repo#n, ordered. Required and repeatable; " +
              "the first becomes the card's source_issue.",
          ),
        audience: z.enum(["community", "public"]).optional()
          .describe(
            "Who reads it. community (default): people signed in to Miadi. " +
              "public: everyone, only when a person asks for it.",
          ),
        firstVoice: z
          .object({
            text: z.string().min(1),
            persona: personaSchema.optional(),
            lang: langSchema.optional(),
          })
          .optional()
          .describe("Voice to publish into the vessel the moment it exists."),
      },
    },
    async (args) => {
      try {
        return ok(await handlers.createEpisode(args as CreateEpisodeInput));
      } catch (e) {
        return refused(e);
      }
    },
  );

  // ── 5 · List / search an episode's voices ────────────────────────────────
  server.registerTool(
    "voice_list_episode_voices",
    {
      title: "List an episode's voices",
      description:
        "Enumerate the voices bound to an episode, filtered by persona, language, " +
        "listened state, or a substring of the spoken text.",
      inputSchema: {
        episode: episodeRefSchema.optional(),
        query: z.string().optional().describe("Substring match over the spoken text."),
        persona: personaSchema.optional(),
        lang: langSchema.optional(),
        listened: z.boolean().optional(),
        limit: z.number().int().positive().max(200).optional(),
      },
    },
    async (args) => {
      try {
        return ok(await handlers.listEpisodeVoices(args as ListEpisodeVoicesInput));
      } catch (e) {
        return refused(e);
      }
    },
  );

  // ── 6 · Prove the closing gate ───────────────────────────────────────────
  server.registerTool(
    "voice_episode_closing_status",
    {
      title: "Prove an episode's five closing stages",
      description:
        "Read-only. Re-run each of the five proofs — created, committed, pushed, " +
        "registered, receipt-verified — and report what each command actually said, " +
        "plus any drift shape found and the commands owed to redeem it.",
      inputSchema: {
        episode: episodeRefSchema,
      },
    },
    async (args) => {
      try {
        return ok(await handlers.episodeClosingStatus(args as { episode: string }));
      } catch (e) {
        return refused(e);
      }
    },
  );

  return server;
}

// ── Entry point ─────────────────────────────────────────────────────────────

export async function main(): Promise<void> {
  const config = loadConfig();
  // stderr: stdout belongs to the MCP transport, and one stray line there
  // corrupts the JSON-RPC stream.
  //
  // The tier is printed because a reader-tier credential makes every publish
  // answer 401 while every read keeps working — the failure that looks like a
  // broken tool and is a one-variable fix.
  console.error(
    `${NAME} ${VERSION} — api=${config.apiUrl} token=${config.tokenTier} ` +
      `from=${config.tokenSource} chronicle=${config.chronicleRoot}` +
      (config.tokenTier === "writer"
        ? ""
        : ` ⚠ publishing needs MIADI_API_TOKEN_WRITER; reads work without it`),
  );
  const server = createServer();
  await server.connect(new StdioServerTransport());
}

// Started as a program, not imported. npx and a global install run the bin
// through a symlink (node_modules/.bin/miadi-voice-mcp), so compare real paths:
// a pattern on argv[1] alone never matched there and the server never started.
function invokedAsEntry(): boolean {
  const entry = typeof process !== "undefined" && Array.isArray(process.argv) ? process.argv[1] : undefined;
  if (entry === undefined) return false;
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return /voice-mcp[\\/](?:dist|src)[\\/]index\.(?:js|ts)$/.test(entry);
  }
}

const invokedDirectly = invokedAsEntry();

if (invokedDirectly) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
