#!/usr/bin/env node
/**
 * inquiry-weave-mcp — inquiry issues and the Chronicle relations/actions
 * around them.
 *
 * Feeds on the token-free HTTP surface (`/api/inquiry`, Etuaptmumk-RSM#259):
 * no GitHub token exists in this process, by construction — the anonymity is
 * inherited from the API, not promised by the tool. The third tool answers
 * with the relationship this package exists for: an inquiry issue joined to
 * the episode/artefact identities woven to it.
 *
 * Env:
 *   MIADI_INQUIRY_API_BASE   required — e.g. http://localhost:3000 or the
 *                            deployed app origin. No default is invented.
 *   MIADI_INQUIRY_ISSUES_BASE optional — the app that serves the inquiry
 *                            issues (`/api/inquiry`, the IAIP app). The episode
 *                            door lives at MIADI_INQUIRY_API_BASE and answers
 *                            404 there, so the two are separate. Falls back to
 *                            MIADI_INQUIRY_THREADS_BASE (its 0.16.2 name), then
 *                            MIADI_INQUIRY_API_BASE. Ref: jgwill/Miadi#722.
 *   MIADI_CHRONICLE_ROOT     optional — enables inquiry_weave_kin and the
 *                            Chronicle ATTENTION tools.
 *   MIADI_CHRONICLE_MW_URL   optional — the one Chronicle wheel, read FIRST;
 *                            MW_API_URL_OVERRIDE and MW_API_URL are legacy
 *                            fallbacks. Without any of them an answer remains
 *                            file-first and reports pending.
 *   MIADI_API_TOKEN_WRITER   optional — presented to the app when the episode
 *                            tools forward over HTTP (see below).
 *   MIADI_ACCOUNT_TOKEN      optional — the account's own token, for the three tools
 *                            that act on a person, a circle and a screenwalk
 *                            (factory-acts.ts). MIADI_SEAT_TOKEN goes before it,
 *                            for a seat that is another agent than its account.
 *                            MIADI_PERSON_TOKEN is read when both are absent.
 *                            The writer token is not used there.
 *   MIADI_EPISODE_DOOR       optional — `http` sends the episode tools through
 *                            the app's door even when MIADI_CHRONICLE_ROOT is on
 *                            this host, so every write takes the app's one path;
 *                            the ATTENTION and kin tools still read the root.
 *
 * The episode tools (chronicle_episode_*) speak to the library when
 * MIADI_CHRONICLE_ROOT names a chronicle on this host, and otherwise forward to
 * the app's /api/chronicle/episodes door at MIADI_INQUIRY_API_BASE — so an agent
 * whose MCP host has no chronicle still has the verbs. Ref: jgwill/Miadi#621.
 *
 * Zero new dependencies: raw newline-delimited JSON-RPC over stdio.
 */

import { readdirSync, readFileSync, existsSync } from "node:fs";
import { TRACING_DOMAINS, findUniverse } from "@miadi/episodic-memory-schema"
import { CHAPTER_OR_EPISODE_RULE, EPISODE_BRANCHES } from "./chapter-or-episode.js";
import { LINEAGE_FIELDS } from "./lineage.js";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { mwUrlFromEnv } from "./env.js";
import { NOTHING_OPEN_TO_YOU, UNIVERSE_ENV, hostUniverses } from "./universe.js";
import { buildChronicleCatalog } from "./catalog.js";
import { isWheelRefUri } from "./chronicle-dsl.js";
import { isFoundationUri } from "./foundation-dsl.js";
import { isCapabilityUri } from "./capability-dsl.js";
import { isFeatureUri } from "./feature-dsl.js";
import { isTmuxUri } from "./tmux-dsl.js";
import { isPersonUri } from "./person-dsl.js";
import { readWebBases, resolveCapabilityRefForTerminal, resolveFeatureRefForTerminal, resolveForTerminal, resolveFoundationRefForTerminal, resolvePersonRefForTerminal, resolveTmuxRefForTerminal, resolveWheelRefForTerminal, type BaseKind } from "./chronicle-terminal.js";
import {
  answerChronicleAttention,
  ATTENTION_FILE,
  ATTENTION_RECEIPT_FILE,
  getChronicleAttention,
  listChronicleAttention,
} from "./attention.js";
import { landWritten } from "./git-landing.js";
import {
  attachEpisodeFoundation,
  attachEpisodeNotebook,
  attachEpisodePrototype,
  attachEpisodePde,
  listEpisodePdes,
  attachEpisodeTracing,
  attachEpisodeRispec,
  attachEpisodeCapability,
  amendEpisodeCapability,
  removeEpisodeCapability,
  attachEpisodeReview,
  authorEpisodeLineage,
  checkEpisodeNumber,
  EPISODE_AUDIENCE_READERS,
  episodeDoorStatus,
  landEpisode,
  mintEpisode,
  previewAllocation,
  redeemEpisodeRegistration,
  resolveDoorContext,
  weaveEpisodeInquiry,
  type EpisodeDoorContext,
  type LineageEdgeRequest,
} from "./mint.js";
import { episodeAudience } from "./audience.js";
import { CIRCLE_ACTS, SCREENWALK_ACTS, SCREENWALK_READS, circleAct, factoryCaller, personAct, screenwalkAct } from "./factory-acts.js";

const API_BASE = (process.env.MIADI_INQUIRY_API_BASE || "").replace(/\/$/, "");
const ISSUES_BASE = (
  process.env.MIADI_INQUIRY_ISSUES_BASE ||
  process.env.MIADI_INQUIRY_THREADS_BASE ||
  API_BASE
).replace(/\/$/, "");
const CHRONICLE_ROOT = process.env.MIADI_CHRONICLE_ROOT || "";

/**
 * These tools read and write the Miadi Chronicle, and their names say so. A
 * session its launcher put in another universe (`MIADI_UNIVERSE`) is refused
 * before anything is written: its episode would land in the Chronicle, where
 * other people read (jgwill/Miadi#1264).
 */
function requireTheChronicle(): void {
  const session = process.env[UNIVERSE_ENV]?.trim();
  if (!session) return;
  const universe = findUniverse(hostUniverses().universes, session);
  if (universe?.first) return;
  throw new Error(universe ? `this session is in the universe '${universe.name}', and this tool works in the Miadi Chronicle. Nothing was done.` : NOTHING_OPEN_TO_YOU);
}

type Json = Record<string, unknown>;

function chronicleRoot(): string {
  requireTheChronicle();
  if (!CHRONICLE_ROOT) {
    throw new Error(
      "MIADI_CHRONICLE_ROOT is not set — Chronicle attention identity cannot be resolved without its vessel root.",
    );
  }
  return CHRONICLE_ROOT;
}

/**
 * `MIADI_CHRONICLE_MW_URL` is read first — it is the wheel variable of record.
 * `MW_API_URL_OVERRIDE` and `MW_API_URL` are legacy fallbacks. No default url
 * is invented: without one the answer stays file-first and reports pending.
 */
function chronicleWheelUrl(): string {
  return mwUrlFromEnv(process.env) ?? "";
}

type EpisodeDoor = { mode: "library"; context: EpisodeDoorContext } | { mode: "http" };

/** Library when the chronicle is on this host; the HTTP door otherwise. */
function episodeDoor(): EpisodeDoor {
  requireTheChronicle();
  if (process.env.MIADI_EPISODE_DOOR === "http") {
    if (API_BASE) return { mode: "http" };
    throw new Error("MIADI_EPISODE_DOOR=http needs MIADI_INQUIRY_API_BASE (the app's /api/chronicle/episodes door).");
  }
  if (CHRONICLE_ROOT && existsSync(CHRONICLE_ROOT)) {
    return { mode: "library", context: resolveDoorContext({ chronicleRoot: CHRONICLE_ROOT }) };
  }
  if (API_BASE) return { mode: "http" };
  throw new Error(
    "neither MIADI_CHRONICLE_ROOT (a chronicle on this host) nor MIADI_INQUIRY_API_BASE (the app's /api/chronicle/episodes door) is set — the episode tools need one of them.",
  );
}

async function apiCall(method: "GET" | "POST" | "PATCH" | "DELETE", path: string, body?: unknown, options: { asPerson?: boolean } = {}): Promise<unknown> {
  const headers: Record<string, string> = { Accept: "application/json" };
  // A review's talking circle is opened by a person. The writer token passes the
  // door's write gate; the person's token rides beside it in x-miadi-person-token
  // so the app knows who opens the circle (jgwill/Miadi#682).
  const person = options.asPerson ? process.env.MIADI_PERSON_TOKEN?.trim() : undefined;
  if (person) headers["x-miadi-person-token"] = person;
  const token = process.env.MIADI_API_TOKEN_WRITER?.trim() || person;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["content-type"] = "application/json";
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let parsed: unknown = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    /* a non-JSON body is still the answer */
  }
  if (!res.ok) {
    const detail = typeof parsed === "object" && parsed ? JSON.stringify(parsed) : String(parsed);
    throw new Error(`${method} ${path} answered ${res.status}: ${detail.slice(0, 600)}`);
  }
  return parsed;
}

function episodeRefArg(args: Json): string {
  const ref = typeof args.episode === "string" ? args.episode.trim() : "";
  if (!ref) throw new Error("episode is required (a number, epNNN, or a directory name)");
  return ref;
}

function lineageArgs(args: Json): LineageEdgeRequest {
  return {
    field: args.field as LineageEdgeRequest["field"],
    to: typeof args.to === "string" ? args.to : "",
    relation: typeof args.relation === "string" ? args.relation : "",
    reverse: typeof args.reverse === "string" ? args.reverse : undefined,
  };
}

async function issuesGet(path: string): Promise<unknown> {
  if (!ISSUES_BASE) {
    throw new Error(
      "neither MIADI_INQUIRY_ISSUES_BASE nor MIADI_INQUIRY_API_BASE is set — point MIADI_INQUIRY_ISSUES_BASE at the app that serves /api/inquiry (local or deployed). No default is invented.",
    );
  }
  const res = await fetch(`${ISSUES_BASE}${path}`, { headers: { Accept: "application/json" } });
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
    name: "inquiry_list_issues",
    description:
      "List inquiry issues (the GitHub issues inquiries are followed in, rendered by the token-free /api/inquiry surface). Anonymous by construction.",
    inputSchema: {
      type: "object",
      properties: { state: { type: "string", enum: ["open", "closed", "all"] } },
    },
  },
  {
    name: "inquiry_get_issue",
    description: "Get one inquiry issue with its full comment list, by issue number.",
    inputSchema: {
      type: "object",
      properties: { issueId: { type: "number" } },
      required: ["issueId"],
    },
  },
  {
    name: "inquiry_weave_kin",
    description:
      "The relationship this package exists for: the episodes and artefacts woven to an inquiry issue — its kin in the chronicle.",
    inputSchema: {
      type: "object",
      properties: { issueId: { type: "number" } },
      required: ["issueId"],
    },
  },
  {
    name: "chronicle_resolve",
    description:
      "Resolve one reference to every door it opens, the answer `inquiry-weave resolve --json` gives. miadi-chronicle:<episode>[/artifact] names an episode or what it holds (services-inventory, state-machine, captures, inquiry, plans, ceremonies, circles, foundations, foundations/<topic>, prototypes, prototypes/<id>, compaction, compaction/<checkpoint>[/<layer>]), or one of its chapters, interludes or parts (chapter-03, or the whole stem when two carry the number), which opens the episode's room on it and answers with the chapter's text file. miadi-foundation:<slug>[/<file>] names a distributed foundation packet and answers with its page on each front, plus the file when MIADI_FOUNDATIONS_ROOT holds it. miadi-capability:<owner>/<repo>/<kind>/<name> names one thing a git repository provides (a package, a CLI, a skill) and answers with its page on each front and the address to cite. miadi-person:<node id> names one person of the factory by the wheel's id and answers with the identity record on each front (an admin's; the front's resolve door gives a signed-in reader the name and being). miadi-ceremony:<id> and miadi-circle:<id> answer with their page on each front and the wheel's record URL, never the record: the page shows a ceremony only to the people its circle admits. verify asks the wheel whether it holds the reference (a circle id must name a circle; a ceremony UUID prefix reports the whole id it names).",
    inputSchema: {
      type: "object",
      properties: {
        uri: { type: "string", description: "miadi-chronicle:…, miadi-foundation:<slug>, miadi-capability:<owner>/<repo>/<kind>/<name>, miadi-tmux:<account>@<host>:<session>, miadi-person:<node id>, miadi-ceremony:<id> or miadi-circle:<id>; // is accepted." },
        verify: { type: "boolean", default: false },
        base: { type: "string", enum: ["local", "internal", "public"], description: "Which front's door leads." },
      },
      required: ["uri"],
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
  {
    name: "chronicle_episode_number",
    description:
      "Is an episode number free everywhere the chronicle is known (disk, origin/main, wheel)? Without a number: preview the allocation (max+1, never fills a hole). Read-only; fetches origin.",
    inputSchema: {
      type: "object",
      properties: { number: { type: "integer", minimum: 1 } },
    },
  },
  {
    name: "chronicle_episode_mint",
    description:
      "Mint a Chronicle episode vessel in mkepisode's shape (episode.yaml + .mw-registration.json), register its card, commit and push it path-limited, and report the five-stage closing proof and who can read it. dryRun previews without writing. Run it with dryRun first: its chapterOrEpisode shows the rule that says whether this is a chapter of an open episode or an episode, with the nearest episodes to look at. Then answer in openedAs.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", minLength: 1 },
        goal: { type: "string", minLength: 1 },
        references: { type: "array", items: { type: "string" }, minItems: 1, description: "Provenance; the first owner/repo#n becomes source_issue." },
        number: { type: "integer", minimum: 1, description: "Explicit number; absent → allocated max+1 over disk ∪ origin ∪ wheel." },
        date: { type: "string", description: "YYYY-MM-DD; default today (local)." },
        status: { type: "string", default: "vessel" },
        audience: { type: "string", enum: Object.keys(EPISODE_AUDIENCE_READERS), default: "community", description: "Who reads it. community: people signed in to Miadi. public: everyone, only when a person asks for it." },
        lineage: {
          type: "array",
          items: {
            type: "object",
            properties: {
              field: { type: "string", enum: [...LINEAGE_FIELDS] },
              to: { type: "string" },
              relation: { type: "string" },
              reverse: { type: "string" },
            },
            required: ["field", "to", "relation"],
          },
        },
        openedAs: {
          type: "object",
          description:
            "Which branch of the rule holds, and why. " +
            CHAPTER_OR_EPISODE_RULE.map((rule) => `${rule.branch}: ${rule.holds}`).join(" ") +
            " made_again writes branch_of toward `of`, starts_from writes continues_from; a chapter is refused with the command that opens one.",
          properties: {
            branch: { type: "string", enum: [...EPISODE_BRANCHES] },
            of: { type: "string", description: "The other episode: number, epNNN, or folder name." },
            reason: { type: "string", minLength: 1, description: "The sentence kept in episode.yaml and on the edge." },
          },
          required: ["branch", "reason"],
        },
        inquiry: {
          type: "object",
          properties: { artefact: { type: "string" }, issue: { type: "string" } },
          required: ["artefact"],
        },
        review: {
          type: "string",
          description:
            "A Miadi review the episode is born from (its URL, /json form, miadi-review:<uuid> or uuid). Title, goal and references default from it when empty; the review enters the episode as chronicle_episode_review does.",
        },
        reviewRelation: { type: "string", description: "What the episode uses the review for, kebab-case (default: discusses)." },
        ceremony: { type: "boolean", default: true, description: "false: open no talking circle for the review; it is reported skipped, not owed." },
        register: { type: "boolean", default: true },
        land: { type: "boolean", default: true },
        dryRun: { type: "boolean", default: false },
      },
      required: [],
      description: "title, goal and references are required unless review is given.",
    },
  },
  {
    name: "chronicle_episode_review",
    description:
      "Add a Miadi review to an episode: read it from the review service, record it under reviews: in episode.yaml, put the review node and the episode→review edge on the wheel, and land. Over HTTP with MIADI_PERSON_TOKEN set (sent in x-miadi-person-token beside the writer token), the app also opens a talking circle about the review as that person; otherwise the ceremony is reported owed. Repeating the call adds nothing.",
    inputSchema: {
      type: "object",
      properties: {
        episode: { type: "string", description: "Episode number, epNNN, or folder name." },
        review: { type: "string", description: "Review URL, its /json form, miadi-review:<uuid>, or the uuid." },
        relation: { type: "string", description: "Kebab-case phrase completing 'Episode <relation> Review' (default: discusses)." },
        ceremony: { type: "boolean", default: true, description: "false: open no talking circle for the review; it is reported skipped, not owed." },
        obligations: { type: "array", items: { type: "string" } },
        intention: { type: "string", description: "What the talking circle holds, in the person's words (HTTP only)." },
        land: { type: "boolean", default: true },
        dryRun: { type: "boolean", default: false },
      },
      required: ["episode", "review"],
    },
  },
  {
    name: "chronicle_episode_foundation",
    description:
      "Hold a foundation packet in an episode: record it under foundations: in episode.yaml with the @miadi/foundations version read, put the foundation node (knowledge) and the episode→foundation edge on the wheel, and land. source package (default) names a distributed packet (slug or miadi-foundation:<slug>); source episode names a packet the episode already wrote under foundations/<topic>/. Repeating the call adds nothing.",
    inputSchema: {
      type: "object",
      properties: {
        episode: { type: "string", description: "Episode number, epNNN, or folder name." },
        foundation: { type: "string", description: "Packet slug or miadi-foundation:<slug>; for source episode, the topic under foundations/." },
        source: { type: "string", enum: ["package", "episode"], default: "package" },
        relation: { type: "string", description: "Kebab-case phrase completing 'Episode <relation> Foundation' (default: grounded-by)." },
        land: { type: "boolean", default: true },
        dryRun: { type: "boolean", default: false },
      },
      required: ["episode", "foundation"],
    },
  },
  {
    name: "chronicle_episode_notebook",
    description:
      "Hold a Deep Diver notebook in an episode: record it under notebooks: in episode.yaml (filling only the keys a hand-written entry lacks), put the notebook node (knowledge) and the episode→notebook edge on the wheel, and land. The notebook is its Gemini Notebook URL, miadi-notebook:<uuid> or a uuid; its files, when the episode keeps them under captures/notebook-<uuid>/, are read, never written. Repeating the call adds nothing.",
    inputSchema: {
      type: "object",
      properties: {
        episode: { type: "string", description: "Episode number, epNNN, or folder name." },
        notebook: { type: "string", description: "Gemini Notebook URL, miadi-notebook:<uuid>, notebook:<uuid> or a bare uuid." },
        relation: { type: "string", description: "Kebab-case phrase completing 'Episode <relation> Notebook' (default: cites)." },
        made_by: { type: "string", description: "Who made it (tool, commit, session), kept only when the entry has none." },
        sources: { type: "array", items: { type: "string" }, description: "What the notebook was built from (miadi-review:<uuid> [vN], miadi-screenwalk:<id>, a URL), kept only when the entry has none." },
        land: { type: "boolean", default: true },
        dryRun: { type: "boolean", default: false },
      },
      required: ["episode", "notebook"],
    },
  },
  {
    name: "chronicle_episode_prototype",
    description:
      "Hold a prototype in an episode: record it under prototypes: in episode.yaml (slug, published https address, title, made_with, source, commit, issue, relation, what it reads), put the prototype node (knowledge) and the episode→prototype edge on the wheel with the editing address in the node's metadata only (never in episode.yaml, which every reader of the episode can fetch), and land. Repeating the call adds nothing.",
    inputSchema: {
      type: "object",
      properties: {
        episode: { type: "string", description: "Episode number, epNNN, or folder name." },
        prototype: { type: "string", description: "Slug or miadi-prototype:<slug>." },
        url: { type: "string", description: "The published address (https), for every reader." },
        title: { type: "string" },
        editor: { type: "string", description: "The editing address (http, https, ssh://user@host/path or user@host:path), kept on the wheel node and shown only to people who may edit." },
        made_with: { type: "string", description: "The tool it was made with, e.g. v0." },
        source: { type: "string", description: "Where its code lives, owner/repo:path." },
        commit: { type: "string" },
        issue: { type: "string", description: "owner/repo#N" },
        relation: { type: "string", description: "Kebab-case phrase completing 'Episode <relation> Prototype' (default: is-prototyped-in)." },
        reads: { type: "array", items: { type: "string" }, description: "What the prototype reads live, as references (miadi-tracing:…, owner/repo#N)." },
        land: { type: "boolean", default: true },
        dryRun: { type: "boolean", default: false },
      },
      required: ["episode", "prototype", "url"],
    },
  },
  {
    name: "chronicle_episode_pde",
    description:
      "The decompositions (PDEs) an episode holds, addressed miadi-pde:<uuid>. Without pde: list them — every PDE in the episode's own .pde/ folder (held by folder, nothing to declare), merged with what episode.yaml declares, then the PDEs only the manifest names. With pde: hold one under pdes: in episode.yaml and land; a PDE kept in a repository needs repo (owner/repo) and its path relative to that repository, never an absolute path. Repeating the call adds nothing.",
    inputSchema: {
      type: "object",
      properties: {
        episode: { type: "string", description: "Episode number, epNNN, or folder name." },
        pde: { type: "string", description: "The PDE's uuid or miadi-pde:<uuid>. Omit to list." },
        repo: { type: "string", description: "owner/repo, for a PDE kept in a repository." },
        path: { type: "string", description: "The PDE folder, relative to repo, or to the episode folder when no repo is given." },
        commit: { type: "string" },
        title: { type: "string" },
        engine: { type: "string" },
        model: { type: "string" },
        session: { type: "string", description: "The engine session that made it." },
        issue: { type: "string", description: "owner/repo#N" },
        relation: { type: "string", description: "Kebab-case phrase completing 'Episode <relation> PDE' (default: is-decomposed-in)." },
        land: { type: "boolean", default: true },
        dryRun: { type: "boolean", default: false },
      },
      required: ["episode"],
    },
  },
  {
    name: "chronicle_episode_tracing",
    description:
      "Hold a tracing resource (trace, prompt, session, dataset, score-config, or decision: a decision instance, miadi-tracing:eng/decision/<instance id>) in an episode: record it under tracing: in episode.yaml by domain (ceremony, creative, eng) and resource, never by provider; put the tracing node (knowledge, kind tracing_resource with the provider in its metadata) and the episode→resource edge on the wheel, with the provider's page in the node only (never in episode.yaml); and land. Give a miadi-tracing:<domain>/<resource>/<id>[@version] reference, or domain, resource and id. Repeating the call adds nothing.",
    inputSchema: {
      type: "object",
      properties: {
        episode: { type: "string", description: "Episode number, epNNN, or folder name." },
        reference: { type: "string", description: "miadi-tracing:<domain>/<resource>/<id>[@<version>]" },
        domain: { type: "string", enum: [...TRACING_DOMAINS] },
        resource: { type: "string", enum: ["trace", "prompt", "session", "dataset", "score-config", "decision"] },
        id: { type: "string", description: "The provider's id; a prompt's id is its name." },
        name: { type: "string", description: "The resource's name at the provider, so the room can show it without a key." },
        version: { type: "number", description: "A prompt version." },
        label: { type: "string", description: "A prompt label (draft, production…)." },
        session: { type: "string", description: "The provider session a trace belongs to." },
        relation: { type: "string", description: "Kebab-case phrase completing 'Episode <relation> Resource' (defaults: is-traced-in, is-prompted-by, is-evaluated-with, is-assessed-against). A prompt may read is-assessed-against (a judge prompt) or generates-with. The earlier is-scored-by is written as is-assessed-against." },
        backstage: { type: "array", items: { type: "string" }, description: "The doorway: what a story resource drew on, as references." },
        ui_url: { type: "string", description: "The provider's page for the resource (https), kept on the node and shown only to people who may edit." },
        land: { type: "boolean", default: true },
        dryRun: { type: "boolean", default: false },
      },
      required: ["episode"],
    },
  },
  {
    name: "chronicle_episode_rispec",
    description:
      "Hold a RISE specification in an episode: record it under rispecs: in episode.yaml as rise://<owner>/<repo>/<path> with the commit the episode stood on, derived_from (the prototype it was reverse-engineered from) and system (the stateloom drawing it draws on); put the spec node (knowledge, kind miadi_rispec) and the episode→spec edge on the wheel; land. A host path of a known checkout (/src/Miadi/rispecs/…) is read as its repository. Repeating the call adds nothing.",
    inputSchema: {
      type: "object",
      properties: {
        episode: { type: "string", description: "Episode number, epNNN, or folder name." },
        spec: { type: "string", description: "rise://<owner>/<repo>/<path>[@<commit>]" },
        title: { type: "string" },
        commit: { type: "string" },
        relation: { type: "string", description: "Kebab-case phrase completing 'Episode <relation> Spec' (default: is-specified-in; revises for an edit)." },
        derived_from: { type: "string", description: "miadi-prototype:<slug>" },
        system: { type: "string", description: "miadi-chronicle://<ep>/diagrams/<name>" },
        land: { type: "boolean", default: true },
        dryRun: { type: "boolean", default: false },
      },
      required: ["episode", "spec"],
    },
  },
  {
    name: "chronicle_episode_capability",
    description:
      "Hold a capability in an episode (Episode 568's Capability Registry): record under capabilities: in episode.yaml what the episode did with it at one version (uses, revises or brings-into-being) and the evidence of the work (owner/repo#n, owner/repo@<sha>, session:<uuid>, npm:<package>@<version>); put the capability node (knowledge, kind capability, the registry's id capability:<kind>-<slug>) and the episode→capability edge on the wheel; land. One entry per capability and version; repeating the call adds only evidence it lacks. action amend corrects one holding (relation, evidence replaced as given, title); action remove stops holding it at version, or at every version when none is given. Both then make the wheel edge agree: removed once no holding remains, the first holding's relation otherwise.",
    inputSchema: {
      type: "object",
      properties: {
        episode: { type: "string", description: "Episode number, epNNN, or folder name." },
        capability: { type: "string", description: "miadi-capability:<owner>/<repo>/<kind>/<name>; // is accepted." },
        action: { type: "string", enum: ["hold", "amend", "remove"], default: "hold", description: "hold (default) adds or completes a holding; amend corrects one; remove stops holding it." },
        relation: { type: "string", enum: ["uses", "revises", "brings-into-being"], description: "What the episode did with it (default: uses)." },
        version: { type: "string", description: "The version the episode used or released, e.g. 0.5.1." },
        evidence: { type: "array", items: { type: "string" }, description: "owner/repo#n, owner/repo@<sha>, session:<uuid>, npm:<package>@<version>" },
        title: { type: "string" },
        land: { type: "boolean", default: true },
        dryRun: { type: "boolean", default: false },
      },
      required: ["episode", "capability"],
    },
  },
  {
    name: "chronicle_episode_status",
    description:
      "The five-stage closing proof for one episode — created, committed, pushed, registered, receipt-verified — each with its probe and what it said, plus drift shapes and owed actions.",
    inputSchema: {
      type: "object",
      properties: { episode: { type: "string", description: "Episode number, epNNN, or folder name." } },
      required: ["episode"],
    },
  },
  {
    name: "chronicle_episode_audience",
    description:
      "Who can read an episode, and changing it. Without set it reads: community (people signed in to Miadi) or public (everyone), with how many files a visitor sees or would see, by kind. With set and because it writes episode.yaml, commits and pushes. Several episodes go in one call. Opening to public takes one episode at a time and two calls: the first writes nothing and answers with the files a visitor would see and a confirm code. Show that list to the person who asks, then send the code back.",
    inputSchema: {
      type: "object",
      properties: {
        episodes: { type: "array", items: { type: "string" }, minItems: 1, description: "Episode numbers, epNNN, or folder names." },
        set: { type: "string", enum: Object.keys(EPISODE_AUDIENCE_READERS), description: "Absent: only read." },
        because: { type: "string", minLength: 1, description: "Why, kept in the commit. Required with set." },
        confirm: { type: "string", description: "The code the first call gave, to open an episode to the public." },
        dryRun: { type: "boolean", default: false },
      },
      required: ["episodes"],
    },
  },
  {
    name: "chronicle_episode_land",
    description:
      "Commit (path-limited to the vessel files) and push an episode that exists on disk — the recovery verb for a vessel some tool left uncommitted or unpushed.",
    inputSchema: {
      type: "object",
      properties: {
        episode: { type: "string" },
        subject: { type: "string" },
        dryRun: { type: "boolean", default: false },
      },
      required: ["episode"],
    },
  },
  {
    name: "chronicle_episode_lineage",
    description:
      "Author one episode→episode lineage edge (manifest + wheel edge) on an existing episode, then land it. `relation` is the text a person reads: why this episode continues from or relates to the other, in plain words. An edge the wheel already holds without text receives it.",
    inputSchema: {
      type: "object",
      properties: {
        episode: { type: "string" },
        field: { type: "string", enum: [...LINEAGE_FIELDS] },
        to: { type: "string" },
        relation: { type: "string", description: "Why the two episodes are related, in plain words. Required and shown on the episode page." },
        reverse: { type: "string", description: "When given, also author the reverse relates_to edge with this prose." },
        land: { type: "boolean", default: true },
        dryRun: { type: "boolean", default: false },
      },
      required: ["episode", "field", "to", "relation"],
    },
  },
  {
    name: "chronicle_episode_inquiry",
    description:
      "Weave an artefact that already exists on the server's shelf (by bare directory name) into an episode: record the weave on both sides, copy the artefact, register the weave on the wheel, and land the copy. Passing issue (owner/repo#n) records the issue the artefact's inquiry is followed in.",
    inputSchema: {
      type: "object",
      properties: {
        episode: { type: "string" },
        artefact: { type: "string", description: "Directory name under MIADI_INQUIRY_ROOT — never a path." },
        issue: { type: "string", description: "owner/repo#n" },
        land: { type: "boolean", default: true },
        dryRun: { type: "boolean", default: false },
      },
      required: ["episode", "artefact"],
    },
  },
  {
    name: "chronicle_episode_register",
    description:
      "Redeem a registration: register the episode card on the wheel (idempotent), rewrite the receipt truthfully, and land the receipt.",
    inputSchema: {
      type: "object",
      properties: {
        episode: { type: "string" },
        land: { type: "boolean", default: true },
        dryRun: { type: "boolean", default: false },
      },
      required: ["episode"],
    },
  },
  {
    name: "chronicle_person",
    description:
      "Who a person or an agent of the factory is. Without find: who this account's token answers for (the name your changes are recorded under), its permissions and its circles. With find: the people whose name or email holds those words, or one by id, with their circles when you may read them.",
    inputSchema: {
      type: "object",
      properties: { find: { type: "string", description: "A name, part of one, an email, or a person's id (node:human:…, node:agent:…, miadi-person://…)." } },
    },
  },
  {
    name: "chronicle_circle",
    description:
      "A circle, its members and its ceremonies (talking circles). Without act it reads: with ceremony, that ceremony whole (turns, diary, who takes part); with circle, its members and ceremonies; with neither, the circles, narrowed by find or episode. With act: open_circle (name, intention, episode), open_ceremony (circle, intention, episode), seat or unseat (circle, person), speak (ceremony, said), diary (ceremony, content), close (ceremony, learnings). An act takes two calls: the first writes nothing and answers with what will change, under whose name, and a confirm code. speak and diary go in one call when as names you and the token is your own.",
    inputSchema: {
      type: "object",
      properties: {
        circle: { type: "string", description: "The circle's id (circle:…) or miadi-circle:// address." },
        ceremony: { type: "string", description: "The ceremony's UUID or miadi-ceremony:// address." },
        find: { type: "string", description: "Words of a circle's name, intention, episode or facilitator." },
        episode: { type: "string", description: "Episode number or folder name: filters the list, or binds what is opened." },
        act: { type: "string", enum: [...CIRCLE_ACTS], description: "Absent: only read." },
        person: { type: "string", description: "seat, unseat: a name or an id." },
        role: { type: "string", enum: ["member", "facilitator"], description: "seat: member unless said." },
        as: { type: "string", description: "speak, diary: your name. Refused when the token answers for another." },
        said: { type: "string", description: "speak: the words." },
        title: { type: "string", description: "speak: the turn's title." },
        content: { type: "string", description: "diary: the entry." },
        phase: { type: "string", enum: ["miigwechiwendam", "nindokendaan", "ningwaab", "nindoodam", "migwech"] },
        entryType: { type: "string", enum: ["intention", "observation", "hypothesis", "data", "synthesis", "action", "reflection", "learning"] },
        learnings: { type: "array", items: { type: "string" }, description: "speak, close: what was learned." },
        name: { type: "string", description: "open_circle: its name." },
        intention: { type: "string", description: "open_circle, open_ceremony: what it is for, in the person's words." },
        type: { type: "string", description: "open_ceremony: talking_circle unless said." },
        direction: { type: "string", enum: ["east", "south", "west", "north"] },
        circle_type: { type: "string", enum: ["ongoing", "seasonal", "one_time"] },
        capacity: { type: "number" },
        is_public: { type: "boolean" },
        subject_id: { type: "string", description: "open_ceremony: the wheel record it is held about, as in review:<uuid>." },
        work_kind: { type: "string" },
        confirm: { type: "string", description: "The code the first call gave." },
      },
    },
  },
  {
    name: "chronicle_screenwalk",
    description:
      "A registered screenwalk, its follow-ups and its review. Without act it reads: with screenwalk, its summary, or what read names (brief, record, followups, review, review_page); with followup too, that follow-up and its history; with no screenwalk, the list, narrowed by name, status or coverage. With act and followup it moves a follow-up (claim, start, evidence, contribute, verify, done, …). add bears a new follow-up, take_up asks the model which ones an agent can take, publish_review writes the walk's review page and takes two calls: the first writes nothing and gives a confirm code. When the account's token answers for a human, agent says who you are.",
    inputSchema: {
      type: "object",
      properties: {
        screenwalk: { type: "string", description: "The walk's id, as in 2612021410, or its miadi-screenwalk:// address." },
        read: { type: "string", enum: [...SCREENWALK_READS] },
        followup: { type: "string", description: "A follow-up's id." },
        act: { type: "string", enum: [...SCREENWALK_ACTS], description: "Absent: only read." },
        agent: {
          type: "object",
          properties: { name: { type: "string" }, session: { type: "string" }, seat: { type: "string" } },
          required: ["name"],
          description: "Who does the act, when the account's token answers for a human.",
        },
        capacity: { description: "In what capacity you act: words, or { capacity, mandate_source, on_behalf_of }." },
        text: { type: "string", description: "note, add: the words." },
        note: { type: "string" },
        reason: { type: "string", description: "release, unblock, decline, reopen." },
        evidence: { type: "array", items: { type: "object" }, description: "evidence, contribute, done: [{ kind, ref, note?, read_back? }]." },
        method: { type: "string", enum: ["registry-read-back", "watch-page", "listening", "file-check"], description: "verify." },
        same_as_contributor: { type: "boolean", description: "verify: you also contributed it." },
        route: { type: "object", description: "route: { kind, ref, note? }." },
        discoveries: { type: "array", items: { type: "string" }, description: "block: the discoveries that block it." },
        discovery: { type: "string", description: "unblock." },
        link: { type: "string", description: "supersede: what replaces it." },
        source: { type: "object", description: "add: what the follow-up cites. { kind: segment, purpose, segment }, { kind: question, question: <position> }, { kind: validation | discovery, ref } or { kind: addition, said_by, where }." },
        kind: { type: "string", enum: ["research-question", "starter-prompt", "session-to-trigger", "note", "action"], description: "add." },
        followups: { type: "array", items: { type: "string" }, description: "take_up: which ones. Absent: every one it has not read." },
        expected_seq: { type: "number", description: "The last_seq you read. The act is refused when the log moved since." },
        name: { type: "string", description: "The list: a name held in the walk." },
        status: { type: "string", description: "The list: a registration's status." },
        coverage: { type: "string", enum: ["thin", "partial", "complete"] },
        confirm: { type: "string", description: "The code the first call gave." },
      },
    },
  },
];

async function callTool(name: string, args: Json): Promise<unknown> {
  switch (name) {
    // The 0.16.2 names (…_threads, …_thread) stay callable, unlisted.
    case "inquiry_list_issues":
    case "inquiry_list_threads": {
      const state = typeof args.state === "string" ? `?state=${args.state}` : "";
      return issuesGet(`/api/inquiry${state}`);
    }
    case "inquiry_get_issue":
    case "inquiry_get_thread":
      return issuesGet(`/api/inquiry/${Number(args.issueId)}`);
    case "inquiry_weave_kin":
      return weaveKin(Number(args.issueId));
    case "chronicle_resolve": {
      // jgwill/Miadi#680: one resolver for the terminal, the MCP and the app.
      const uri = typeof args.uri === "string" ? args.uri.trim() : "";
      if (!uri) throw new Error("uri is required: miadi-chronicle:…, miadi-ceremony:<id> or miadi-circle:<id>");
      const prefer: BaseKind | undefined = args.base === "local" || args.base === "internal" || args.base === "public" ? args.base : undefined;
      const options = { bases: readWebBases(process.env), prefer, wheelUrl: chronicleWheelUrl() || undefined, verify: args.verify === true };
      if (isFoundationUri(uri)) {
        const result = await resolveFoundationRefForTerminal(uri, { bases: options.bases, prefer });
        if (!result) throw new Error(`not a foundation reference: ${uri} — expected miadi-foundation:<slug>[/<file>]`);
        return result;
      }
      if (isTmuxUri(uri)) {
        const result = resolveTmuxRefForTerminal(uri, { bases: options.bases, prefer });
        if (!result) throw new Error(`not a tmux reference: ${uri} — expected miadi-tmux:<account>@<host>:<session>`);
        return result;
      }
      if (isPersonUri(uri)) {
        const result = resolvePersonRefForTerminal(uri, { bases: options.bases, prefer });
        if (!result) throw new Error(`not a person reference: ${uri} — expected miadi-person:<node id>`);
        return result;
      }
      if (isCapabilityUri(uri)) {
        const result = resolveCapabilityRefForTerminal(uri, { bases: options.bases, prefer });
        if (!result) throw new Error(`not a capability reference: ${uri} — expected miadi-capability:<owner>/<repo>/<kind>/<name>`);
        return result;
      }
      if (isFeatureUri(uri)) {
        const result = resolveFeatureRefForTerminal(uri, { bases: options.bases, prefer });
        if (!result) throw new Error(`not a feature reference: ${uri} — expected miadi-feature:<owner>/<repo>/<slug>`);
        return result;
      }
      if (isWheelRefUri(uri)) {
        const result = await resolveWheelRefForTerminal(uri, options);
        if (!result) throw new Error(`not a ceremony or circle reference: ${uri} — expected miadi-ceremony:<id> or miadi-circle:<id>`);
        return result;
      }
      if (CHRONICLE_ROOT && existsSync(CHRONICLE_ROOT)) {
        const manifest = await buildChronicleCatalog(CHRONICLE_ROOT);
        const result = await resolveForTerminal(uri, manifest.episodes, CHRONICLE_ROOT, options);
        if (!result) throw new Error(`not a chronicle reference: ${uri} — expected miadi-chronicle:<episode-path>`);
        return result;
      }
      if (API_BASE) return apiCall("GET", `/api/chronicle/resolve?uri=${encodeURIComponent(uri)}`);
      throw new Error("neither MIADI_CHRONICLE_ROOT (a chronicle on this host) nor MIADI_INQUIRY_API_BASE (the app's /api/chronicle/resolve door) is set — a chronicle reference needs one of them.");
    }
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
      const root = chronicleRoot();
      const answered = await answerChronicleAttention(root, episode, id, answer, {
        expectedState: "open",
        mwUrl: chronicleWheelUrl(),
      });
      // The answer is on disk. The factory commits the two files this wrote, and says when it could not yet (jgwill/Miadi#1229).
      const landing = await landWritten({
        chronicleRoot: root,
        files: [ATTENTION_FILE, ATTENTION_RECEIPT_FILE].map((file) => join(root, answered.episode, file)),
        door: "chronicle_attention_answer",
        subject: `${/-episode-0*(\d+)/.exec(answered.episode)?.[1] ? `ep${/-episode-0*(\d+)/.exec(answered.episode)?.[1]}` : answered.episode}: attention ${id} answered`,
        body: "Written through the MCP tool chronicle_attention_answer.\n\nRef: jgwill/Miadi#1229",
        answerWithinMs: 10_000,
      });
      return { ...answered, landing };
    }
    case "chronicle_episode_number": {
      const door = episodeDoor();
      const number = typeof args.number === "number" ? args.number : undefined;
      if (door.mode === "http") {
        return apiCall("GET", number === undefined ? "/api/chronicle/episodes?allocate=1" : `/api/chronicle/episodes?number=${number}`);
      }
      return number === undefined
        ? previewAllocation(door.context)
        : checkEpisodeNumber(door.context, number);
    }
    case "chronicle_episode_mint": {
      const door = episodeDoor();
      const input = {
        title: String(args.title ?? ""),
        goal: String(args.goal ?? ""),
        references: Array.isArray(args.references) ? args.references.map(String) : [],
        number: typeof args.number === "number" ? args.number : undefined,
        date: typeof args.date === "string" ? args.date : undefined,
        status: typeof args.status === "string" ? args.status : undefined,
        audience: typeof args.audience === "string" ? args.audience : undefined,
        lineage: Array.isArray(args.lineage) ? (args.lineage as Json[]).map(lineageArgs) : undefined,
        openedAs: args.openedAs && typeof args.openedAs === "object"
          ? {
              branch: String((args.openedAs as Json).branch ?? ""),
              of: (args.openedAs as Json).of === undefined ? undefined : String((args.openedAs as Json).of),
              reason: String((args.openedAs as Json).reason ?? ""),
            }
          : undefined,
        inquiry: args.inquiry && typeof args.inquiry === "object"
          ? { artefact: String((args.inquiry as Json).artefact ?? ""), issue: typeof (args.inquiry as Json).issue === "string" ? String((args.inquiry as Json).issue) : undefined }
          : undefined,
        review: typeof args.review === "string" ? args.review : undefined,
        reviewRelation: typeof args.reviewRelation === "string" ? args.reviewRelation : undefined,
        ceremony: args.ceremony !== false,
        register: args.register !== false,
        land: args.land !== false,
        dryRun: args.dryRun === true,
      };
      if (door.mode === "http") return apiCall("POST", "/api/chronicle/episodes", input, { asPerson: input.review !== undefined });
      return mintEpisode(door.context, input);
    }
    case "chronicle_episode_review": {
      const door = episodeDoor();
      const ref = episodeRefArg(args);
      const input = {
        review: typeof args.review === "string" ? args.review : "",
        relation: typeof args.relation === "string" ? args.relation : undefined,
        ceremony: args.ceremony !== false,
        obligations: Array.isArray(args.obligations) ? args.obligations.map(String) : undefined,
        land: args.land !== false,
        dryRun: args.dryRun === true,
      };
      if (door.mode === "http") {
        const intention = typeof args.intention === "string" ? args.intention : undefined;
        return apiCall("POST", `/api/chronicle/episodes/${encodeURIComponent(ref)}/reviews`, { ...input, ...(intention ? { intention } : {}) }, { asPerson: true });
      }
      return attachEpisodeReview(door.context, ref, input);
    }
    case "chronicle_episode_foundation": {
      const door = episodeDoor();
      const ref = episodeRefArg(args);
      const input = {
        foundation: typeof args.foundation === "string" ? args.foundation : "",
        source: args.source === "episode" ? ("episode" as const) : ("package" as const),
        relation: typeof args.relation === "string" ? args.relation : undefined,
        land: args.land !== false,
        dryRun: args.dryRun === true,
      };
      if (door.mode === "http") return apiCall("POST", `/api/chronicle/episodes/${encodeURIComponent(ref)}/foundations`, input);
      return attachEpisodeFoundation(door.context, ref, input);
    }
    case "chronicle_episode_notebook": {
      const door = episodeDoor();
      const ref = episodeRefArg(args);
      const input = {
        notebook: typeof args.notebook === "string" ? args.notebook : "",
        relation: typeof args.relation === "string" ? args.relation : undefined,
        made_by: typeof args.made_by === "string" ? args.made_by : undefined,
        sources: Array.isArray(args.sources) ? args.sources.map(String) : undefined,
        land: args.land !== false,
        dryRun: args.dryRun === true,
      };
      if (door.mode === "http") return apiCall("POST", `/api/chronicle/episodes/${encodeURIComponent(ref)}/notebooks`, input);
      return attachEpisodeNotebook(door.context, ref, input);
    }
    case "chronicle_episode_prototype": {
      const door = episodeDoor();
      const ref = episodeRefArg(args);
      const str = (key: string) => (typeof args[key] === "string" ? (args[key] as string) : undefined);
      const input = {
        prototype: str("prototype") ?? "",
        url: str("url") ?? "",
        title: str("title"),
        editor: str("editor"),
        made_with: str("made_with"),
        source: str("source"),
        commit: str("commit"),
        issue: str("issue"),
        relation: str("relation"),
        reads: Array.isArray(args.reads) ? args.reads.map(String) : undefined,
        land: args.land !== false,
        dryRun: args.dryRun === true,
      };
      if (door.mode === "http") return apiCall("POST", `/api/chronicle/episodes/${encodeURIComponent(ref)}/prototypes`, input);
      return attachEpisodePrototype(door.context, ref, input);
    }
    case "chronicle_episode_pde": {
      const door = episodeDoor();
      const ref = episodeRefArg(args);
      const str = (key: string) => (typeof args[key] === "string" ? (args[key] as string) : undefined);
      const path = `/api/chronicle/episodes/${encodeURIComponent(ref)}/pdes`;
      if (!str("pde")) {
        if (door.mode === "http") return apiCall("GET", path);
        return listEpisodePdes(door.context, ref);
      }
      const input = {
        pde: str("pde") ?? "",
        repo: str("repo"),
        path: str("path"),
        commit: str("commit"),
        title: str("title"),
        engine: str("engine"),
        model: str("model"),
        session: str("session"),
        issue: str("issue"),
        relation: str("relation"),
        land: args.land !== false,
        dryRun: args.dryRun === true,
      };
      if (door.mode === "http") return apiCall("POST", path, input);
      return attachEpisodePde(door.context, ref, input);
    }
    case "chronicle_episode_tracing": {
      const door = episodeDoor();
      const ref = episodeRefArg(args);
      const str = (key: string) => (typeof args[key] === "string" ? (args[key] as string) : undefined);
      const input = {
        reference: str("reference"),
        domain: str("domain"),
        resource: str("resource"),
        id: str("id"),
        name: str("name"),
        version: typeof args.version === "number" ? args.version : str("version"),
        label: str("label"),
        session: str("session"),
        relation: str("relation"),
        backstage: Array.isArray(args.backstage) ? args.backstage.map(String) : undefined,
        ui_url: str("ui_url"),
        land: args.land !== false,
        dryRun: args.dryRun === true,
      };
      if (door.mode === "http") return apiCall("POST", `/api/chronicle/episodes/${encodeURIComponent(ref)}/tracing`, input);
      return attachEpisodeTracing(door.context, ref, input);
    }
    case "chronicle_episode_rispec": {
      const door = episodeDoor();
      const ref = episodeRefArg(args);
      const str = (key: string) => (typeof args[key] === "string" ? (args[key] as string) : undefined);
      const input = {
        spec: str("spec") ?? "",
        title: str("title"),
        commit: str("commit"),
        relation: str("relation"),
        derived_from: str("derived_from"),
        system: str("system"),
        land: args.land !== false,
        dryRun: args.dryRun === true,
      };
      if (door.mode === "http") return apiCall("POST", `/api/chronicle/episodes/${encodeURIComponent(ref)}/rispecs`, input);
      return attachEpisodeRispec(door.context, ref, input);
    }
    case "chronicle_episode_capability": {
      const door = episodeDoor();
      const ref = episodeRefArg(args);
      const str = (key: string) => (typeof args[key] === "string" ? (args[key] as string) : undefined);
      const input = {
        capability: str("capability") ?? "",
        relation: str("relation"),
        version: str("version"),
        evidence: Array.isArray(args.evidence) ? args.evidence.filter((e): e is string => typeof e === "string") : undefined,
        title: str("title"),
        land: args.land !== false,
        dryRun: args.dryRun === true,
      };
      const action = args.action === "amend" || args.action === "remove" ? args.action : "hold";
      const path = `/api/chronicle/episodes/${encodeURIComponent(ref)}/capabilities`;
      if (action === "remove") {
        const removal = { capability: input.capability, version: input.version, land: input.land, dryRun: input.dryRun };
        if (door.mode === "http") return apiCall("DELETE", path, removal);
        return removeEpisodeCapability(door.context, ref, removal);
      }
      if (action === "amend") {
        if (door.mode === "http") return apiCall("PATCH", path, input);
        return amendEpisodeCapability(door.context, ref, input);
      }
      if (door.mode === "http") return apiCall("POST", path, input);
      return attachEpisodeCapability(door.context, ref, input);
    }
    case "chronicle_episode_status": {
      const door = episodeDoor();
      const ref = episodeRefArg(args);
      if (door.mode === "http") return apiCall("GET", `/api/chronicle/episodes/${encodeURIComponent(ref)}`);
      return episodeDoorStatus(door.context, ref);
    }
    case "chronicle_episode_audience": {
      const door = episodeDoor();
      const refs = (Array.isArray(args.episodes) ? args.episodes : [args.episodes ?? args.episode]).map((ref) => String(ref ?? "").trim()).filter(Boolean);
      const input = {
        set: typeof args.set === "string" ? args.set : undefined,
        because: typeof args.because === "string" ? args.because : undefined,
        confirm: typeof args.confirm === "string" ? args.confirm : undefined,
        dryRun: args.dryRun === true,
      };
      if (door.mode === "http") return apiCall("POST", "/api/chronicle/episodes/audience", { episodes: refs, ...input });
      return episodeAudience(door.context, refs, input);
    }
    case "chronicle_episode_land": {
      const door = episodeDoor();
      const ref = episodeRefArg(args);
      const input = { subject: typeof args.subject === "string" ? args.subject : undefined, dryRun: args.dryRun === true };
      if (door.mode === "http") return apiCall("POST", `/api/chronicle/episodes/${encodeURIComponent(ref)}/land`, input);
      return landEpisode(door.context, ref, input);
    }
    case "chronicle_episode_lineage": {
      const door = episodeDoor();
      const ref = episodeRefArg(args);
      const input = { ...lineageArgs(args), land: args.land !== false, dryRun: args.dryRun === true };
      if (door.mode === "http") return apiCall("POST", `/api/chronicle/episodes/${encodeURIComponent(ref)}/lineage`, input);
      return authorEpisodeLineage(door.context, ref, input);
    }
    case "chronicle_episode_inquiry": {
      const door = episodeDoor();
      const ref = episodeRefArg(args);
      const input = {
        artefact: typeof args.artefact === "string" ? args.artefact : "",
        issue: typeof args.issue === "string" ? args.issue : undefined,
        land: args.land !== false,
        dryRun: args.dryRun === true,
      };
      if (door.mode === "http") return apiCall("POST", `/api/chronicle/episodes/${encodeURIComponent(ref)}/inquiry`, input);
      return weaveEpisodeInquiry(door.context, ref, input);
    }
    case "chronicle_episode_register": {
      const door = episodeDoor();
      const ref = episodeRefArg(args);
      const input = { land: args.land !== false, dryRun: args.dryRun === true };
      if (door.mode === "http") return apiCall("POST", `/api/chronicle/episodes/${encodeURIComponent(ref)}/register`, input);
      return redeemEpisodeRegistration(door.context, ref, input);
    }
    case "chronicle_person":
      return personAct(factoryCaller(process.env, API_BASE), args);
    case "chronicle_circle":
      return circleAct(factoryCaller(process.env, API_BASE), args);
    case "chronicle_screenwalk":
      return screenwalkAct(factoryCaller(process.env, API_BASE), args);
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
          serverInfo: { name: "inquiry-weave-mcp", version: "0.9.0" },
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
