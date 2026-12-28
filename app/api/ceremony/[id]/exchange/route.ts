import { NextResponse } from "next/server";
import { episodeOf } from "@medicine-wheel/client";
import { buildCompanionThread, exchangeForReaders, latestExchange } from "@miadi/companion-ui/thread";
import { localHref, ownHosts } from "@/app/chronicle/lib/episodeCompanion";
import { episodeCompanionVoices } from "@/app/chronicle/lib/episodeRoom";
import { mayWrite } from "@/lib/api-access";
import { canReadCeremony } from "@/lib/ceremony-access";
import { exchangeOf } from "@/lib/ceremony-exchange";
import { requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type RouteContext = { params: Promise<{ id: string }> };

/**
 * GET /api/ceremony/<id>/exchange — what was said with a companion in this ceremony
 * (jgwill/Miadi#1197): the takes heard, the replies and walks, the marks answered, oldest first,
 * read from `ceremonies/<id>/companion/` in the episode, where the companion's seat keeps them.
 *
 *   ?limit=<n>   the latest n things said; without it, all of them
 *
 * Read by whoever may read the ceremony, as its diary is. A take is a person's recording and is
 * read by a writer only, as in the episode's room; `takes_withheld` says when they were left out.
 * `exchange` is null when nothing was said with a companion here. `voices` are the ledger's
 * recordings of these replies; `voices_read` is false when the ledger did not answer.
 */
export async function GET(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const { id } = await context.params;
  const asked = new URL(request.url).searchParams.get("limit");
  const limit = asked === null || asked === "all" ? undefined : Number(asked);
  if (limit !== undefined && !(Number.isInteger(limit) && limit > 0)) return NextResponse.json({ error: "limit is a whole number above 0, or all" }, { status: 400 });
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404 });
    if (!(await canReadCeremony(gate.identity, ceremony, { agentView: true }))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const bound = episodeOf(ceremony);
    const held = exchangeOf(ceremony);
    const base = { ceremony: ceremony.id, episode: bound?.episode_path ? { path: bound.episode_path, ...(bound.episode_number !== undefined ? { number: bound.episode_number } : {}) } : null };
    if (!held) return answer({ ...base, exchange: null, voices: [], voices_read: true, takes_withheld: false, total: 0, shown: 0 });

    const writer = await mayWrite(request);
    const hosts = ownHosts(process.env);
    const local = { ...held.exchange, replies: held.exchange.replies.map((r) => (r.related ? { ...r, related: r.related.map((card) => ({ ...card, href: localHref(card.href, hosts) })) } : r)) };
    const { exchange, total, shown } = latestExchange(writer ? local : exchangeForReaders(local), limit);
    const ledger = exchange.replies.length ? await episodeCompanionVoices(held.episode) : [];
    // Only the voices around the first reply shown, or later, can be of a reply shown: one is rendered a little
    // before its reply is kept. The ledger's others are of the episode's own conversation, whose words open to its
    // own seats and to nobody by this ceremony (jgwill/Miadi#1427). A session's name stays with a writer.
    const first = Date.parse(exchange.replies[0]?.at ?? "");
    const since = Number.isNaN(first) ? "" : new Date(first - VOICED_BEFORE_MS).toISOString();
    const near = (ledger ?? []).filter((v) => v.at >= since);
    const said = buildCompanionThread({ replies: exchange.replies, voices: near, recordedOnly: true }).turns.flatMap((turn) => (turn.kind === "reply" ? turn.audio : []));
    const voices = said.map(({ session, ...voice }) => (writer && session ? { ...voice, session } : voice));
    return answer({ ...base, exchange, voices, voices_read: ledger !== null, takes_withheld: !writer && held.exchange.takes.length > 0, total, shown });
  } catch (err) {
    return wheelFailure(err, "ceremony exchange");
  }
}

/** How long before its reply is kept a voice may have been rendered. */
const VOICED_BEFORE_MS = 15 * 60_000;

function answer(body: Record<string, unknown>) {
  return NextResponse.json(body, { headers: { "cache-control": "no-store" } });
}
