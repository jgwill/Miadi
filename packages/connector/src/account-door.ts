/**
 * A Mission whose session runs in another local account on this host (jgwill/Miadi#1282).
 *
 * A request names `session` and, when that session is not on the factory's own account, `account`:
 * the local user whose tmux server holds it. The connector runs as the factory's account and cannot
 * open that server. Two things reach it:
 *
 * - At approval, Miadi decides whether the approver may write to that session: its terminals route
 *   lists only the sessions the approver reaches, and its steer route judges a preview "as the act it
 *   previews" (lib/session-gate.ts). Nothing is typed by that check.
 * - A steer under the run's grant goes through the host's one door to another account's tide,
 *   `sudo -n /usr/local/sbin/miadi-local-account tide-read|tide-act` (jgwill/Miadi#1165, H8), as a
 *   TmuxLike, so the typed path of ./steer.ts runs unchanged.
 */
import { execFileSync } from "node:child_process";
import { userInfo } from "node:os";

import { MiadiError, type MiadiClient } from "./miadi.js";
import type { PaneInfo, TmuxLike } from "./steer.js";

export const LOCAL_ACCOUNT_DOOR = "/usr/local/sbin/miadi-local-account";
export const ACCOUNT_NAME = /^[a-z_][a-z0-9_-]{0,31}$/;

/** The account this connector runs as: the factory's own. */
export const ownAccount = (): string => userInfo().username;

/** The account a request names when it is not the factory's own, else null. */
export function otherAccountOf(body: Record<string, unknown> | undefined, own: string = ownAccount()): string | null {
  const a = body?.account;
  return typeof a === "string" && a && a !== own ? a : null;
}

type Exec = (file: string, args: string[], options: Record<string, unknown>) => string | Buffer;

/** The text the door types: one line, at most 8000 bytes a part, no control character (the door refuses them). */
export function doorParts(text: string): string[] {
  const line = text.replace(/[\u0000-\u001f\u007f]+/g, " ").trim();
  const parts: string[] = [];
  let part = "";
  for (const ch of line) {
    if (Buffer.byteLength(part + ch) > 8000) {
      parts.push(part);
      part = "";
    }
    part += ch;
  }
  if (part) parts.push(part);
  return parts;
}

/**
 * Another account's sessions as the steer path reads them. Panes are numbered in the order the door
 * lists them, the agent's pane first; a steer bound to a pane id finds it by that id.
 */
export function accountTmux(user: string, { door = process.env.MIADI_LOCAL_ACCOUNT_DOOR || LOCAL_ACCOUNT_DOOR, exec = execFileSync as unknown as Exec } = {}): TmuxLike {
  if (!ACCOUNT_NAME.test(user)) throw new Error(`not an account name: ${user}`);
  const run = (args: string[], input?: string): string =>
    String(exec("sudo", ["-n", door, ...args], { encoding: "utf8", timeout: 30_000, ...(input === undefined ? { stdio: ["ignore", "pipe", "pipe"] } : { input }) }));
  const rows = (): Array<Record<string, unknown>> => {
    const parsed = JSON.parse(run(["tide-read", user, "terminals"]));
    return Array.isArray(parsed) ? parsed : [];
  };
  const targets = new Map<string, string>();
  const paneOf = (target: string): string => {
    if (target.startsWith("%")) return target;
    const id = targets.get(target.replace(/^=/, ""));
    if (!id) throw new Error(`no pane known for ${target} in account ${user}`);
    return id;
  };
  return {
    listPanes(session) {
      const mine = rows().filter((r) => r.session_name === session && typeof r.pane_id === "string");
      const ordered = [...mine.filter((r) => r.command === "claude"), ...mine.filter((r) => r.command !== "claude")];
      return ordered.map((r, i): PaneInfo => {
        const info = { id: String(r.pane_id), window: 0, pane: i, command: String(r.command ?? ""), active: r.pane_active === true };
        targets.set(`${session}:0.${i}`, info.id);
        return info;
      });
    },
    capture(target) {
      const peek = JSON.parse(run(["tide-read", user, "peek", paneOf(target), "40"]));
      return typeof peek.content === "string" ? peek.content : "";
    },
    sendLiteral(target, text) {
      const pane = paneOf(target);
      for (const part of doorParts(text)) run(["tide-act", user, "type", pane], part);
    },
    sendEnter(target) {
      run(["tide-act", user, "key", paneOf(target), "Enter"]);
    },
    available() {
      try {
        rows();
        return true;
      } catch {
        return false;
      }
    },
    listSessions() {
      return [...new Set(rows().map((r) => r.session_name).filter((s): s is string => typeof s === "string"))];
    },
    socketPath: () => null,
  };
}

/**
 * The account a Mission's session runs in, when it is not the factory's own: where its approval sent it (the
 * approver may choose another than the request names, jgwill/Miadi#1301), else what the request names, else where
 * the factory runner delivered it.
 */
export function missionAccountOf(record: { body?: unknown; completion_receipt?: unknown }, delivered?: { account?: string }, own: string = ownAccount()): string | null {
  const body = (record.body ?? {}) as Record<string, unknown>;
  const decided = (record.completion_receipt ?? {}) as Record<string, unknown>;
  const named = [decided.account, body.account, delivered?.account].find((a) => typeof a === "string" && a);
  return otherAccountOf({ account: named }, own);
}

/** Commands that mark a pane as an agent's seat, as the steer path reads them. */
const AGENT_COMMANDS = new Set(["claude", "codex", "copilot", "pi", "gemini", "node"]);

/**
 * The account a request that names only a session means, answered from the sessions Miadi lists for the approver
 * (jgwill/Miadi#1282). A session the factory's own account runs an agent in stays there. Otherwise the one other
 * account that runs an agent in a session of that name is meant; with no agent anywhere, the one other account that
 * holds the session at all, when the factory's own does not. Anything else, or Miadi not answering, names no account.
 */
export async function inferSessionAccount(miadi: MiadiClient, token: string, session: string, own: string = ownAccount()): Promise<string | null> {
  let listed: unknown;
  try {
    listed = await miadi.request(token, "GET", "/api/tide/terminals", undefined, 20_000);
  } catch {
    return null;
  }
  const rows = (Array.isArray(listed) ? listed : []).filter((r: any) => r?.session_name === session && typeof r?.account?.user === "string") as Array<Record<string, any>>;
  const users = (pick: (r: Record<string, any>) => boolean) => [...new Set(rows.filter(pick).map((r) => String(r.account.user)))];
  const withAgent = users((r) => AGENT_COMMANDS.has(String(r.command ?? "")));
  if (withAgent.includes(own)) return null;
  const others = withAgent.filter((u) => u !== own);
  if (others.length === 1) return others[0]!;
  if (others.length > 1) return null;
  const holding = users(() => true);
  if (holding.includes(own)) return null;
  return holding.length === 1 && ACCOUNT_NAME.test(holding[0]!) ? holding[0]! : null;
}

/** `absent`: Miadi lists no such session for the approver in that account, as opposed to refusing them one it lists. */
export type AccountReach = { ok: true; pane: string } | { ok: false; why: string; absent?: true };

/**
 * Whether the approver may send a Mission to `session` of `account`, answered by Miadi as the approver:
 * the session must be among the terminals Miadi lists for them, and a preview of typing there must pass
 * Miadi's write gate. A witness, or a person who holds nothing on the account, is refused there.
 */
export async function approverReaches(miadi: MiadiClient, token: string, account: string, session: string): Promise<AccountReach> {
  const find = async (path: string): Promise<Record<string, any> | undefined> => {
    const listed = await miadi.request(token, "GET", path, undefined, 20_000);
    return ((Array.isArray(listed) ? listed : []) as Array<Record<string, any>>).find((r) => r?.account?.user === account && r?.session_name === session && typeof r?.pane_id === "string");
  };
  let row: Record<string, any> | undefined;
  try {
    // Miadi's listing may be some minutes old: a session not in it is looked for once more, read now.
    row = (await find("/api/tide/terminals")) ?? (await find("/api/tide/terminals?fresh=1"));
  } catch (error) {
    return { ok: false, why: `Miadi could not list the sessions you reach (${error instanceof Error ? error.message : String(error)}). Try again in a minute.` };
  }
  if (!row) return { ok: false, absent: true, why: `Session ${session} of account ${account} is not among the sessions Miadi lets you reach, so no Mission is sent to it in your name.` };
  try {
    // Miadi writes an account as <user>@<host> (lib/tide-account-rows.ts), from the row it listed.
    const address = typeof row.account?.host === "string" && row.account.host ? `${account}@${row.account.host}` : account;
    await miadi.request(token, "POST", "/api/tide/steer", { account: address, pane: row.pane_id, expect_session: session, message: "Miadi factory approval check: a preview, nothing is typed.", preview: true }, 20_000);
  } catch (error) {
    const status = error instanceof MiadiError ? error.status : 0;
    if (status === 0 || status >= 500) return { ok: false, why: `Miadi could not check your access to ${session} of account ${account} (${error instanceof Error ? error.message : String(error)}). Try again in a minute.` };
    return { ok: false, why: `Miadi refuses you writing to ${session} of account ${account} (${status}): a person who only observes that session, or holds nothing on it, cannot send it a Mission.` };
  }
  return { ok: true, pane: String(row.pane_id) };
}
