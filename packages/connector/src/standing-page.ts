/**
 * The person's own page for their standing permission to steer (jgwill/Miadi#1306): what it lets their
 * assistants do, the accounts it reaches now, the steers sent under it, and the control that gives or
 * ends it. It is a browser form outside the MCP channel, signed in with the person's Miadi token, so an
 * assistant cannot give itself the permission: no tool writes one.
 */
import express, { type Express, type Request, type Response } from "express";
import { escapeHtml } from "@miadi/node-service-kit/format";
import { ARROW_UP_RIGHT_ICON, CIRCLE_CHECK_PATHS, CIRCLE_X_PATHS, DASHED_PATHS, DELIVERY_WORDS, glyph, KEY_ICON, logDecision, page, svgIcon, TERMINAL_PATHS, type ApprovalDeps } from "./approve.js";
import { MiadiUnavailable, type MiadiPerson } from "./people.js";
import { isPersonId } from "./provider-policy.js";
import { current, type Actor, type ConnectorRecord } from "./records.js";
import { readSteerDelivery } from "./runtime-steer.js";
import { endStanding, giveStanding, standingPermissionOf, steersUnder } from "./standing-steer.js";
import { AGENT_COMMANDS } from "./steer.js";

/** How long the page waits for Miadi to list the sessions the person reaches: the page is readable without it. */
const LIST_TIMEOUT_MS = 10_000;
const STEERS_SHOWN = 20;

const CSS = `
.standing .now{display:grid;grid-template-columns:1rem 1fr;gap:.5rem;align-items:start;margin:.4rem 0}
.standing .on .glyph{color:var(--live)}
.standing .facts{display:flex;flex-wrap:wrap;column-gap:.5rem;color:var(--muted);font:.85rem ui-monospace,monospace;overflow-wrap:anywhere}
.standing .facts>*+*::before{content:"·";margin-right:.5rem}
.standing ul{list-style:none;margin:.6rem 0 0;padding:0;display:grid;grid-template-columns:minmax(0,1fr);gap:.4rem}
.standing .seat{display:flex;align-items:center;gap:.6rem;width:100%;min-height:40px;padding:5px 10px;border:1px solid var(--line);border-radius:.4rem;background:transparent;color:var(--fg);font:inherit;text-align:left;box-sizing:border-box}
.standing .seat>svg{flex:0 0 auto;margin:0}
.standing .seat .body{display:flex;flex-direction:column;flex:1;min-width:0}
.standing .seat .name{font-family:ui-monospace,monospace;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.standing button.seat .name{color:var(--accent)}
.standing button.seat>svg:last-child{color:var(--accent)}
.standing .seat .said{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.standing .seat.stopped .glyph{color:var(--err,#b00020)}
.standing button.seat:hover{background:color-mix(in srgb,var(--accent) 12%,transparent)}
.standing button:active{transform:scale(.94)}
.standing button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.standing button.act{display:inline-flex;align-items:center;gap:.5rem;min-height:40px}
.standing button.act svg{flex:0 0 auto}
.standing textarea{min-height:4.5rem}
:root{--live:#1f7a45}
@media (prefers-color-scheme:dark){:root{--live:#6cc28a}}
@media (prefers-reduced-motion:reduce){.standing button:active{transform:none}}`;

const utc = (at: string) => `<time datetime="${escapeHtml(at)}">${escapeHtml(at.slice(0, 16).replace("T", " "))} UTC</time>`;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export function registerStandingRoutes(app: Express, deps: ApprovalDeps): void {
  const form = express.urlencoded({ extended: false, limit: "16kb" });
  const send = (res: Response, status: number, html: string) => void res.status(status).set("Cache-Control", "no-store").type("html").send(html);
  const signIn = (error?: string) =>
    page(
      "Your standing permission to steer",
      `<h1>Your standing permission to steer</h1><p>It lets the assistants you connected send a correction to your running sessions without asking you each time. Sign in to read it, give it or end it.</p>
${error ? `<p class="err" role="alert">${escapeHtml(error)}</p>` : ""}
<form method="post" class="standing"><label for="t">Your Miadi person token</label><input id="t" name="person_token" type="password" autocomplete="off" required>
<div class="row"><button class="primary act" type="submit">${KEY_ICON}Sign in</button></div></form>`,
      CSS,
    );

  app.get("/steering", (_req: Request, res: Response) => send(res, 200, signIn()));
  app.post("/steering", form, async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, string>;
    const token = String(body.person_token ?? "").trim();
    let person: MiadiPerson | null;
    try {
      person = await deps.identify(token);
    } catch (error) {
      if (!(error instanceof MiadiUnavailable)) throw error;
      return send(res, 503, signIn("Miadi could not be reached. Try again in a minute."));
    }
    if (!person) return send(res, 401, signIn("Miadi did not recognise that person token."));
    if (!isPersonId(person.id)) return send(res, 403, signIn("A service token has no standing permission; a person gives their own."));
    if (person.api_tier !== "write") return send(res, 403, signIn("Steering a session needs Miadi's write tier, which this account does not have."));

    const actor: Actor = { person_id: person.id, name: person.name, client_id: "steering-page" };
    const records = () => current(deps.ledger.all());
    let said = "";
    if (body.standing === "on") {
      const before = standingPermissionOf(records(), person.id);
      const note = String(body.note ?? "").trim().slice(0, 1000);
      const given = before ?? giveStanding(deps.ledger, actor, note || undefined);
      if (!before) logDecision(deps, { phase: "standing_steer_given", person: person.id, record: given.id });
      said = before ? "Nothing changed: the permission was already on." : "The permission is on. Your assistants can steer now.";
    } else if (body.standing === "off") {
      const before = standingPermissionOf(records(), person.id);
      if (before) {
        const { record, inboxes } = endStanding(deps.ledger, records(), deps.steeringRuntime, before.id, { actor, reason: "Ended on the steering page." });
        const withdrawn = inboxes.reduce((n, x) => n + x.revoked.length, 0);
        logDecision(deps, { phase: "standing_steer_ended", person: person.id, record: record.id });
        said = `The permission is off. ${withdrawn ? `${plural(withdrawn, "correction")} not read yet ${withdrawn === 1 ? "was" : "were"} withdrawn.` : "No correction was waiting."}`;
      } else said = "Nothing changed: the permission was already off.";
    } else if (body.standing !== undefined) return send(res, 400, signIn("That is not a choice this page offers. Nothing was changed."));

    const accounts = await accountsOf(deps, person);
    send(res, 200, standingHtml(deps, person, token, records(), accounts, said));
  });
}

interface AccountReached {
  user: string;
  host?: string;
  agents: number;
  holds: string;
}

/** The accounts whose running agents Miadi lets this person type to now, or why they could not be listed. */
async function accountsOf(deps: ApprovalDeps, person: MiadiPerson): Promise<AccountReached[] | null> {
  try {
    const rows = await deps.miadi.request(person.token, "GET", "/api/tide/terminals", undefined, LIST_TIMEOUT_MS);
    const by = new Map<string, AccountReached>();
    for (const r of Array.isArray(rows) ? (rows as Array<Record<string, any>>) : []) {
      if (typeof r?.account?.user !== "string" || !AGENT_COMMANDS.includes(String(r.command)) || r.reach?.capability === "session_witness") continue;
      const key = `${r.account.user}@${r.account.host ?? ""}`;
      const seen = by.get(key) ?? { user: r.account.user, ...(typeof r.account.host === "string" ? { host: r.account.host } : {}), agents: 0, holds: r.reach?.capability === "session_full" && r.reach?.owner ? `${r.reach.owner} trusts you with it` : "your own account" };
      seen.agents += 1;
      by.set(key, seen);
    }
    return [...by.values()].sort((a, b) => b.agents - a.agents);
  } catch {
    return null;
  }
}

function standingHtml(deps: ApprovalDeps, person: MiadiPerson, token: string, records: ConnectorRecord[], accounts: AccountReached[] | null, said: string): string {
  const permission = standingPermissionOf(records, person.id);
  const hidden = `<input type="hidden" name="person_token" value="${escapeHtml(token)}">`;
  const mine = records.filter((r) => r.kind === "session_steer_request" && r.actor.person_id === person.id && (r.body as Record<string, unknown>).standing_permission);
  const note = permission ? (permission.body as Record<string, unknown>).note : undefined;

  const state = permission
    ? `<div class="now on">${glyph("On", CIRCLE_CHECK_PATHS)}<div><strong>On</strong><div class="facts"><span>since ${utc(permission.created_at)}</span><span>${plural(steersUnder(records, permission.id).length, "steer")} sent</span></div></div></div>
${note ? `<p class="muted">Given with this note:</p><blockquote>${escapeHtml(String(note))}</blockquote>` : ""}`
    : `<div class="now">${glyph("Off", DASHED_PATHS)}<div><strong>Off</strong><div class="facts"><span>a steer outside an approved run is refused</span></div></div></div>`;

  const control = permission
    ? `<form method="post">${hidden}<p class="muted">Ending it stops every further steer sent under it, and withdraws the ones no agent has read yet. A correction already read stays read.</p>
<div class="row"><button class="act" type="submit" name="standing" value="off">${svgIcon(CIRCLE_X_PATHS)}End the permission</button></div></form>`
    : `<form method="post">${hidden}<p>Any assistant you connected to Miadi with the right to contribute can then send a correction to a running session of yours with no approval card. Each one is recorded here with its words, and you can end the permission at any time.</p>
<label for="n">Why you give it (optional)</label><textarea id="n" name="note" maxlength="1000"></textarea>
<div class="row"><button class="primary act" type="submit" name="standing" value="on">${svgIcon(CIRCLE_CHECK_PATHS)}Give the permission</button></div></form>`;

  const reached =
    accounts === null
      ? `<p class="muted">Miadi did not list your sessions in time. The permission does not depend on this list.</p>`
      : accounts.length
        ? `<ul>${accounts
            .map((a) => `<li><div class="seat">${glyph("Running agents", TERMINAL_PATHS)}<span class="body"><span class="name">${escapeHtml(a.user)}${a.host ? `@${escapeHtml(a.host)}` : ""}</span><span class="facts"><span>${plural(a.agents, "running agent")}</span><span>${escapeHtml(a.holds)}</span></span></span></div></li>`)
            .join("")}</ul>`
        : `<p class="muted">No running agent is within your reach now.</p>`;

  const steers = mine.slice(-STEERS_SHOWN).reverse().map((r) => {
    const b = r.body as Record<string, unknown>;
    const delivery = deps.steeringRuntime ? readSteerDelivery(deps.steeringRuntime, r) : null;
    const state = delivery?.state ?? String((r.completion_receipt as Record<string, unknown> | undefined)?.steer_status ?? "unknown");
    const stopped = ["unsupported", "expired", "blocked", "duplicate"].includes(state);
    const read = ["delivered_to_agent_context", "acknowledged", "behavior_adjusted"].includes(state);
    const icon = stopped ? glyph("Not delivered", CIRCLE_X_PATHS) : read ? glyph("Reached", CIRCLE_CHECK_PATHS) : glyph("On its way", DASHED_PATHS);
    const words = String(b.instruction ?? "");
    return `<li><form method="post" action="/approve/${encodeURIComponent(r.id)}">${hidden}<button class="seat${stopped ? " stopped" : ""}" type="submit" aria-label="Open the steer sent to ${escapeHtml(String(b.session))}">${icon}<span class="body"><span class="name" title="${escapeHtml(`${b.account}:${b.session}`)}">${escapeHtml(String(b.session))}</span><span class="said" title="${escapeHtml(words.slice(0, 600))}">${escapeHtml(words.slice(0, 200))}</span><span class="facts"><span>${escapeHtml(DELIVERY_WORDS[state] ?? state.replace(/_/g, " "))}</span>${utc(r.created_at)}<span>${escapeHtml(String(b.account))}</span>${r.actor.client_name ? `<span>through ${escapeHtml(r.actor.client_name)}</span>` : ""}</span></span>${ARROW_UP_RIGHT_ICON}</button></form></li>`;
  });

  return page(
    "Your standing permission to steer",
    `<div class="standing"><h1>${escapeHtml(person.name)}'s standing permission to steer</h1>
${said ? `<p role="status"><strong>${escapeHtml(said)}</strong></p>` : ""}
<section class="standard" aria-label="The permission">${state}${control}</section>
<section class="standard" aria-label="What it reaches"><h2>${permission ? "What it reaches now" : "What it would reach now"}</h2><p class="muted">Miadi is asked again at each steer, so an account that stops trusting you is out of reach from then on.</p>${reached}</section>
<section class="standard" aria-label="Steers sent"><h2>Steers sent under it</h2>${steers.length ? `<ul>${steers.join("")}</ul>${mine.length > steers.length ? `<p class="muted">The latest ${steers.length} of ${mine.length}.</p>` : ""}` : `<p class="muted">None yet.</p>`}</section></div>`,
    CSS,
  );
}
