/**
 * The doors to a person's conversations with the circles' memory, shared by
 * `/api/circles/memory/conversations` (the factory) and
 * `/api/ncp/desk/<episode>/memory/conversations` (the Author's Desk, the only
 * one the writing host reaches). Each answers `{ status, body }`; the route
 * turns it into a response. Rules: lib/memory-conversations.ts.
 * jgwill/Miadi#690, jgwill/medicine-wheel#174
 */

import type { MemoryConversation, MemoryConversationSummary } from "@medicine-wheel/memory";
import type { Identity } from "@/lib/identity";
import { ceremonyReader } from "@/lib/ceremony-access";
import { ceremonyHeadline } from "@/lib/ceremony-view";
import { canOf, circlesById, holderOf, mayRead, viewConversation } from "@/lib/memory-conversations";
import { wheel } from "@/lib/wheel";

export interface DoorAnswer {
  status: number;
  body: unknown;
}

/** Where the reader lists or reads from. */
export type Where = { ceremony: string } | { desk: string } | { home: true };

const hereOf = (where: Where): { opened_from: string | null; ceremony?: string } =>
  "ceremony" in where ? { opened_from: where.ceremony, ceremony: where.ceremony } : "desk" in where ? { opened_from: `chronicle:${where.desk}` } : { opened_from: null };

/** "Episode 573" from a chronicle folder name, else the name. */
function episodeLabel(name: string): string {
  const n = /episode-(\d+)/.exec(name)?.[1];
  return n ? `Episode ${Number(n)}` : name;
}

/** The reader's conversations for a place: a ceremony's (their own and those shared in it), a desk's, or every one they hold. */
export async function listConversations(identity: Identity, where: Where): Promise<DoorAnswer> {
  const me = holderOf(identity);
  // A legacy shared token keeps nothing; `me: null` lets the page say so instead of asking.
  if (!me) return { status: 200, body: { conversations: [], me: null } };
  let rows: MemoryConversationSummary[];
  if ("ceremony" in where) {
    const ceremony = await wheel().ceremonies.get(where.ceremony);
    if (!ceremony || !(await ceremonyReader(identity)(ceremony))) return { status: 403, body: { error: "Forbidden" } };
    const [mine, shared] = await Promise.all([
      wheel().memory.conversations.list({ held_by: me.id, opened_from: where.ceremony }),
      wheel().memory.conversations.list({ shared_in: where.ceremony }),
    ]);
    rows = [...new Map([...mine, ...shared].map((c) => [c.id, c])).values()].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  } else if ("desk" in where) {
    rows = await wheel().memory.conversations.list({ held_by: me.id, opened_from: `chronicle:${where.desk}` });
  } else {
    rows = await wheel().memory.conversations.list({ held_by: me.id });
  }

  const opened = [...new Set(rows.map((r) => r.opened_from).filter((o): o is string => !!o && !o.startsWith("chronicle:")))];
  const ceremonies = new Map<string, { title: string; circle: string | null }>();
  if (opened.length) {
    const circles = await circlesById();
    for (const id of opened) {
      const c = await wheel().ceremonies.get(id).catch(() => null);
      if (c) ceremonies.set(id, { title: ceremonyHeadline(c).title, circle: c.circle_id ? (circles.get(c.circle_id)?.name ?? null) : null });
    }
  }
  const here = hereOf(where);
  const facilitating = new Map<string, Promise<boolean>>();
  const conversations = await Promise.all(
    rows.map(async (r) => ({
      ...r,
      can: await canOf(identity, r, here, facilitating),
      opened: r.opened_from?.startsWith("chronicle:")
        ? (() => {
            const episode = r.opened_from.slice("chronicle:".length);
            return { kind: "desk", episode, episode_label: episodeLabel(episode), href: `/ncp/desk/${encodeURIComponent(episode)}?conversation=${encodeURIComponent(r.id)}` };
          })()
        : r.opened_from
          ? { kind: "ceremony", id: r.opened_from, title: ceremonies.get(r.opened_from)?.title ?? null, circle: ceremonies.get(r.opened_from)?.circle ?? null, href: `/ceremony/${encodeURIComponent(r.opened_from)}?conversation=${encodeURIComponent(r.id)}` }
          : { kind: "home", href: `/?conversation=${encodeURIComponent(r.id)}` },
    })),
  );
  return { status: 200, body: { conversations, me: me.id } };
}

/** The conversation, if this reader may read it, and if it belongs to `only` when a door is limited to one place. */
async function load(identity: Identity, id: string, only?: Where): Promise<MemoryConversation | null> {
  const c = await wheel().memory.conversations.get(id);
  if (!c || !(await mayRead(identity, c))) return null;
  if (only && "desk" in only && c.opened_from !== `chronicle:${only.desk}`) return null;
  return c;
}

/** One conversation as the reader sees it from `where`. */
export async function readConversation(identity: Identity, id: string, where: Where | null, only?: Where): Promise<DoorAnswer> {
  const c = await load(identity, id, only);
  if (!c) return { status: 404, body: { error: "No such conversation" } };
  return { status: 200, body: await viewConversation(identity, c, where ? hereOf(where) : null) };
}

/** Rename, share in a ceremony the holder sits in, or stop sharing. A desk conversation is not shared (Q2). */
export async function changeConversation(identity: Identity, id: string, body: unknown, where: Where | null, only?: Where): Promise<DoorAnswer> {
  const c = await load(identity, id, only);
  if (!c) return { status: 404, body: { error: "No such conversation" } };
  const me = holderOf(identity);
  if (!me || c.held_by !== me.id) return { status: 403, body: { error: "Only the one who holds this conversation changes it." } };
  const b = (body ?? {}) as { title?: unknown; shared_in?: unknown };
  const patch: { title?: string; shared_in?: string | null } = {};
  if (typeof b.title === "string") patch.title = b.title;
  if (b.shared_in === null) patch.shared_in = null;
  else if (typeof b.shared_in === "string") {
    if (c.opened_from?.startsWith("chronicle:")) return { status: 409, body: { error: "A conversation from the Author's Desk stays with its author." } };
    // Shared only in a ceremony the holder sits in, never through an admin's reach.
    const ceremony = await wheel().ceremonies.get(b.shared_in);
    if (!ceremony || !(await ceremonyReader(identity, { seatOnly: true })(ceremony))) return { status: 403, body: { error: "A conversation is shared in a ceremony you sit in." } };
    patch.shared_in = ceremony.id;
  }
  if (!Object.keys(patch).length) return { status: 400, body: { error: "Name a title or where to share it" } };
  const updated = await wheel().memory.conversations.update(c.id, patch);
  return { status: 200, body: await viewConversation(identity, updated, where ? hereOf(where) : null) };
}

/** The holder deletes it; the wheel refuses while it is shared. */
export async function removeConversation(identity: Identity, id: string, only?: Where): Promise<DoorAnswer> {
  const c = await load(identity, id, only);
  if (!c) return { status: 404, body: { error: "No such conversation" } };
  const me = holderOf(identity);
  if (!me || c.held_by !== me.id) return { status: 403, body: { error: "Only the one who holds this conversation deletes it." } };
  await wheel().memory.conversations.delete(c.id);
  return { status: 200, body: { deleted: c.id } };
}

/** `?ceremony=` or `?desk=` from a request, else home when `home` is allowed, else null. */
export function whereOf(url: URL, home: boolean): Where | null {
  const ceremony = url.searchParams.get("ceremony");
  const desk = url.searchParams.get("desk");
  if (ceremony) return { ceremony };
  if (desk) return { desk };
  return home ? { home: true } : null;
}
