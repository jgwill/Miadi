#!/usr/bin/env node
/**
 * inquiry-weave-mcp — inquiry threads and the Chronicle relations/actions
 * around them.
 *
 * Feeds on the token-free HTTP surface (`/api/inquiry`, Etuaptmumk-RSM#259):
 * no GitHub token exists in this process, by construction — the anonymity is
 * inherited from the API, not promised by the tool. The third tool answers
 * with the relationship this package exists for: an inquiry thread joined to
 * the episode/artefact identities woven to its issue.
 *
 * Env:
 *   MIADI_INQUIRY_API_BASE   required — e.g. http://localhost:3000 or the
 *                            deployed app origin. No default is invented.
 *   MIADI_CHRONICLE_ROOT     optional — enables inquiry_weave_kin and the
 *                            Chronicle ATTENTION tools.
 *   MIADI_CHRONICLE_MW_URL   optional — the one Chronicle wheel; without it
 *                            an answer remains file-first and reports pending.
 *
 * Zero new dependencies: raw newline-delimited JSON-RPC over stdio.
 */

import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import {
  answerChronicleAttention,
  getChronicleAttention,
  listChronicleAttention,
} from "./attention.js";

const API_BASE = (process.env.MIADI_INQUIRY_API_BASE || "").replace(/\/$/, "");
const CHRONICLE_ROOT = process.env.MIADI_CHRONICLE_ROOT || "";

type Json = Record<string, unknown>;

function chronicleRoot(): string {
  if (!CHRONICLE_ROOT) {
    throw new Error(
      "MIADI_CHRONICLE_ROOT is not set — Chronicle attention identity cannot be resolved without its vessel root.",
    );
  }
  return CHRONICLE_ROOT;
}

function chronicleWheelUrl(): string {
  return (
    process.env.MW_API_URL_OVERRIDE ||
    process.env.MW_API_URL ||
    process.env.MIADI_CHRONICLE_MW_URL ||
    ""
  );
}

async function apiGet(path: string): Promise<unknown> {
  if (!API_BASE) {
    throw new Error(
      "MIADI_INQUIRY_API_BASE is not set — point it at the app that serves /api/inquiry (local or deployed). No default is invented.",
    );
  }
  const res = await fetch(`${API_BASE}${path}`, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`GET ${path} answered ${res.status}`);
  return res.json();
}

/** The weave join: which episodes/artefacts are woven to this issue number.
 *  Reads inquiry/<artefact>/.weave.yaml files under the chronicle root —
 *  string-scan for the issue ref, honest about being a scan. */
function weaveKin(issueId: number): Json {
  if (!CHRONICLE_ROOT || !existsSync(CHRONICLE_ROOT)) {
    return {
      available: false,
      reason: "MIADI_CHRONICLE_ROOT not set or absent — the kin join needs the chronicle on disk",
    };
  }
  const kin: Json[] = [];
  const needle = `#${issueId}`;
  for (const ep of readdirSync(CHRONICLE_ROOT)) {
    const inq = join(CHRONICLE_ROOT, ep, "inquiry");
    if (!existsSync(inq)) continue;
    for (const art of readdirSync(inq)) {
      const wy = join(inq, art, ".weave.yaml");
      if (!existsSync(wy)) continue;
      try {
        const text = readFileSync(wy, "utf8");
        if (text.includes(needle)) {
          kin.push({ episode: ep, artefact: art, weave: wy });
        }
      } catch {
        /* unreadable weave files are skipped, not invented */
      }
    }
  }
  return { available: true, issueId, kin, method: "string-scan of .weave.yaml under MIADI_CHRONICLE_ROOT" };
}

const TOOLS = [
  {
    name: "inquiry_list_threads",
    description:
      "List inquiry threads (GitHub issues rendered by the token-free /api/inquiry surface). Anonymous by construction.",
    inputSchema: {
      type: "object",
      properties: { state: { type: "string", enum: ["open", "closed", "all"] } },
    },
  },
  {
    name: "inquiry_get_thread",
    description: "Get one inquiry thread with its full comment list, by issue number.",
    inputSchema: {
      type: "object",
      properties: { issueId: { type: "number" } },
      required: ["issueId"],
    },
  },
  {
    name: "inquiry_weave_kin",
    description:
      "The relationship this package exists for: the episodes and artefacts woven to an issue — the thread's kin in the chronicle.",
    inputSchema: {
      type: "object",
      properties: { issueId: { type: "number" } },
      required: ["issueId"],
    },
  },
  {
    name: "chronicle_attention_list",
    description:
      "Pull what needs human attention from attention.json stores, newest first. Optionally scope to one episode or include answered history.",
    inputSchema: {
      type: "object",
      properties: {
        episode: { type: "string", description: "Episode number, epNNN, or folder name." },
        state: { type: "string", enum: ["open", "answered", "all"], default: "open" },
      },
    },
  },
  {
    name: "chronicle_attention_get",
    description:
      "Pull one attention item with its question, unlock, state, and safe excerpts from its episode-local depth references.",
    inputSchema: {
      type: "object",
      properties: {
        episode: { type: "string", description: "Episode number, epNNN, or folder name." },
        id: { type: "string", description: "Stable attention item id." },
      },
      required: ["episode", "id"],
    },
  },
  {
    name: "chronicle_attention_answer",
    description:
      "Record the human's explicit answer to one open attention item. Atomically updates the episode, projects to the Chronicle wheel, and reports pending honestly.",
    inputSchema: {
      type: "object",
      properties: {
        episode: { type: "string", description: "Episode number, epNNN, or folder name." },
        id: { type: "string", description: "Stable attention item id." },
        answer: { type: "string", minLength: 1, maxLength: 10000 },
      },
      required: ["episode", "id", "answer"],
    },
  },
];

async function callTool(name: string, args: Json): Promise<unknown> {
  switch (name) {
    case "inquiry_list_threads": {
      const state = typeof args.state === "string" ? `?state=${args.state}` : "";
      return apiGet(`/api/inquiry${state}`);
    }
    case "inquiry_get_thread":
      return apiGet(`/api/inquiry/${Number(args.issueId)}`);
    case "inquiry_weave_kin":
      return weaveKin(Number(args.issueId));
    case "chronicle_attention_list": {
      const state = args.state === "answered" || args.state === "all" ? args.state : "open";
      const episode = typeof args.episode === "string" && args.episode.trim()
        ? args.episode.trim()
        : undefined;
      const items = await listChronicleAttention(chronicleRoot(), { episode, state });
      return { count: items.length, items };
    }
    case "chronicle_attention_get": {
      const episode = typeof args.episode === "string" ? args.episode.trim() : "";
      const id = typeof args.id === "string" ? args.id.trim() : "";
      if (!episode || !id) throw new Error("episode and id are required");
      return getChronicleAttention(chronicleRoot(), episode, id, { includeContext: true });
    }
    case "chronicle_attention_answer": {
      const episode = typeof args.episode === "string" ? args.episode.trim() : "";
      const id = typeof args.id === "string" ? args.id.trim() : "";
      const answer = typeof args.answer === "string" ? args.answer : "";
      if (!episode || !id || !answer.trim()) throw new Error("episode, id, and a non-empty answer are required");
      return answerChronicleAttention(chronicleRoot(), episode, id, answer, {
        expectedState: "open",
        mwUrl: chronicleWheelUrl(),
      });
    }
    default:
      throw new Error(`unknown tool "${name}"`);
  }
}

function reply(id: unknown, result: unknown): void {
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\n");
}
function replyError(id: unknown, message: string): void {
  process.stdout.write(
    JSON.stringify({ jsonrpc: "2.0", id, error: { code: -32000, message } }) + "\n",
  );
}

const rl = createInterface({ input: process.stdin });
rl.on("line", (line) => {
  void (async () => {
    if (!line.trim()) return;
    let msg: Json;
    try {
      msg = JSON.parse(line);
    } catch {
      return;
    }
    const { id, method, params } = msg as { id?: unknown; method?: string; params?: Json };
    if (id === undefined && method?.startsWith("notifications/")) return;
    switch (method) {
      case "initialize":
        reply(id, {
          protocolVersion:
            ((params as Json | undefined)?.protocolVersion as string) || "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "inquiry-weave-mcp", version: "0.8.3" },
        });
        break;
      case "tools/list":
        reply(id, { tools: TOOLS });
        break;
      case "tools/call": {
        const p = (params || {}) as { name?: string; arguments?: Json };
        try {
          const out = await callTool(p.name || "", p.arguments || {});
          reply(id, { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] });
        } catch (err) {
          reply(id, {
            content: [
              { type: "text", text: `error: ${err instanceof Error ? err.message : String(err)}` },
            ],
            isError: true,
          });
        }
        break;
      }
      case "ping":
        reply(id, {});
        break;
      default:
        if (id !== undefined) replyError(id, `method not supported: ${method}`);
    }
  })();
});
