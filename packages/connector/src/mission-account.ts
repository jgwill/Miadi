/**
 * The local account a Mission's session opens in (jgwill/Miadi#1301).
 *
 * A Mission opens where its requester works: in their own account on the factory host. They, or the
 * person who approves it, may choose another: one of theirs, or one of a person they hold full trust
 * toward. Miadi answers which (GET /api/tide/start-accounts, asked with that person's own token), and
 * is asked again as the approver when the brief is written. The factory's own account is the default
 * only for a requester who holds none here.
 *
 * Three facts are kept apart on a request:
 * - `account`          an account someone named, with or without a session;
 * - `default_account`  where its requester's Missions open, read when the request was made;
 * - `routing_changes.account` on its receipt: what the approver chose, which wins over both.
 *
 * A session that already runs is not moved: a request naming one goes where it runs
 * (./account-door.ts, jgwill/Miadi#1282).
 */
import { ACCOUNT_NAME, type AccountReach } from "./account-door.js";
import { MiadiError, type MiadiClient } from "./miadi.js";
import type { ConnectorRecord } from "./records.js";

/** A session name the host's door opens in another account: no dot, and it starts with a letter or a digit. */
export const ACCOUNT_SESSION_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

export interface StartAccount {
  account: string;
  /** The name of the person who holds it. */
  owner?: string;
  /** It is the asking person's own. */
  own: boolean;
  /** The account the factory runs in. */
  factory: boolean;
}

/** `unsupported`: this Miadi has no such door, and every new session opens on the factory's account, as before. */
export type StartAccounts = { state: "known"; accounts: StartAccount[] } | { state: "unsupported" | "unavailable"; accounts: []; why: string };

/** The accounts of the factory host where the person behind this token may start a session, answered by Miadi now. */
export async function startAccountsOf(miadi: MiadiClient, token: string): Promise<StartAccounts> {
  let answer: unknown;
  try {
    answer = await miadi.request(token, "GET", "/api/tide/start-accounts", undefined, 15_000);
  } catch (error) {
    if (error instanceof MiadiError && error.status === 404) return { state: "unsupported", accounts: [], why: "This Miadi does not say which accounts a person may start in." };
    return { state: "unavailable", accounts: [], why: `Miadi could not say which accounts you may start in (${error instanceof Error ? error.message : String(error)}).` };
  }
  const rows = (answer as { accounts?: unknown } | null)?.accounts;
  if (!Array.isArray(rows)) return { state: "unavailable", accounts: [], why: "Miadi's answer names no list of accounts." };
  const accounts: StartAccount[] = [];
  for (const row of rows as Array<Record<string, unknown>>) {
    const account = String(row?.address ?? "").split("@")[0]!;
    if (!ACCOUNT_NAME.test(account)) continue;
    accounts.push({ account, ...(typeof row.owner === "string" ? { owner: row.owner } : {}), own: row.own === true, factory: row.default === true });
  }
  return { state: "known", accounts };
}

/**
 * Where a person's Missions open when nobody chooses: the account the operator set for them
 * (`person_default_account` in factory.json), else the first of their own, in the order their
 * person record lists them. Null for a person who holds none here.
 */
export function defaultAccountOf(known: StartAccounts, setting?: string): string | null {
  if (setting && known.accounts.some((a) => a.account === setting)) return setting;
  return known.accounts.find((a) => a.own)?.account ?? null;
}

/** Whether a request opens a session somewhere a person may choose. A reading job runs on the factory's account: it uses the connector's own store. */
export function choosesAccount(r: Pick<ConnectorRecord, "kind" | "body">): boolean {
  return r.kind === "work_proposal" || (r.kind === "run_request" && !r.body.reading && !r.body.reading_import);
}

/** Who decided the account: the approver, the request, the requester's default, the approver's (they are the requester), or nobody. */
export type AccountBy = "approver" | "request" | "requester_default" | "approver_default" | "factory";

export interface PlannedAccount {
  account: string;
  by: AccountBy;
}

const word = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

export interface PlanOptions {
  /** The factory's own account. */
  own: string;
  /** What the approver chose while deciding. */
  chosen?: string;
  /** The operator's default for the person asking. */
  setting?: string;
}

/** The account a new session of this request opens in, as this person would approve it. */
export function plannedAccount(r: ConnectorRecord, person: { id: string }, known: StartAccounts, o: PlanOptions): PlannedAccount {
  if (!choosesAccount(r)) return { account: o.own, by: "factory" };
  if (o.chosen) return { account: o.chosen, by: "approver" };
  const named = word(r.body.account);
  if (named) return { account: named, by: "request" };
  const recorded = word(r.body.default_account);
  if (recorded) return { account: recorded, by: "requester_default" };
  // A request made before accounts were recorded, approved by whoever made it.
  const mine = r.actor.person_id === person.id ? defaultAccountOf(known, o.setting) : null;
  return mine ? { account: mine, by: "approver_default" } : { account: o.own, by: "factory" };
}

const labelOf = (a: StartAccount) => `${a.account} (${[a.own ? "yours" : a.owner ? `${a.owner}'s` : null, a.factory ? "the factory's" : null].filter(Boolean).join(", ") || "open to you"})`;

/** An account as a person reads it: "jgi (yours)", "mia (Mia's, the factory's)". */
export function accountLabel(account: string, known: StartAccounts, own: string): string {
  const row = known.accounts.find((a) => a.account === account);
  return row ? labelOf(row) : account === own ? `${account} (the factory's)` : account;
}

/** Why this person may not open a session there, or null. */
export function accountRefusal(plan: PlannedAccount, r: ConnectorRecord, person: { id: string }, known: StartAccounts, own: string): string | null {
  if (known.state === "unavailable") {
    // The factory's account is the answer only when it is known that the requester holds no other.
    return plan.by !== "factory" || (choosesAccount(r) && r.actor.person_id === person.id) ? `${known.why} Try again in a minute.` : null;
  }
  if (plan.by === "factory") return null;
  if (known.accounts.some((a) => a.account === plan.account)) return null;
  if (known.state === "unsupported") return plan.account === own ? null : `${known.why} No session opens in account ${plan.account}.`;
  return `You may not start a session in account ${plan.account}${plan.by === "requester_default" ? `, where ${r.actor.name}'s missions open` : ""}: it is not yours, and Miadi records no full trust that opens it to you.`;
}

/** The accounts this person may start in, as a sentence, for an answer that shows no list to choose from. */
export function openAccounts(known: StartAccounts): string {
  if (known.state !== "known") return "";
  return known.accounts.length ? ` Miadi lets you start one in ${known.accounts.map(labelOf).join(", ")}.` : " Miadi lets you start one in no account of this host.";
}

/** What a surface shows before the click: where it opens, why there, and the other accounts this person may choose. */
export interface AccountChoice {
  account: string;
  label: string;
  by: AccountBy;
  /** What approving it as requested does about the account, as one sentence. */
  line: string;
  /** The session the request names: it is reached where it runs, and opens in `account` only when it does not run. */
  session?: string;
  /** The others, each with what choosing it does. */
  choices: Array<{ account: string; label: string; line: string }>;
  /** How a choice is applied; absent when there is none to make. */
  how?: string;
  /** Approving as it stands would be refused for this reason. */
  refused?: string;
  /** The same in a few words, beside the field. */
  refused_short?: string;
}

const WHY: Record<AccountBy, (r: ConnectorRecord) => string> = {
  approver: () => "which you chose",
  request: () => "which the request names",
  requester_default: (r) => `where ${r.actor.name}'s missions open`,
  approver_default: () => "where your missions open",
  factory: (r) => `the factory's own: no account of ${r.actor.name}'s is recorded on this request`,
};

export function accountChoiceOf(r: ConnectorRecord, person: { id: string }, known: StartAccounts, o: PlanOptions): AccountChoice | null {
  if (!choosesAccount(r)) return null;
  const plan = plannedAccount(r, person, known, o);
  const session = r.kind === "run_request" ? word(r.body.session) : null;
  // Whether a named session runs, and whether this person reaches it, is read when the brief is written.
  const refused = session ? null : accountRefusal(plan, r, person, known, o.own);
  const why = WHY[plan.by === "requester_default" && r.actor.person_id === person.id ? "approver_default" : plan.by](r);
  // An account named for a session is the only one it is looked for in; with none named, it is reached wherever it runs.
  const line = !session
    ? `As requested it opens in account ${plan.account}, ${why}.`
    : plan.by === "request"
      ? `As requested it goes to ${session} in account ${plan.account}, and opens it there when it does not run there.`
      : `As requested it goes to ${session} where it runs. When it does not run, it opens in account ${plan.account}, ${why}.`;
  const choices = known.accounts
    .filter((a) => a.account !== plan.account)
    .map((a) => ({
      account: a.account,
      label: labelOf(a),
      line: session
        ? `With your changes it goes to ${session} in account ${a.account}, and opens it there when it does not run there. A ${session} running in another account is left as it is.`
        : `With your changes it opens in account ${a.account}.`,
    }));
  return {
    account: plan.account,
    label: accountLabel(plan.account, known, o.own),
    by: plan.by,
    line,
    ...(session ? { session } : {}),
    choices,
    ...(choices.length ? { how: "To change the account, choose another here and press Approve with my changes." } : {}),
    ...(refused ? { refused, refused_short: known.state === "known" ? `Account ${plan.account} is closed to you.` : refused } : {}),
  };
}

/** Where a brief goes: the account, and the running session it reaches there, or none when a new one opens. */
export interface Placement {
  account: string;
  by: AccountBy | "session";
  /** The session of the request already runs there. */
  existing: boolean;
  pane?: string;
  /** Set when the account was found from the sessions Miadi lists, as no one named it. */
  found?: string;
}

export interface PlacementSources {
  /** The sessions of the factory's own account. */
  sessions: string[];
  accounts: () => Promise<StartAccounts>;
  reach: (account: string, session: string) => Promise<AccountReach>;
  infer: (session: string) => Promise<string | null>;
}

/**
 * The place of one approved request, checked as its approver, before any brief is written:
 * a session that runs is reached where it runs; otherwise a new one opens in the planned account.
 */
export async function placeMission(r: ConnectorRecord, approver: { id: string; name: string }, o: PlanOptions, from: PlacementSources): Promise<Placement | { refused: string; account?: string }> {
  const session = r.kind === "run_request" ? word(r.body.session) : null;
  if (!choosesAccount(r)) return { account: o.own, by: "factory", existing: Boolean(session && from.sessions.includes(session)) };
  const asked = o.chosen ?? word(r.body.account);
  const by: AccountBy = o.chosen ? "approver" : "request";
  let absent: string | null = null;
  if (session && asked && asked !== o.own) {
    const reached = await from.reach(asked, session);
    if (reached.ok) return { account: asked, by, existing: true, pane: reached.pane };
    if (!reached.absent) return { refused: reached.why, account: asked };
    absent = reached.why;
  } else if (session && !asked) {
    const found = await from.infer(session);
    if (found) {
      const reached = await from.reach(found, session);
      return reached.ok ? { account: found, by: "session", existing: true, pane: reached.pane, found: "the approver's sessions in Miadi" } : { refused: reached.why, account: found };
    }
  }
  if (session && (!asked || asked === o.own) && from.sessions.includes(session)) return { account: o.own, by: asked ? by : "session", existing: true };
  const known = await from.accounts();
  const plan = plannedAccount(r, approver, known, o);
  const refused = accountRefusal(plan, r, approver, known, o.own);
  // A person who may start in an account reaches every session of it, so one Miadi does not list for them does not run there.
  if (refused) return { refused: absent && known.state !== "unavailable" ? absent : `${refused}${openAccounts(known)}`, account: plan.account };
  if (session && plan.account !== o.own && !ACCOUNT_SESSION_NAME.test(session)) {
    return { refused: `Account ${plan.account} opens a session named with A-Z a-z 0-9 _ - only, starting with a letter or a digit, and ${session} is not.`, account: plan.account };
  }
  return { ...plan, existing: false };
}
