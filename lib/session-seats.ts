/**
 * What the doors say of a participation beside the wheel's record (jgwill/Miadi#1124): whose voice it is, the address
 * that opens the session, and, from the session's side, the ceremonies it takes part in. Server only.
 */

import { hostname, uptime } from "node:os";
import type { Participation } from "@medicine-wheel/client";
import { circleFromNode, personFromNode } from "@medicine-wheel/community-identity";
import { parseBindingLines, sessionBindingLinePath } from "@miadi/hooks-interpreter";
import { parseTmuxUri, tmuxCitation, tmuxHostMatches } from "@miadi/inquiry-weave/references";
import { readFileSync } from "node:fs";
import { sessionDataRoot } from "@/app/chronicle/lib/episodeSessions";
import { ceremonyReader } from "@/lib/ceremony-access";
import { shownAccounts } from "@/lib/cockpit-accounts";
import { listingSourcesFor } from "@/lib/cockpit-viewer";
import type { Identity } from "@/lib/identity";
import { seatRun, seatRuns, type CeremonyHeld, type SeatView } from "@/lib/session-seat-words";
import { cockpitShowsTmux } from "@/lib/tmux-info";
import { wheel } from "@/lib/wheel";

interface BoundLine {
  at?: unknown;
  event?: unknown;
  user?: unknown;
  tmux?: { session?: unknown } | null;
}

/** What this host's hooks wrote of a session, oldest first. Empty when they wrote nothing. */
function linesHere(sessionId: string): BoundLine[] {
  const path = sessionBindingLinePath(sessionId, sessionDataRoot());
  if (!path) return [];
  try {
    return parseBindingLines(readFileSync(path, "utf8")) as BoundLine[];
  } catch {
    return [];
  }
}

/** The account a session of this host runs in, and its tmux session now, from its own binding line. */
function boundHere(sessionId: string): { account?: string; tmux?: string } {
  const lines = linesHere(sessionId);
  const user = lines.findLast((line) => typeof line.user === "string" && line.user)?.user as string | undefined;
  const tmux = lines.findLast((line) => typeof line.tmux?.session === "string" && line.tmux.session)?.tmux?.session as string | undefined;
  return { ...(user ? { account: user } : {}), ...(tmux ? { tmux } : {}) };
}

/**
 * True when the record says a session of this host runs and it cannot: the newest line its hooks wrote is its end, or
 * is older than this host's last start. A session that comes back writes a line, so this says nothing of one that
 * did. Of a session of another host, or one with no line, nothing is known, and the record stands.
 */
export function goneFromHere(one: Participation, thisHost = hostname(), startedAt = Date.now() - uptime() * 1000): boolean {
  if (!seatRuns(seatRun(one)) || !one.session.host || !tmuxHostMatches(one.session.host, thisHost)) return false;
  const last = linesHere(one.session.session_id).findLast((line) => typeof line.at === "string" && !Number.isNaN(Date.parse(line.at)));
  return !!last && (last.event === "session.end" || Date.parse(last.at as string) < startedAt);
}

/**
 * `miadi-tmux://<account>@<host>:<session>`, or null when the record does not say enough. The participation's own
 * account comes first. For a session of this host the binding line knows it, and its name after a rename.
 */
export function sessionAddress(session: Participation["session"], thisHost = hostname()): string | null {
  const { host, account } = session as { host?: string; account?: string };
  if (!host) return null;
  const here = tmuxHostMatches(host, thisHost) ? boundHere(session.session_id) : {};
  const user = account ?? here.account;
  const tmux = here.tmux ?? session.tmux;
  if (!user || !tmux) return null;
  const address = tmuxCitation({ account: user, host: host.split(".")[0]!.toLowerCase(), session: tmux });
  return parseTmuxUri(address) ? address : null;
}

/** What each participation's reader is told beside it, by participation id. */
export async function seatsOf(identity: Identity, participations: readonly Participation[]): Promise<Record<string, SeatView>> {
  const voices = [...new Set(participations.map((one) => one.speaks_as))];
  const who = new Map(
    await Promise.all(
      voices.map(async (id) => {
        const person = personFromNode(await wheel().nodes.get(id).catch(() => null));
        return [id, person ? { name: person.name, being: person.being === "agent" ? ("agent" as const) : ("human" as const) } : undefined] as const;
      }),
    ),
  );
  const addresses = new Map(participations.map((one) => [one.id, sessionAddress(one.session)] as const));
  const shown = [...addresses.values()].some(Boolean) ? await shownAccounts(listingSourcesFor(identity)).catch(() => null) : null;
  return Object.fromEntries(
    participations.map((one) => {
      const address = addresses.get(one.id);
      const parsed = address ? parseTmuxUri(address) : null;
      const voice = who.get(one.speaks_as);
      return [one.id, { ...(voice ? { who: voice } : {}), ...(address ? { address, opens: !!parsed && !!shown && cockpitShowsTmux(parsed, shown) } : {}) }];
    }),
  );
}

/**
 * The participation as this reader may have it. The folder it works in and the line that brings it back are a
 * matter between a session and its own account: another reader of the ceremony learns that it takes part, no more.
 * `gone` is added for every reader when the record says it runs and this host knows that it does not.
 */
export function forReader(identity: Identity, record: Participation): Participation & { gone?: true } {
  const one = goneFromHere(record) ? { ...record, gone: true as const } : record;
  if (identity.system || identity.person.role === "admin" || one.speaks_as === identity.person.id) return one;
  const { resumption: _resumption, session, ...rest } = one;
  const { cwd: _cwd, resume_command: _resume, inventory_record: _record, ...open } = session;
  return { ...rest, session: open };
}

/** The ceremonies one session takes part in, those this reader may read, each with what tells it from another. */
export async function ceremoniesOfSession(identity: Identity, sessionId: string): Promise<{ participations: Participation[]; ceremonies: Record<string, CeremonyHeld> }> {
  const { items } = await wheel().participations.list({ session_id: sessionId, limit: "all" });
  const reads = ceremonyReader(identity, { agentView: true });
  const ceremonies: Record<string, CeremonyHeld> = {};
  await Promise.all(
    [...new Set(items.map((one) => one.ceremony_id))].map(async (id) => {
      const ceremony = await wheel().ceremonies.get(id);
      if (!ceremony || !(await reads(ceremony))) return;
      const circle = ceremony.circle_id ? circleFromNode(await wheel().nodes.get(ceremony.circle_id).catch(() => null)) : null;
      ceremonies[id] = { type: ceremony.type, timestamp: ceremony.timestamp, ...(circle ? { circle: { id: circle.id, name: circle.name } } : {}) };
    }),
  );
  return { participations: items.filter((one) => ceremonies[one.ceremony_id]).map((one) => forReader(identity, one)), ceremonies };
}
