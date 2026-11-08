import { NextResponse } from "next/server";
import { circleFromNode, circlesOf, membersOf } from "@medicine-wheel/community-identity";
import { may, requireIdentity, wheelFailure } from "@/lib/identity";
import { ceremonyReader } from "@/lib/ceremony-access";
import { ceremonyContext } from "@/lib/ceremony-context";
import { contextFor } from "@/lib/ceremony-view";
import { wheel } from "@/lib/wheel";
import { ceremonyView, displayTitle, latestActivity, wallItems, wallPage, WALL_KINDS, type WallCeremonyRecord, type WallDiaryRecord, type WallKind } from "@/lib/wall";
import { RAIL_SIZE, snippet } from "@/lib/web-slice";

export const runtime = "nodejs";

/**
 * The home page wall for the person signed in: the latest turns, diary
 * entries, openings and closings in the circles they sit in, newest first,
 * with what the reader may do on each ceremony. Only a seat counts, as for
 * the wheel's memory (#690): an admin's wall is their own circles, not the
 * whole wheel.
 *
 *   GET /api/wall?kind=all|turns|diary|ceremonies&before=<iso>&limit=<1-60>
 */
export async function GET(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const me = gate.identity.person;
  if (me.id.startsWith("system:")) return NextResponse.json({ error: "Sign in as a person to read your wall" }, { status: 403 });

  const params = new URL(request.url).searchParams;
  const kindParam = params.get("kind") ?? "all";
  if (!WALL_KINDS.includes(kindParam as WallKind)) return NextResponse.json({ error: `kind is one of ${WALL_KINDS.join(", ")}` }, { status: 400 });
  const before = params.get("before") ?? undefined;
  if (before !== undefined && Number.isNaN(Date.parse(before))) return NextResponse.json({ error: "before is an ISO date" }, { status: 400 });
  const asked = parseInt(params.get("limit") ?? "25", 10);
  const limit = Math.min(Math.max(Number.isNaN(asked) ? 25 : asked, 1), 60);

  try {
    const [ceremonies, beats, diary, edges, circleNodes] = await Promise.all([
      wheel().ceremonies.list({ limit: "all" }),
      wheel().beats.list({ limit: "all" }),
      wheel().diary.list({ limit: "all" }),
      wheel().edges.list({ limit: "all" }),
      wheel().nodes.list({ type: "circle", limit: "all" }),
    ]);
    const records = ceremonies.items as unknown as WallCeremonyRecord[];
    // The seat check and the names reuse the lists read above: one read of each per request.
    const canRead = ceremonyReader(gate.identity, { seatOnly: true, edges: edges.items, circles: new Map(circleNodes.items.map((n) => [n.id, circleFromNode(n)])) });
    const openings = records.filter((c) => c.type !== "closing");
    const readable = await Promise.all(openings.map(async (c) => ((await canRead({ participants: c.participants ?? [], circle_id: c.circle_id ?? null })) ? c.id : null)));
    const seated = new Set(readable.filter((id): id is string => id !== null));

    const all = wallItems({ ceremonies: records, beats: beats.items, diary: diary.items as unknown as WallDiaryRecord[], seated });
    const page = wallPage(all, { before, limit, kind: kindParam as WallKind });
    const latest = latestActivity(all);
    const closed = new Set(records.filter((c) => c.type === "closing" && c.closes).map((c) => c.closes!));
    const byId = new Map(openings.map((c) => [c.id, c]));

    // The circles I sit in, most recently active first.
    const seats = new Map(circlesOf(me.id, edges.items).map((m) => [m.circle_id, m.role]));
    const circles = circleNodes.items.map(circleFromNode).filter((c): c is NonNullable<typeof c> => c !== null && c.active && (seats.has(c.id) || c.facilitator_id === me.id));
    const circleLatest = new Map<string, string>();
    for (const [ceremonyId, at] of latest) {
      const circleId = byId.get(ceremonyId)?.circle_id;
      if (!circleId) continue;
      const seen = circleLatest.get(circleId);
      if (!seen || Date.parse(at) > Date.parse(seen)) circleLatest.set(circleId, at);
    }
    const recency = (id: string) => Date.parse(latest.get(id) ?? byId.get(id)?.timestamp ?? "") || 0;

    // What the rail shows of each circle (lib/web-slice.ts): its open ceremonies
    // and the latest turn or diary entry, read from the seated items above.
    const openIn = new Map<string, WallCeremonyRecord[]>();
    for (const id of [...seated].filter((s) => !closed.has(s)).sort((a, b) => recency(b) - recency(a))) {
      const c = byId.get(id);
      if (c?.circle_id) openIn.set(c.circle_id, [...(openIn.get(c.circle_id) ?? []), c]);
    }
    // The newest turn or diary entry with words in it, per circle.
    const wordsOf = (i: (typeof all)[number]) => (i.kind === "turn" ? i.turn.prose || i.turn.description || i.turn.title || "" : i.kind === "diary" ? i.entry.content : "");
    const lastSaid = new Map<string, Extract<(typeof all)[number], { kind: "turn" | "diary" }>>();
    for (const i of all) {
      if ((i.kind !== "turn" && i.kind !== "diary") || !wordsOf(i).trim()) continue;
      const circleId = byId.get(i.ceremony_id)?.circle_id;
      if (circleId && !lastSaid.has(circleId)) lastSaid.set(circleId, i);
    }
    const circleRail = circles
      .map((c) => ({ id: c.id, name: c.name, direction: c.direction ?? "east", is_public: c.is_public, active: c.active, role: seats.get(c.id) ?? "facilitator", latest_at: circleLatest.get(c.id) ?? c.updated_at ?? c.created_at, circle: c }))
      .sort((a, b) => Date.parse(b.latest_at) - Date.parse(a.latest_at));

    // The ceremonies this page names, the open ones the side rail lists, and the
    // episodes those circles are working in lately.
    const openNow = [...seated].filter((id) => !closed.has(id)).sort((a, b) => recency(b) - recency(a)).slice(0, 6);
    const episodeLeads = [...new Map(
      [...seated]
        .map((id) => byId.get(id))
        .filter((c): c is WallCeremonyRecord => !!c?.episode_path)
        .sort((a, b) => recency(b.id) - recency(a.id))
        .map((c) => [c.episode_path!, c] as const)
        .reverse(),
    ).values()]
      .sort((a, b) => recency(b.id) - recency(a.id))
      .slice(0, 4);
    const named = new Set([...page.items.map((i) => i.ceremony_id), ...openNow]);
    const namedRecords = [...named].map((id) => byId.get(id)).filter((c): c is WallCeremonyRecord => !!c);

    // Names: the people on this page, and each ceremony's episode and circle.
    const said = (i: (typeof all)[number]) => (i.kind === "turn" ? [i.turn.speaker ?? "", ...(i.turn.witnesses ?? [])] : i.kind === "diary" ? [i.entry.participant] : []);
    const railShown = circleRail.slice(0, RAIL_SIZE);
    const peopleIds = [...page.items.flatMap(said), ...railShown.flatMap((c) => { const l = lastSaid.get(c.id); return l ? said(l).slice(0, 1) : []; })];
    // Only the episode and circle of each listed ceremony are looked up; its participants are not named on the rail.
    const railRecords = railShown.flatMap((c) => [...(openIn.get(c.id) ?? []).slice(0, 3).map((o) => ({ circle_id: o.circle_id, episode_path: o.episode_path })), ...(c.circle.episode_path ? [{ episode_path: c.circle.episode_path }] : [])]);
    const context = await ceremonyContext([...namedRecords, ...episodeLeads, ...railRecords, { participants: peopleIds.filter(Boolean) }], circleNodes.items);
    const names: Record<string, string> = Object.fromEntries(Object.entries(context.people).map(([id, p]) => [id, p.name]));
    for (const c of circles) context.circles[c.id] ??= { name: c.name };

    const [speaks, witnesses, asks] = await Promise.all([may(gate.identity, "create_beats"), may(gate.identity, "witness"), may(gate.identity, "ask_memory")]);
    const ceremonyViews = Object.fromEntries(
      namedRecords.map((c) => {
        const view = ceremonyView(c, contextFor(c, context), closed.has(c.id), latest.get(c.id));
        return [c.id, { ...view, can: { speak: speaks && !view.closed, witness: witnesses && !view.closed, diary: speaks } }];
      }),
    );

    const items = page.items.map((i) =>
      i.kind === "turn"
        ? { ...i, turn: { ...i.turn, speaker_name: i.turn.speaker ? (names[i.turn.speaker] ?? i.turn.speaker) : undefined, witness_names: (i.turn.witnesses ?? []).map((w) => names[w] ?? w) } }
        : i.kind === "diary"
          ? { ...i, entry: { ...i.entry, participant_name: i.entry.metadata?.participant_name ?? names[i.entry.participant] ?? i.entry.participant } }
          : i,
    );
    const episodes = episodeLeads.map((c) => ({ episode_path: c.episode_path!, ...(context.episodes[c.episode_path!] ?? {}), latest_at: latest.get(c.id) ?? c.timestamp }));

    // The rail's circles carry their detail; the rest of the list keeps its name and time for "All circles".
    const railCircles = circleRail.map(({ circle: c, ...row }, n) => {
      if (n >= RAIL_SIZE) return row;
      const l = lastSaid.get(c.id);
      // A name logged by hand is already a name; only an unresolved wheel id reads "someone".
      const nameOf = (id: string | undefined) => (id ? (names[id] ?? (/^(node|system):/.test(id) ? "someone" : id)) : "someone");
      const latestSaid = l?.kind === "turn"
        ? { who: nameOf(l.turn.speaker), text: snippet(wordsOf(l)), at: l.at, kind: "turn" as const }
        : l?.kind === "diary"
          ? { who: l.entry.metadata?.participant_name ?? nameOf(l.entry.participant), text: snippet(wordsOf(l)), at: l.at, kind: "diary" as const }
          : undefined;
      const episode = c.episode_path ? { path: c.episode_path, ...(context.episodes[c.episode_path] ?? {}) } : undefined;
      return {
        ...row,
        ...(c.intention?.trim() ? { intention: c.intention.trim() } : {}),
        members: new Set(membersOf(c.id, edges.items).map((m) => m.person_id)).size,
        ...(episode ? { episode } : {}),
        open_count: openIn.get(c.id)?.length ?? 0,
        open: (openIn.get(c.id) ?? []).slice(0, 3).map((o) => ({ id: o.id, direction: o.direction, title: displayTitle(ceremonyView(o, contextFor(o, context), false, latest.get(o.id)).title) })),
        ...(latestSaid?.text ? { latest: latestSaid } : {}),
      };
    });

    return NextResponse.json(
      {
        me: { id: me.id, name: me.name },
        kind: kindParam,
        items,
        next: page.next ?? null,
        ceremonies: ceremonyViews,
        open: openNow,
        circles: railCircles,
        episodes,
        can: { speak: speaks, witness: witnesses, ask: asks },
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "wall");
  }
}
