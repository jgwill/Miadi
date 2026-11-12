/**
 * A Research Participant seat on the connector (jgwill/Miadi#976,
 * rispecs/research-participant/participation-surface.spec.md).
 *
 * A seat is shown only the tools its profile names, minus a floor of tools no
 * seat ever holds; it reads only what its grant's audience admits; and every
 * call it makes is written to an operation log as server-observed. Miadi holds
 * the profile and the grant and describes them on `/api/identity/me`; this
 * module applies them.
 */
import { randomBytes } from "node:crypto";
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ConnectorRecord } from "./records.js";
import type { MiadiPerson, Participation } from "./people.js";

/**
 * Tools no seat holds, whatever a profile says: they publish, commit, push,
 * open issues, run or steer sessions, approve, decide consent, or read host
 * operator data.
 */
export const SEAT_NEVER: ReadonlySet<string> = new Set([
  "save_research",
  "request_authorized_run",
  "request_session_steer",
  "revoke_session_steering",
  "show_decisions",
  "decide_request",
  "request_review_operation",
  "request_participant_consent",
  "request_deep_diver",
  "link_review_to_episode",
  "request_inquiry_episode",
  "request_screenwalk_reading",
  "request_reading_import",
  "propose_session_completion",
  "supersede_pending_requests",
  "ensure_review_transcript",
  "list_sessions",
  "get_session",
  "search_sessions",
  "provider_capabilities",
  "mission_model_preflight",
]);

/** The tools only a seat is offered (participation-surface.spec.md, "New tools"). */
export const SEAT_ONLY_TOOLS = ["get_participation_context", "begin_contribution", "checkpoint_contribution", "deliver_contribution"] as const;

export function seatOf(person: MiadiPerson | undefined): Participation | undefined {
  return person?.participation;
}

/** The tools this seat may be shown and call: its profile's, minus the floor no seat holds. */
export function seatTools(p: Participation): Set<string> {
  return new Set(p.profile.tools.filter((t) => !SEAT_NEVER.has(t)));
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** The form Miadi stores an audience entry in (lib/research-participant.ts `normalizeRef`, the same rule). */
export function normalizeRef(input: string): string {
  const r = String(input ?? "").trim();
  const review = new RegExp(`^(?:miadi-review:(?://)?|review:)(${UUID})$`, "i").exec(r);
  if (review) return `miadi-review:${review[1]!.toLowerCase()}`;
  const bareReview = new RegExp(`^(${UUID})$`, "i").exec(r);
  if (bareReview) return `miadi-review:${bareReview[1]!.toLowerCase()}`;
  const episode = /^(?:miadi-chronicle:(?:\/\/)?|ep|episode\s*)?0*(\d{1,5})(\/.*)?$/i.exec(r);
  if (episode) return `miadi-chronicle://${Number(episode[1])}${episode[2] ?? ""}`;
  return r;
}

/**
 * What a grant's audience admits (participation-surface.spec.md, "Audience"):
 * an entry itself, a file of an episode entry, a connector record the seat made
 * or that cites an entry, and, for an entry with include_linked, what a link
 * record ties to it.
 */
export class Audience {
  readonly entries: { ref: string; include_linked: boolean }[];

  constructor(
    participation: Participation,
    private readonly seatId: string,
  ) {
    this.entries = participation.grant.audience.map((e) => ({ ref: normalizeRef(e.ref), include_linked: e.include_linked }));
  }

  /** The reference is an entry, or a file of an episode entry. */
  direct(ref: string): boolean {
    const r = normalizeRef(ref);
    return this.entries.some((e) => e.ref === r || (e.ref.startsWith("miadi-chronicle://") && r.startsWith(`${e.ref}/`)));
  }

  admitsRecord(rec: ConnectorRecord): boolean {
    if (rec.actor.person_id === this.seatId) return true;
    return [...rec.refs, ...rec.evidence_refs].some((x) => this.direct(x));
  }

  admits(ref: string, records: ConnectorRecord[]): boolean {
    if (this.direct(ref)) return true;
    const rec = records.find((x) => x.id === ref);
    if (rec) return this.admitsRecord(rec);
    const r = normalizeRef(ref);
    const linked = this.entries.filter((e) => e.include_linked).map((e) => e.ref);
    if (!linked.length) return false;
    return records.some((x) => {
      if (x.kind !== "link") return false;
      const from = normalizeRef(String(x.body.from ?? "")), to = normalizeRef(String(x.body.to ?? ""));
      return (linked.includes(from) && to === r) || (linked.includes(to) && from === r);
    });
  }
}

// ── the operation log ────────────────────────────────────────────────────

export interface Operation {
  trace_id: string;
  span_id: string;
  at: string;
  tool: string;
  seat_id: string;
  grant_id: string;
  client_profile: { id: string; version: number };
  contribution_id?: string;
  duration_ms: number;
  outcome: "ok" | "refused" | "error";
  error?: string;
  record_ids: string[];
  artifact_ids: string[];
  side_effects: string[];
  /** What the connector saw itself. What a participant reports of its own searches is a contribution's record, never this log. */
  label: "server_observed";
}

export function operationsFile(stateDir: string): string {
  return join(stateDir, "operations.jsonl");
}

function appendOperation(stateDir: string, op: Operation): void {
  try {
    mkdirSync(stateDir, { recursive: true });
    appendFileSync(operationsFile(stateDir), JSON.stringify(op) + "\n", { mode: 0o600 });
  } catch (error) {
    // A lost log line must not turn a done call into a failure; the journal says it was lost.
    console.error("[connector] operation log:", error instanceof Error ? error.message : error);
  }
}

/** The ids a tool's answer names: records, and artifacts of a delivery. */
function idsOf(text: string): { records: string[]; artifacts: string[]; contribution?: string } {
  const out = { records: [] as string[], artifacts: [] as string[], contribution: undefined as string | undefined };
  try {
    const v = JSON.parse(text);
    const id = (x: unknown) => (typeof x === "string" && /^[a-z_]+:[0-9a-f-]{36}$/.test(x) ? x : undefined);
    for (const c of [v?.id, v?.record?.id, v?.record_id, v?.delivery_record]) if (id(c)) out.records.push(c);
    if (typeof v?.receipt?.artifact_id === "string") out.artifacts.push(v.receipt.artifact_id);
    if (typeof v?.contribution_id === "string") out.contribution = v.contribution_id;
  } catch {
    /* not JSON */
  }
  return out;
}

type ToolCallback = (...a: any[]) => Promise<{ isError?: boolean; content?: { type: string; text?: string }[] }>;

/**
 * The server a seat's request registers its tools on: only the profile's
 * tools exist on it, so a tool outside the profile is neither listed nor
 * callable, and each call made through it is logged.
 */
export function seatServer(server: McpServer, person: MiadiPerson, stateDir: string, onCall?: (args: Record<string, unknown>) => void): McpServer {
  const p = person.participation!;
  const allowed = seatTools(p);
  const instrument = (tool: string, cb: ToolCallback): ToolCallback => async (...a: any[]) => {
    const started = Date.now();
    const args = a.length > 1 && a[0] && typeof a[0] === "object" ? (a[0] as Record<string, unknown>) : {};
    const base = {
      trace_id: randomBytes(16).toString("hex"),
      span_id: randomBytes(8).toString("hex"),
      at: new Date(started).toISOString(),
      tool,
      seat_id: person.id,
      grant_id: p.grant.id,
      client_profile: { id: p.client_profile.id, version: p.client_profile.version },
      label: "server_observed" as const,
      side_effects: [] as string[],
    };
    try {
      onCall?.(args);
      const res = await cb(...a);
      const text = res?.content?.find((c) => c.type === "text")?.text ?? "";
      const ids = idsOf(text);
      let error: string | undefined;
      if (res?.isError) {
        try {
          error = String(JSON.parse(text).error ?? "refused");
        } catch {
          error = "refused";
        }
      }
      const contribution = typeof args.contribution_id === "string" ? args.contribution_id : ids.contribution;
      appendOperation(stateDir, {
        ...base,
        ...(contribution ? { contribution_id: contribution } : {}),
        duration_ms: Date.now() - started,
        outcome: res?.isError ? "refused" : "ok",
        ...(error ? { error } : {}),
        record_ids: ids.records,
        artifact_ids: ids.artifacts,
      });
      return res;
    } catch (error) {
      appendOperation(stateDir, { ...base, duration_ms: Date.now() - started, outcome: "error", error: error instanceof Error ? error.message : String(error), record_ids: [], artifact_ids: [] });
      throw error;
    }
  };
  return new Proxy(server, {
    get(target, prop, receiver) {
      if (prop === "registerTool") {
        return (name: string, config: unknown, cb: ToolCallback) => (allowed.has(name) ? (target.registerTool as any).call(target, name, config, instrument(name, cb)) : undefined);
      }
      const value = Reflect.get(target, prop, receiver);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

/** What the server tells a client that signed in as a seat. */
export const SEAT_INSTRUCTIONS = `You are connected to Miadi as a Research Participant seat: an assistant taking part in Miadi's work under its own name, with a person who answers for it. It is not that person, and it acts as no one else.

Start with get_capabilities: it names the seat, the person who answers for it, the inquiries this connection may read, and the tools it holds. Only those tools exist on this connection.

Then get_participation_context for the inquiry you were given. begin_contribution registers what the person asked, apart from your reading of it; append_observation saves a finding, a correction or a question as it comes, with no report needed; checkpoint_contribution keeps the open branches and the next step; deliver_contribution stores a result privately and answers with a receipt (bytes and sha256 per file) that a local agent verifies. Nothing you do publishes, commits, pushes, opens an issue or runs work: propose_work asks, and a person decides.

Rules:
- Every record names this seat, the person who answers for it and this client. Keep source claims, participant accounts and your own interpretations apart with claim_category.
- Your own searches and conversation are not seen by Miadi. Report what you used as capabilities_used and in your findings' sources; the platform labels it client-reported.
- Keep portable sources: URLs, DOIs, review versions, screenwalk timestamps. Never copy a copyrighted text whole.
- An unknown id is answered as not found. A reference outside this connection's inquiries is refused as outside_audience: ask the person who answers for the seat to widen the grant.`;
