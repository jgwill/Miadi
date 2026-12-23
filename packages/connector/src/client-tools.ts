/**
 * The tool list each client last fetched (jgwill/Miadi#1180).
 *
 * A client keeps the tool list it fetched: ChatGPT until a person refreshes the app, a terminal client until it
 * reconnects. After a release, get_capabilities names tools such a client cannot call, and the client reads that as
 * the server announcing what it does not offer. So the connector keeps, for each OAuth client and for each session
 * of a client that has no client id, the connector version and the tool names of its last tools/list, and
 * get_capabilities says when that list is older than the running connector.
 *
 * Kept in the state directory as client-tools.json: OAuth client ids, session ids the connector gave, versions, tool
 * names, counts and times. No token and no person.
 */
import type { JsonFile } from "./store.js";

export interface ClientList {
  /** The connector version that answered the list. */
  version: string;
  at: string;
  tools: string[];
}

export interface ClientEntry {
  /** The last tools/list this client was answered. Null: it called tools and never fetched the list since recording began. */
  list: ClientList | null;
  /** How many tools/list it was answered since recording began. */
  lists: number;
  /** Tool calls since that list, or since recording began when there is none. */
  calls_since_list: number;
  last_call: { at: string; version: string } | null;
  seen_at: string;
}

export interface ClientToolsState {
  /** The first version that recorded lists on this host, and when. */
  recording_since: { version: string; at: string } | null;
  clients: Record<string, ClientEntry>;
  sessions: Record<string, ClientEntry>;
}

export const emptyClientTools = (): ClientToolsState => ({ recording_since: null, clients: {}, sessions: {} });

export type ClientKey = { kind: "client" | "session"; id: string };

/** The version that began recording lists: a client with no record fetched its list before it, or never. */
export const RECORDING_SINCE = "0.1.45";
/** A person token used directly has this client id (oauth.ts): it names no client. */
const DIRECT = "direct";
const SESSION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SESSIONS = 300;
const SESSION_DAYS = 30;

/** Under which key a request's list is kept: its OAuth client, else the session id it was given at initialize. */
export function clientKeyOf(clientId: string | undefined, sessionId: string | undefined): ClientKey | null {
  if (clientId && clientId !== DIRECT) return { kind: "client", id: clientId };
  if (sessionId && SESSION_ID.test(sessionId)) return { kind: "session", id: sessionId.toLowerCase() };
  return null;
}

/** Does this request come from a client with no client id, which is given a session id at initialize? */
export const needsSession = (clientId: string | undefined): boolean => clientId === DIRECT;

export class ClientLists {
  constructor(
    private readonly file: JsonFile<ClientToolsState>,
    private readonly warn: (message: string) => void = (m) => console.error(m),
  ) {}

  /** What is kept for this key. A state file that cannot be read is no record, never a failed request. */
  read(key: ClientKey | null): ClientEntry | null {
    if (!key) return null;
    try {
      const s = this.file.read();
      return (key.kind === "client" ? s.clients : s.sessions)?.[key.id] ?? null;
    } catch (error) {
      this.warn(`[connector] client-tools: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  /** A tools/list was answered: the version and the names it carried. */
  listed(key: ClientKey | null, version: string, tools: string[], at = new Date().toISOString()): void {
    this.change(key, version, at, (e) => {
      e.list = { version, at, tools: [...tools] };
      e.lists += 1;
      e.calls_since_list = 0;
    });
  }

  /** A tool was called. */
  called(key: ClientKey | null, version: string, at = new Date().toISOString()): void {
    this.change(key, version, at, (e) => {
      e.calls_since_list += 1;
      e.last_call = { at, version };
    });
  }

  private change(key: ClientKey | null, version: string, at: string, fn: (entry: ClientEntry) => void): void {
    if (!key) return;
    try {
      let s: ClientToolsState;
      try {
        s = this.file.read();
      } catch (error) {
        // A corrupt file is started again: it holds nothing that cannot be fetched again.
        this.warn(`[connector] client-tools: ${error instanceof Error ? error.message : String(error)}; started again`);
        s = emptyClientTools();
      }
      s.clients ??= {};
      s.sessions ??= {};
      s.recording_since ??= { version, at };
      const bag = key.kind === "client" ? s.clients : s.sessions;
      const entry = (bag[key.id] ??= { list: null, lists: 0, calls_since_list: 0, last_call: null, seen_at: at });
      fn(entry);
      entry.seen_at = at;
      if (key.kind === "session") pruneSessions(s, at);
      this.file.write(s);
    } catch (error) {
      this.warn(`[connector] client-tools: not written: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

/** Sessions end without a word: the idle ones go, and the newest stay when there are many. */
function pruneSessions(s: ClientToolsState, at: string): void {
  const limit = Date.parse(at) - SESSION_DAYS * 24 * 60 * 60 * 1000;
  for (const [id, e] of Object.entries(s.sessions)) if (Date.parse(e.seen_at) < limit) delete s.sessions[id];
  const ids = Object.keys(s.sessions);
  if (ids.length <= MAX_SESSIONS) return;
  ids.sort((a, b) => Date.parse(s.sessions[a]!.seen_at) - Date.parse(s.sessions[b]!.seen_at));
  for (const id of ids.slice(0, ids.length - MAX_SESSIONS)) delete s.sessions[id];
}

/**
 * The tools added since lists are compared, each with the version that added it. A client whose list is not recorded
 * is told these by version, because nothing else says what its list may lack. `meanwhile` names a tool that existed
 * before and reaches part of the same thing, with what it does and does not do.
 *
 * A tool added in a later release gets its entry here: test/client-tools.test.mjs fails until it has one.
 */
export const TOOL_ADDED: Record<string, { since: string; meanwhile?: { tool: string; how: string } }> = {
  // An intention a Mission names, kept as a structural tension chart (jgwill/Miadi#1280). No older tool records one.
  record_intention: { since: "0.1.54" },
  read_intention: { since: "0.1.54" },
  revise_intention: { since: "0.1.54" },
  get_research_report_template: { since: "0.1.50" },
  get_screenwalk: {
    since: "0.1.44",
    meanwhile: {
      tool: "get_context",
      how: "get_context with ref miadi-screenwalk:<id>, or the registration's page URL, answers the registration's identity, its canonical video, the names and where they stand, its readiness and its inventory counts. It does not return the whole record, its brief or its moments, and it does not say whether a review exists.",
    },
  },
  list_screenwalks: { since: "0.1.44" },
  // No older tool shares a shelf report: link_records shares a ledger record, never the document (jgwill/Miadi#1237).
  share_research_artifact: { since: "0.1.46" },
  withdraw_research_share: { since: "0.1.46" },
  request_screenwalk_review: {
    since: "0.1.44",
    meanwhile: {
      tool: "review_lookup",
      how: "review_lookup with the video's YouTube URL (get_context gives it) answers the review of that video, or no_review. Each review it answers carries screenwalks: the registrations related to it. It relates nothing and prepares no create request.",
    },
  },
  list_episode_circles: {
    since: "0.1.47",
    meanwhile: { tool: "list_circles", how: "list_circles lists the talking circles your token reaches, without the episode each serves or whether you may hold a ceremony there." },
  },
  list_circle_ceremonies: {
    since: "0.1.47",
    meanwhile: { tool: "get_circle", how: "get_circle with a talking circle's id answers its members and the ceremonies you may read, as Miadi gives them, closings included." },
  },
  get_ceremony: {
    since: "0.1.47",
    meanwhile: { tool: "get_context", how: "get_context with miadi-ceremony:<id> resolves the ceremony. It does not return its turns or diary, or what you may do there." },
  },
  read_ceremony: { since: "0.1.47" },
  contribute_to_ceremony: { since: "0.1.47" },
  // No older tool puts a file in an episode (jgwill/Miadi#1390).
  request_media_delivery: { since: "0.1.70" },
  deliver_media: { since: "0.1.70" },
  list_episode_media: {
    since: "0.1.69",
    meanwhile: {
      tool: "get_evidence",
      how: "get_evidence lists the episode's files. A film's record is film/<folder>/film.json: read it with read_episode_file. in_force.version names the version in force, and versions[].media says which are stored. A stored version opens at https://media.sanctuaireagentique.com/<episode number>/<film name>/<version>, for a person signed in to Miadi.",
    },
  },
  request_episode_mint: {
    since: "0.1.66",
    meanwhile: { tool: "propose_work", how: "propose_work asks a session to start the episode. Say its title, its goal and what it starts from. It starts a session, where request_episode_mint calls Miadi's door once." },
  },
  request_episode_lineage: {
    since: "0.1.66",
    meanwhile: { tool: "propose_work", how: "propose_work asks a session to relate the two episodes. Give both addresses and the sentence saying why. link_records does not relate episodes." },
  },
};

export interface ClientToolsBlock {
  state: "list_older_than_this_version" | "list_not_recorded";
  this_version: string;
  /** The version the client's list was fetched at. "unknown": no list is recorded for it. */
  list_fetched_at_version: string;
  list_fetched_at: string | null;
  /** The tools this version offers that the client's list lacks. "unknown": no list is recorded to compare. */
  missing_from_your_list: string[] | "unknown";
  /** For a list that is not recorded: the tools each recent version added. A list fetched before that version lacks them. */
  added_by_version?: Record<string, string[]>;
  meaning: string;
  /** One sentence for a person: how the client fetches the list again. */
  refresh: string;
  /** What the client can already call for the same matter, each with what it does and does not do. */
  until_refresh: { instead_of: string; use: string; how: string }[];
}

type ClientNamed = { name?: string | undefined; redirect_uris?: readonly unknown[] | undefined };

function isChatGpt(client: ClientNamed | undefined): boolean {
  if (/chatgpt|openai/i.test(client?.name ?? "")) return true;
  return (client?.redirect_uris ?? []).some((u) => {
    try {
      return /(^|\.)chatgpt\.com$|(^|\.)openai\.com$/i.test(new URL(String(u)).hostname);
    } catch {
      return false;
    }
  });
}

function refreshSentence(key: ClientKey | null, client: ClientNamed | undefined): string {
  if (isChatGpt(client)) return "For a person: in ChatGPT, open Settings, then Apps, choose this app and press Refresh. ChatGPT then fetches the tool list again.";
  if (key?.kind === "client") return "For a person: reconnect this connector in the client's settings, or start a new session there, so that the client asks for the tool list again.";
  return "For a person: restart or reconnect the client, so that it asks for the tool list again.";
}

/**
 * What get_capabilities says about the caller's tool list, or null when the list it last fetched is this version's.
 * It says what the server offers and what the recorded list holds. It never says a tool can be called.
 */
export function clientToolsBlock(o: { key: ClientKey | null; entry: ClientEntry | null; version: string; offered: string[]; client?: ClientNamed }): ClientToolsBlock | null {
  const list = o.entry?.list ?? null;
  const refresh = refreshSentence(o.key, o.client);
  if (list) {
    const held = new Set(list.tools);
    const missing = o.offered.filter((n) => !held.has(n));
    if (list.version === o.version && !missing.length) return null;
    return {
      state: "list_older_than_this_version",
      this_version: o.version,
      list_fetched_at_version: list.version,
      list_fetched_at: list.at,
      missing_from_your_list: missing,
      meaning: missing.length
        ? `Your client holds the tool list it fetched from version ${list.version}. This connector now runs ${o.version}. The tools in missing_from_your_list are offered by the server and are not in that list: your client cannot call them until it fetches the list again. The tools map below names what the server offers, not what your client can call.`
        : `Your client holds the tool list it fetched from version ${list.version}. This connector now runs ${o.version}. No tool is missing from that list. Descriptions and inputs may have changed since.`,
      refresh,
      until_refresh: missing.flatMap((n) => {
        const m = TOOL_ADDED[n]?.meanwhile;
        return m && held.has(m.tool) ? [{ instead_of: n, use: m.tool, how: m.how }] : [];
      }),
    };
  }
  const offered = new Set(o.offered);
  const added: Record<string, string[]> = {};
  for (const [name, a] of Object.entries(TOOL_ADDED)) if (offered.has(name)) (added[a.since] ??= []).push(name);
  return {
    state: "list_not_recorded",
    this_version: o.version,
    list_fetched_at_version: "unknown",
    list_fetched_at: null,
    missing_from_your_list: "unknown",
    added_by_version: added,
    meaning: `This connector has no record of a tool list fetched by your client. It records them since version ${RECORDING_SINCE}, so your client fetched its list before that, or not in this session. The connector cannot tell which tools your client holds. A tool named in the tools map below that your client does not offer you cannot be called until the client fetches the list again. added_by_version names the tools each recent version added: a list fetched before that version lacks them.`,
    refresh,
    until_refresh: Object.entries(TOOL_ADDED).flatMap(([n, a]) => (offered.has(n) && a.meanwhile && offered.has(a.meanwhile.tool) && !TOOL_ADDED[a.meanwhile.tool] ? [{ instead_of: n, use: a.meanwhile.tool, how: a.meanwhile.how }] : [])),
  };
}

/**
 * The tools map of get_capabilities. A tool the client's recorded list lacks says so before its status. When no list
 * is recorded nothing is known of any one tool, so the map is left as it is and client_tools says why.
 */
export function annotateTools(status: Record<string, string>, block: ClientToolsBlock | null): Record<string, string> {
  if (!block || !Array.isArray(block.missing_from_your_list) || !block.missing_from_your_list.length) return status;
  const out: Record<string, string> = { ...status };
  for (const n of block.missing_from_your_list) if (n in out) out[n] = `not in your client's tool list, fetched from version ${block.list_fetched_at_version} (see client_tools). On the server: ${out[n]}`;
  return out;
}
