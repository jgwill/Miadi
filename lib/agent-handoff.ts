/**
 * The hand-off: a facilitator's revision or approval in a talking circle
 * reaches the agent who spoke the Page post it answers, without anyone
 * carrying the message by hand.
 *
 * On 2026-10-01 the episode 548 post went from Guillaume's revision to the
 * permalink, but only after two hand-carries: he told Kherix in its pane, that
 * session was full, and Mia wrote a brief and started a fresh Kherix. What
 * worked was a fresh session of the agent who spoke the version, given a
 * brief. This module does that step.
 *
 * The settings live in one file, read on every hand-off, so editing it turns
 * the hand-off off or on with no deploy and no restart:
 *
 *   MIADI_AGENT_HANDOFF_FILE (default /srv/miadi/agent-handoff.json)
 *   {
 *     "enabled": true,
 *     "miadi_url": "https://miadi.tail3b11eb.ts.net",
 *     "doors": {
 *       "<agent person id>": {
 *         "name": "Kherix", "kind": "hermes-api", "url": "http://127.0.0.1:8643",
 *         "key_file": "/home/mia/.hermes/.env", "key_var": "API_SERVER_KEY"
 *       }
 *     }
 *   }
 *
 * A missing or unreadable file means off. Every hand-off, sent or not, is
 * appended to MIADI_AGENT_HANDOFF_LOG (default /srv/miadi/agent-handoff/handoffs.jsonl),
 * and the ceremony room shows it under the turn that caused it.
 */

import { appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { parsePagePost, type PagePost } from "@/lib/page-post";

export type HandoffKind = "revision" | "publish";
export type HandoffStatus = "sent" | "off" | "no-door" | "failed";

export interface Door {
  name: string;
  kind: "hermes-api";
  url: string;
  key_file?: string;
  key_var?: string;
}

export interface HandoffSettings {
  enabled: boolean;
  miadi_url: string;
  doors: Record<string, Door>;
}

export interface HandoffRecord {
  id: string;
  at: string;
  kind: HandoffKind;
  ceremony_id: string;
  /** The turn that caused it: the revision turn, or the turn that was approved. */
  turn_id: string;
  /** The Page post turn it answers. */
  post_turn_id: string;
  version: string | null;
  agent_id: string;
  agent_name: string;
  status: HandoffStatus;
  /** Why it was not sent, or the run it started. */
  detail: string;
  run_id?: string;
}

export interface TurnLike {
  id: string;
  timestamp: string;
  speaker?: string;
  prose?: string;
  description?: string;
}

const SETTINGS_FILE = () => process.env.MIADI_AGENT_HANDOFF_FILE || "/srv/miadi/agent-handoff.json";
const LOG_FILE = () => process.env.MIADI_AGENT_HANDOFF_LOG || "/srv/miadi/agent-handoff/handoffs.jsonl";

export async function handoffSettings(): Promise<HandoffSettings> {
  try {
    const raw = JSON.parse(await readFile(/*turbopackIgnore: true*/ SETTINGS_FILE(), "utf8")) as Partial<HandoffSettings>;
    return {
      enabled: raw.enabled === true,
      miadi_url: typeof raw.miadi_url === "string" && raw.miadi_url ? raw.miadi_url.replace(/\/+$/, "") : "https://miadi.tail3b11eb.ts.net",
      doors: raw.doors && typeof raw.doors === "object" ? raw.doors : {},
    };
  } catch {
    return { enabled: false, miadi_url: "https://miadi.tail3b11eb.ts.net", doors: {} };
  }
}

const said = (t: TurnLike) => t.prose ?? t.description ?? "";

/** "Revision for v2: …" is what the room's "Ask for a revision" button writes. */
export function revisionVersion(text: string): { version: string | null } | null {
  const m = /^\s*Revision for\s+(v\d+|this post)\b/i.exec(text);
  if (!m) return null;
  return { version: /^v\d+$/i.test(m[1]) ? m[1].toLowerCase() : null };
}

/** The Page post turn a revision answers: the asked version, else the latest proposal before it. */
export function postTurnFor(turns: TurnLike[], before: string, version: string | null): { turn: TurnLike; post: PagePost } | null {
  const cutoff = Date.parse(before);
  const proposals = turns
    .filter((t) => Date.parse(t.timestamp) <= cutoff)
    .map((t) => ({ turn: t, post: parsePagePost(said(t)) }))
    .filter((x): x is { turn: TurnLike; post: PagePost } => x.post?.kind === "proposal")
    .sort((a, b) => Date.parse(b.turn.timestamp) - Date.parse(a.turn.timestamp));
  return proposals.find((p) => !version || (p.post.version ?? "").toLowerCase() === version) ?? proposals[0] ?? null;
}

function nextVersion(version: string | undefined): string {
  const n = /^v(\d+)$/i.exec(version ?? "");
  return n ? `v${Number(n[1]) + 1}` : "the next version";
}

interface BriefContext {
  ceremonyId: string;
  circleName: string | null;
  episodePath: string | null;
  episodeNumber: number | null;
  miadiUrl: string;
  agentName: string;
  facilitatorName: string;
  post: PagePost;
  postTurn: TurnLike;
}

function where(c: BriefContext): string {
  return [
    `- Ceremony: ${c.ceremonyId} (${c.miadiUrl}/ceremony/${c.ceremonyId})${c.circleName ? `, circle "${c.circleName}"` : ""}`,
    c.episodePath ? `- Episode: miadi-chronicle://${c.episodeNumber ?? c.episodePath}, folder ${c.episodePath} under $MIADI_CHRONICLE_ROOT` : null,
    `- The version: ${c.post.version ?? "unversioned"}, turn ${c.postTurn.id}, spoken by you at ${c.postTurn.timestamp}${c.post.image ? `, image ${c.post.image}` : ""}`,
    `- Read the whole circle first: GET ${c.miadiUrl}/api/ceremony/${c.ceremonyId} with your own Miadi token.`,
  ].filter(Boolean).join("\n");
}

export function revisionBrief(c: BriefContext & { revision: string }): string {
  return `${c.agentName}, this is Miadi. ${c.facilitatorName} asked for a revision of the Page post you proposed in a talking circle. This is a fresh session for that one task.

## Where
${where(c)}

## What ${c.facilitatorName} said, verbatim
> ${c.revision.replace(/\n/g, "\n> ")}

## Your task
1. Load the skill miadi-facebook-page-stewardship and follow it.
2. Make the revision he asked for. Keep the files in the episode folder, beside the earlier versions.
3. Speak the whole post, revised, as one new turn in this ceremony, with your own Miadi token
   (POST ${c.miadiUrl}/api/ceremony/${c.ceremonyId}/turns {"said": …}), in the Page post form:
   first line "Page post · ${c.post.page}${c.post.pageUrl ? ` · ${c.post.pageUrl}` : ""}", then "Version: ${nextVersion(c.post.version)}",
   "Image: <url>" when there is one, a blank line, then the exact post text.
4. Do not publish. Publishing waits for ${c.facilitatorName}'s approval of the new version in this circle.
   If you cannot finish, speak one short turn in the circle that says what stopped you.`;
}

export function publishBrief(c: BriefContext): string {
  return `${c.agentName}, this is Miadi. ${c.facilitatorName} approved a Page post you proposed in a talking circle. This is a fresh session for that one task.

## Where
${where(c)}

## Your task
1. Check the approval: in GET ${c.miadiUrl}/api/ceremony/${c.ceremonyId}, turn ${c.postTurn.id} must show facilitator_witnessed: true.
   If it does not, stop and speak one short turn that says so.
2. Load the skill miadi-facebook-page-publishing and publish exactly that version, ${c.post.version ?? "as spoken"}, on ${c.post.page}${c.post.pageUrl ? ` (${c.post.pageUrl})` : ""}. Change nothing in it.
3. Speak the receipt as a turn in this ceremony with your own Miadi token:
   "Page post published · <permalink>", then "Version: ${c.post.version ?? ""}".
   If publishing fails, speak one short turn that says what stopped you.`;
}

async function doorKey(door: Door): Promise<string | null> {
  if (!door.key_file || !door.key_var) return null;
  try {
    const text = await readFile(door.key_file, "utf8");
    const line = text.split("\n").reverse().find((l) => l.replace(/^export\s+/, "").startsWith(`${door.key_var}=`));
    return line ? line.replace(/^export\s+/, "").slice(door.key_var.length + 1).trim().replace(/^["']|["']$/g, "") || null : null;
  } catch {
    return null;
  }
}

async function deliver(door: Door, brief: string): Promise<{ ok: true; runId: string } | { ok: false; detail: string }> {
  if (door.kind !== "hermes-api") return { ok: false, detail: `${door.name}'s door is of an unknown kind (${door.kind})` };
  const key = await doorKey(door);
  if (!key) return { ok: false, detail: `${door.name}'s API key could not be read` };
  try {
    const res = await fetch(`${door.url.replace(/\/+$/, "")}/v1/runs`, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ input: brief }),
      signal: AbortSignal.timeout(15_000),
    });
    const body = (await res.json().catch(() => ({}))) as { run_id?: string; id?: string; error?: { message?: string } | string };
    if (!res.ok) {
      const reason = typeof body.error === "string" ? body.error : body.error?.message;
      return { ok: false, detail: `${door.name}'s API answered ${res.status}${reason ? `: ${reason}` : ""}` };
    }
    return { ok: true, runId: body.run_id ?? body.id ?? "unknown" };
  } catch (err) {
    return { ok: false, detail: `${door.name}'s API could not be reached (${err instanceof Error ? err.message : String(err)})` };
  }
}

async function record(r: HandoffRecord): Promise<HandoffRecord> {
  try {
    await mkdir(dirname(LOG_FILE()), { recursive: true });
    await appendFile(LOG_FILE(), `${JSON.stringify(r)}\n`, { mode: 0o600 });
  } catch (err) {
    console.error("[agent-handoff] could not record", err);
  }
  return r;
}

/** Every hand-off a ceremony caused, oldest first. */
export async function handoffsFor(ceremonyId: string): Promise<HandoffRecord[]> {
  try {
    return (await readFile(/*turbopackIgnore: true*/ LOG_FILE(), "utf8"))
      .split("\n")
      .filter(Boolean)
      .map((line) => { try { return JSON.parse(line) as HandoffRecord; } catch { return null; } })
      .filter((r): r is HandoffRecord => !!r && r.ceremony_id === ceremonyId);
  } catch {
    return [];
  }
}

/**
 * Hand a revision or an approval to the agent who spoke the post. Never throws:
 * the turn or the witness is already stored, and the room shows the record.
 */
export async function handOff(args: {
  kind: HandoffKind;
  turnId: string;
  postTurn: TurnLike;
  post: PagePost;
  ceremonyId: string;
  circleName: string | null;
  episodePath: string | null;
  episodeNumber: number | null;
  facilitatorName: string;
  agentName: string;
  revision?: string;
}): Promise<HandoffRecord> {
  const agentId = args.postTurn.speaker ?? "";
  const base = {
    id: `handoff:${randomUUID()}`,
    at: new Date().toISOString(),
    kind: args.kind,
    ceremony_id: args.ceremonyId,
    turn_id: args.turnId,
    post_turn_id: args.postTurn.id,
    version: args.post.version ?? null,
    agent_id: agentId,
    agent_name: args.agentName,
  };
  try {
    const settings = await handoffSettings();
    if (!settings.enabled) return record({ ...base, status: "off", detail: "The hand-off is turned off" });
    const door = settings.doors[agentId];
    if (!door) return record({ ...base, status: "no-door", detail: `No door is recorded for ${args.agentName}` });
    const context: BriefContext = {
      ceremonyId: args.ceremonyId,
      circleName: args.circleName,
      episodePath: args.episodePath,
      episodeNumber: args.episodeNumber,
      miadiUrl: settings.miadi_url,
      agentName: door.name,
      facilitatorName: args.facilitatorName,
      post: args.post,
      postTurn: args.postTurn,
    };
    const brief = args.kind === "revision" ? revisionBrief({ ...context, revision: args.revision ?? "" }) : publishBrief(context);
    const sent = await deliver(door, brief);
    return record(sent.ok
      ? { ...base, agent_name: door.name, status: "sent", detail: `Sent to ${door.name}`, run_id: sent.runId }
      : { ...base, agent_name: door.name, status: "failed", detail: sent.detail });
  } catch (err) {
    return record({ ...base, status: "failed", detail: err instanceof Error ? err.message : String(err) });
  }
}
