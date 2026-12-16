/**
 * A person's standing permission to steer (jgwill/Miadi#1306).
 *
 * A Mission's steering grant covers one approved run. A session a person opened by hand has no
 * Mission, so an assistant signed in as that person could reach it only through a new approval card.
 * With a standing permission, it sends the correction at once.
 *
 * The rules this file keeps:
 * - A person gives the permission, on the connector's /steering page, signed in with their own token.
 *   No tool writes a `steering_permission`: an assistant cannot give itself one.
 * - The permission names no sessions. Miadi is asked at every steer, as the person, whether they may
 *   type into that session now: its terminals route lists what they reach, and its steer route judges a
 *   preview "as the act it previews" (lib/session-gate.ts). Their own account, or one that trusts them,
 *   passes. A session they only witness, or do not reach, is refused. Trust that ended is gone at the next steer.
 * - It reaches sessions that already run. Nothing is opened.
 * - Each steer is a `session_steer_request` of its own, citing the permission: the words, the target,
 *   who sent it, through which client, and its delivery.
 * - Ending it is one `steering_revocation`. What is still waiting in an inbox is withdrawn, and the
 *   agent's adapter checks the marker again when it would read one (STEERING.md).
 * - A Mission whose steering a person stopped stays stopped: the permission does not go around that.
 */
import { MiadiError, type MiadiClient } from "./miadi.js";
import { isPersonId } from "./provider-policy.js";
import { newRecordId, type Actor, type ConnectorRecord } from "./records.js";
import type { FactoryReceipt } from "./factory-receipt.js";
import { revokeInInbox, type RuntimeDeps } from "./runtime-steer.js";
import { AGENT_COMMANDS, steeringRevoked } from "./steer.js";
import type { Ledger } from "./store.js";

/** The same words to the same session inside this time are one correction sent twice. Later, they may be meant again ("continue"). */
export const SAME_WORDS_MS = 10 * 60_000;

/** The permission a person gave that still stands, or null. The latest one counts. */
export function standingPermissionOf(records: ConnectorRecord[], personId: string): ConnectorRecord | null {
  if (!isPersonId(personId)) return null;
  const last = records.filter((r) => r.kind === "steering_permission" && r.actor.person_id === personId).at(-1);
  return last && !steeringRevoked(records, last.id) ? last : null;
}

/** The steers sent under a standing permission, oldest first. */
export const steersUnder = (records: ConnectorRecord[], permissionId: string): ConnectorRecord[] =>
  records.filter((r) => r.kind === "session_steer_request" && (r.body as Record<string, unknown>).standing_permission === permissionId);

export function giveStanding(ledger: Ledger<ConnectorRecord>, actor: Actor, note?: string): ConnectorRecord {
  return ledger.append({
    id: newRecordId("steering_permission"),
    kind: "steering_permission",
    created_at: new Date().toISOString(),
    actor,
    refs: [],
    evidence_refs: [],
    claim_category: "observed",
    body: { covers: "every running session Miadi lets this person type into, asked again at each steer", ...(note ? { note } : {}) },
  });
}

/** End a standing permission, and withdraw what no agent has read yet from every inbox it reached. */
export function endStanding(
  ledger: Ledger<ConnectorRecord>,
  records: ConnectorRecord[],
  runtime: RuntimeDeps | undefined,
  permissionId: string,
  by: { actor: Actor; reason: string; role?: string; intention?: string; refs?: string[] },
) {
  const record = ledger.append({
    id: newRecordId("steering_revocation"),
    kind: "steering_revocation",
    created_at: new Date().toISOString(),
    actor: by.actor,
    refs: [permissionId, ...(by.refs ?? [])],
    evidence_refs: [],
    ...(by.role ? { role: by.role } : {}),
    ...(by.intention ? { intention: by.intention } : {}),
    body: { reason: by.reason },
  });
  return { record, inboxes: runtime ? inboxesOf(records, permissionId).map((session_id) => ({ session_id, ...revokeInInbox(runtime, session_id, { grant: permissionId }, by.reason) })) : [] };
}

/** The sessions whose inbox a permission's steers were put in. */
function inboxesOf(records: ConnectorRecord[], permissionId: string): string[] {
  const ids = steersUnder(records, permissionId)
    .map((r) => r.completion_receipt as Record<string, unknown> | undefined)
    .filter((receipt) => receipt?.forwarded === true)
    .map((receipt) => receipt!.runtime_session_id);
  return [...new Set(ids.filter((id): id is string => typeof id === "string" && id.length > 0))];
}

/** A session as a person or an assistant writes it. */
export interface SessionAddress {
  /** What was written, without its scheme: a tmux session name, or an agent session id (or its first 8 characters or more). */
  name: string;
  account?: string;
}

const TMUX_ADDRESS = /^miadi-tmux:(?:\/\/)?(?:([a-z_][a-z0-9_-]{0,31})(?:@[A-Za-z0-9.-]+)?[:/])?([A-Za-z0-9._-]{1,120})$/;
const BARE = /^[A-Za-z0-9._-]{1,120}$/;

/** `miadi-tmux://mia@gaia:<name>`, `session:<id or name>`, a tmux session name or an agent session id. Null for anything else. */
export function parseSessionAddress(text: string): SessionAddress | null {
  const t = text.trim();
  const tmux = TMUX_ADDRESS.exec(t);
  if (tmux) return { name: tmux[2]!, ...(tmux[1] ? { account: tmux[1] } : {}) };
  const bare = t.replace(/^session:/, "");
  return BARE.test(bare) ? { name: bare } : null;
}

/** An agent session id, or enough of its start to look for one. */
export const looksLikeSessionId = (name: string): boolean => /^[0-9a-f]{8}(-[0-9a-f-]*)?$/i.test(name);

export interface ReachedSession {
  ok: true;
  account: string;
  session: string;
  pane_id: string;
  command: string;
  /** Whose session it is, and what the person holds on it, as Miadi answered. */
  owner?: string;
  holds?: string;
}
export type Reach = ReachedSession | { ok: false; code: "not_reached" | "ambiguous_session" | "no_agent" | "refused" | "unavailable"; why: string; detail?: Record<string, unknown> };

const LIST_TIMEOUT_MS = 30_000;

/**
 * The one running agent the person means, if Miadi lets them type there. Miadi's list may be minutes
 * old, so a session it does not hold is looked for again in a fresh one, and the preview asks tmux
 * which session the pane sits in at that moment.
 */
export async function reachSession(miadi: MiadiClient, token: string, want: { session: string; account?: string; pane_id?: string }): Promise<Reach> {
  let answer = await reachOnce(miadi, token, want, "/api/tide/terminals");
  if (!answer.ok && (answer.code === "not_reached" || answer.code === "no_agent")) answer = await reachOnce(miadi, token, want, "/api/tide/terminals?fresh=1");
  return answer;
}

async function reachOnce(miadi: MiadiClient, token: string, want: { session: string; account?: string; pane_id?: string }, list: string): Promise<Reach> {
  let listed: unknown;
  try {
    listed = await miadi.request(token, "GET", list, undefined, LIST_TIMEOUT_MS);
  } catch (error) {
    return { ok: false, code: "unavailable", why: `Miadi could not list the sessions you reach (${error instanceof Error ? error.message : String(error)}). Try again in a minute.` };
  }
  const rows = (Array.isArray(listed) ? listed : []).filter((r: any) => typeof r?.session_name === "string" && typeof r?.pane_id === "string" && typeof r?.account?.user === "string") as Array<Record<string, any>>;
  const here = rows.filter((r) => r.session_name === want.session && (!want.account || r.account.user === want.account));
  const where = `${want.session}${want.account ? ` of account ${want.account}` : ""}`;
  if (!here.length) {
    const near = [...new Set(rows.filter((r) => AGENT_COMMANDS.includes(String(r.command)) && r.session_name.includes(want.session)).map((r) => `${r.account.user}:${r.session_name}`))].slice(0, 8);
    return { ok: false, code: "not_reached", why: `No running session named ${where} is among those Miadi lets you reach.`, ...(near.length ? { detail: { sessions_with_that_in_their_name: near } } : {}) };
  }
  const agents = here.filter((r) => AGENT_COMMANDS.includes(String(r.command)) && (!want.pane_id || r.pane_id === want.pane_id));
  if (!agents.length) {
    return { ok: false, code: "no_agent", why: `${where} runs no agent${want.pane_id ? ` in pane ${want.pane_id}` : ""}, so there is nobody there to correct.`, detail: { panes: here.map((r) => ({ account: r.account.user, pane: r.pane_id, command: r.command })) } };
  }
  if (agents.length > 1) {
    return { ok: false, code: "ambiguous_session", why: `${agents.length} agents answer to ${where}. Name the account, the pane, or the agent's session id.`, detail: { agents: agents.map((r) => ({ account: r.account.user, pane: r.pane_id, command: r.command })) } };
  }
  const row = agents[0]!;
  try {
    // Miadi writes an account as <user>@<host> (lib/tide-account-rows.ts), from the row it listed.
    const address = typeof row.account.host === "string" && row.account.host ? `${row.account.user}@${row.account.host}` : row.account.user;
    await miadi.request(token, "POST", "/api/tide/steer", { account: address, pane: row.pane_id, expect_session: want.session, message: "Standing permission check: a preview, nothing is typed.", preview: true }, 20_000);
  } catch (error) {
    const status = error instanceof MiadiError ? error.status : 0;
    if (status === 409) return { ok: false, code: "not_reached", why: `The pane Miadi listed for ${where} now belongs to another session.` };
    if (status === 0 || status >= 500) return { ok: false, code: "unavailable", why: `Miadi could not check your access to ${where} (${error instanceof Error ? error.message : String(error)}). Try again in a minute.` };
    return { ok: false, code: "refused", why: `Miadi refuses you typing into ${where} (${status}). The standing permission reaches only the sessions you may type into yourself.` };
  }
  return {
    ok: true,
    account: row.account.user,
    session: row.session_name,
    pane_id: row.pane_id,
    command: String(row.command),
    ...(typeof row.reach?.owner === "string" ? { owner: row.reach.owner } : {}),
    ...(typeof row.reach?.capability === "string" ? { holds: row.reach.capability } : {}),
  };
}

/** The Mission this session carries now, when a person stopped its steering. The latest brief the factory delivered there speaks for it. */
export function stoppedMission(records: ConnectorRecord[], receipts: FactoryReceipt[], seat: { session: string; account: string; session_id?: string }, own: string): string | null {
  const last = receipts
    .filter((x) => (x.session_id && seat.session_id ? x.session_id === seat.session_id : x.tmux_session === seat.session && (x.account ?? own) === seat.account))
    .sort((a, b) => a.at.localeCompare(b.at))
    .at(-1);
  return last && steeringRevoked(records, last.record) ? last.record : null;
}
