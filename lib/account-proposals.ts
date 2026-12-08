/**
 * Account proposals (jgwill/Miadi#887). A person or an agent proposes an
 * account: a name, an email, an optional GitHub handle, an optional local
 * account, a role and the circles the invitation opens. It waits for one
 * decision by a person who manages people. Approving creates the person on
 * the wheel (so circles, ceremonies and sessions can name them before they
 * arrive), creates and binds the local user when one is asked for, and mails
 * an activation code that signs them in as that person. Nothing leaves before
 * that click.
 *
 * The approval is the "ask" step of review miadi-review:d04556fd, read by
 * Episode 566 (miadi-chronicle://566). The review names the risk there: the
 * person misses what the agent did not flag, or follows its wrong advice. So
 * every proposal carries its checks, and each check says what it found or
 * that it was not checked.
 *
 * Proposals are product state, kept beside the invitations in
 * `MIADI_IDENTITY_DIR/account-proposals.jsonl`, never on the wheel.
 */

import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { circleFromNode, isRole, localAccountAddress, normalizeGithubHandle, normalizeLocalAccount, permissionsFor, personByLocalAccount, ROLE_LABELS, type LocalAccountHolder, type Role } from "@medicine-wheel/community-identity";
import { communityConfig, identityDir, personByEmail, personByGithubHandle, seatHolderNodes } from "@/lib/identity";
import { isEmailAddress } from "@/lib/mail";
import type { MailResult } from "@/lib/mail";
import { wheel } from "@/lib/wheel";

const run = promisify(execFile);

/** The one host action an approval or a registration may call (D4). */
export const LOCAL_ACCOUNT_HELPER = "/usr/local/sbin/miadi-local-account";

export type ProposalState = "waiting" | "approved" | "declined";

export interface ProposalCheck {
  /** What was looked at: "Email", "GitHub", "Local account", "Role", "Circles", "Relation". */
  what: string;
  result: "ok" | "problem" | "not_checked";
  detail: string;
}

export interface AccountProposal {
  id: string;
  state: ProposalState;
  name: string;
  email: string;
  github_handle?: string;
  /** `create`: make the Unix user at approval when it does not exist. */
  local_account?: { host: string; user: string; create: boolean };
  role: Role;
  circle_ids: string[];
  /**
   * How this proposal relates to another person or proposal, decided by the
   * proposer and shown on the card: `second_person` is a seat of its own,
   * related to `to` (a person id or a proposal id).
   */
  relation?: { kind: "second_person"; to: string; note: string };
  note?: string;
  proposed_by: { id: string; name: string };
  created_at: string;
  checks: ProposalCheck[];
  checked_at: string;
  decided?: { by: { id: string; name: string }; at: string; note?: string };
  /** What approval made: the person (on the wheel before they arrive), the activation code, the mail, the local account. */
  outcome?: { person_id: string; invitation_code: string; link: string; delivery: MailResult | null; local_account?: string };
}

export type NewProposal = Pick<AccountProposal, "name" | "email" | "github_handle" | "local_account" | "role" | "circle_ids" | "relation" | "note" | "proposed_by">;

class JsonlProposalStore {
  constructor(private readonly file: string) {}

  list(): AccountProposal[] {
    if (!existsSync(this.file)) return [];
    return readFileSync(this.file, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l) as AccountProposal);
  }

  get(id: string): AccountProposal | null {
    return this.list().find((p) => p.id === id) ?? null;
  }

  put(proposal: AccountProposal): AccountProposal {
    const all = this.list();
    const i = all.findIndex((p) => p.id === proposal.id);
    if (i < 0) all.push(proposal);
    else all[i] = proposal;
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file, all.map((p) => JSON.stringify(p)).join("\n") + "\n");
    return proposal;
  }
}

let store: JsonlProposalStore | null = null;
export function proposals(): JsonlProposalStore {
  if (!store) store = new JsonlProposalStore(join(identityDir(), "account-proposals.jsonl"));
  return store;
}

/** This server's host name: the host a local account is checked and created on. */
export function thisHost(): string {
  return hostname().trim().toLowerCase();
}

/**
 * Who holds a local account, as the wheel answers it (`personByLocalAccount`, jgwill/medicine-wheel#190):
 * `person`, `none`, `several` or `not_an_account`, each that names nobody with its reason. `exceptId`
 * leaves one person out, for "does anyone else hold it?" before writing it (miadisabelle/mightyeagle#48).
 */
export async function localAccountHolder(account: { host: string; user: string }, exceptId?: string): Promise<LocalAccountHolder> {
  return personByLocalAccount(await seatHolderNodes(), account, exceptId ? { exceptId } : {});
}

/**
 * Why an account cannot be given to a person, or null when nobody else holds it. `several` is refused,
 * never settled: the wheel names the holders and an admin chooses among them.
 */
export function localAccountRefusal(holder: LocalAccountHolder): string | null {
  switch (holder.found) {
    case "none":
      return null;
    case "person":
      return `${localAccountAddress(holder.account)} already acts for ${holder.person.name}`;
    case "several":
    case "not_an_account":
      return holder.message;
  }
}

/** The Unix user on this host, from the passwd database, or null. */
export async function unixUser(user: string): Promise<{ uid: number; home: string; shell: string } | null> {
  try {
    const { stdout } = await run("getent", ["passwd", user]);
    const [, , uid, , , home, shell] = stdout.trim().split(":");
    return { uid: Number(uid), home, shell };
  } catch {
    return null;
  }
}

/** The GitHub account behind a handle, read with the Factory's token when the host has one. */
async function githubUser(handle: string): Promise<{ status: number; login?: string; id?: number; type?: string; name?: string | null; created_at?: string }> {
  const token = process.env.MIADI_FACTORY_GITHUB_TOKEN?.trim();
  try {
    const res = await fetch(`https://api.github.com/users/${encodeURIComponent(handle)}`, {
      headers: { accept: "application/vnd.github+json", "user-agent": "miadi-account-proposals", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { status: res.status };
    const j = (await res.json()) as { login: string; id: number; type: string; name: string | null; created_at: string };
    return { status: 200, login: j.login, id: j.id, type: j.type, name: j.name, created_at: j.created_at };
  } catch {
    return { status: 0 };
  }
}

/**
 * What a person deciding this proposal should see: each check with its result,
 * and what no check covers. A check that could not run says so; it never
 * reads as passed.
 */
export async function checkProposal(p: Pick<AccountProposal, "email" | "github_handle" | "local_account" | "role" | "circle_ids" | "relation">): Promise<ProposalCheck[]> {
  const checks: ProposalCheck[] = [];

  if (!isEmailAddress(p.email)) checks.push({ what: "Email", result: "problem", detail: `${p.email} is not an address` });
  else {
    const holder = await personByEmail(p.email);
    checks.push(holder ? { what: "Email", result: "problem", detail: `${p.email} already belongs to ${holder.name} on the wheel` } : { what: "Email", result: "ok", detail: `${p.email} is an address no person on the wheel holds` });
  }
  checks.push({ what: "Email", result: "not_checked", detail: "Whether the address reaches this person and is theirs. The invitation is mailed only after approval." });

  if (p.github_handle) {
    const handle = normalizeGithubHandle(p.github_handle);
    if (!handle) checks.push({ what: "GitHub", result: "problem", detail: `${p.github_handle} is not a GitHub login` });
    else {
      const gh = await githubUser(handle);
      if (gh.status === 200) checks.push({ what: "GitHub", result: "ok", detail: `@${gh.login} exists: ${gh.type}, id ${gh.id}${gh.name ? `, named "${gh.name}"` : ""}, since ${gh.created_at?.slice(0, 10)}` });
      else if (gh.status === 404) checks.push({ what: "GitHub", result: "problem", detail: `GitHub has no account @${handle}` });
      else checks.push({ what: "GitHub", result: "not_checked", detail: `GitHub did not answer for @${handle} (${gh.status || "no connection"})` });
      const holder = await personByGithubHandle(handle);
      if (holder) checks.push({ what: "GitHub", result: "problem", detail: `@${handle} already belongs to ${holder.name} on the wheel` });
      checks.push({ what: "GitHub", result: "not_checked", detail: `Whether @${handle} belongs to this person. Nothing asked GitHub to prove it.` });
    }
  } else checks.push({ what: "GitHub", result: "not_checked", detail: "No GitHub handle proposed" });

  if (p.local_account) {
    const account = normalizeLocalAccount(p.local_account);
    if (!account) checks.push({ what: "Local account", result: "problem", detail: `${p.local_account.user}@${p.local_account.host} is not a host and user name` });
    else if (account.host !== thisHost()) checks.push({ what: "Local account", result: "not_checked", detail: `${account.user}@${account.host} is on another host; this server checks only ${thisHost()}` });
    else {
      const unix = await unixUser(account.user);
      if (unix && unix.uid < 1000) checks.push({ what: "Local account", result: "problem", detail: `${account.user} is a system account (uid ${unix.uid})` });
      else if (unix) checks.push({ what: "Local account", result: "ok", detail: `${account.user} exists on ${account.host} (uid ${unix.uid}, home ${unix.home})${p.local_account.create ? "; nothing to create" : ""}` });
      else if (p.local_account.create) checks.push({ what: "Local account", result: "ok", detail: `${account.user} does not exist on ${account.host}; approval creates it with ${LOCAL_ACCOUNT_HELPER}` });
      else checks.push({ what: "Local account", result: "problem", detail: `${account.user} does not exist on ${account.host} and the proposal does not ask to create it` });
      const refusal = localAccountRefusal(await localAccountHolder(account));
      if (refusal) checks.push({ what: "Local account", result: "problem", detail: refusal });
      if (unix) checks.push({ what: "Local account", result: "not_checked", detail: `Who uses ${account.user} today and what its home holds. At approval its shell receives this person's token, and its sessions name this person.` });
    }
  } else checks.push({ what: "Local account", result: "not_checked", detail: "No local account proposed" });

  if (!isRole(p.role)) checks.push({ what: "Role", result: "problem", detail: `${String(p.role)} is not a role` });
  else {
    const perms = permissionsFor(p.role, await communityConfig().get());
    checks.push({ what: "Role", result: "ok", detail: `${ROLE_LABELS[p.role]}: ${perms.includes("*") ? "everything" : perms.map((x) => x.replace(/_/g, " ")).join(", ")}` });
  }

  if (!p.circle_ids.length) checks.push({ what: "Circles", result: "problem", detail: "An invitation opens at least one circle" });
  for (const id of p.circle_ids) {
    const circle = circleFromNode(await wheel().nodes.get(id).catch(() => null));
    checks.push(circle ? { what: "Circles", result: "ok", detail: `${circle.name} (${id})` } : { what: "Circles", result: "problem", detail: `No circle ${id}` });
  }

  if (p.relation) checks.push({ what: "Relation", result: "ok", detail: `A person of their own, related to ${p.relation.to}: ${p.relation.note}` });
  return checks;
}

export const hasProblem = (checks: ProposalCheck[]) => checks.some((c) => c.result === "problem");

/** The approved proposal whose activation code this is, or null: registering with it activates that person. */
export function proposalByActivationCode(code: string): AccountProposal | null {
  const wanted = code.trim().toUpperCase();
  return proposals().list().find((p) => p.state === "approved" && p.outcome?.invitation_code === wanted && p.outcome.person_id) ?? null;
}

export function newProposal(input: NewProposal, checks: ProposalCheck[]): AccountProposal {
  const now = new Date().toISOString();
  return { id: `proposal:${randomUUID()}`, state: "waiting", ...input, created_at: now, checks, checked_at: now };
}

/**
 * Run the local-account helper as root. `create <user>` makes the Unix user
 * with a lingering tide daemon; `bind <user> <person>` writes the person's
 * id and token (stdin) to ~/.miadi/person.env. Nothing else on the host is
 * called from the app (D4).
 */
export async function localAccountHelper(args: ["create", string] | ["bind", string, string], input?: string): Promise<string> {
  const child = execFile("sudo", ["-n", LOCAL_ACCOUNT_HELPER, ...args], { timeout: 120_000 });
  let out = "";
  let err = "";
  child.stdout?.on("data", (d) => (out += d));
  child.stderr?.on("data", (d) => (err += d));
  if (input !== undefined) child.stdin?.end(input);
  else child.stdin?.end();
  const code: number = await new Promise((resolve) => child.on("close", (c) => resolve(c ?? 1)));
  if (code !== 0) throw new Error(`${LOCAL_ACCOUNT_HELPER} ${args[0]} ${args[1]} failed (${code}): ${err.trim() || out.trim()}`);
  return out.trim();
}
