import { NextResponse } from "next/server";
import { circleFromNode, personFromNode, ROLES } from "@medicine-wheel/community-identity";
import { auditLog, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";

const DAY = 24 * 60 * 60 * 1000;
const RANGES: Record<string, number> = { "7d": 7, "30d": 30, "90d": 90 };

function dayKey(iso: string): string {
  return iso.slice(0, 10);
}

/**
 * What the admin's Analytics tab draws: a daily series over the range (turns
 * spoken, ceremonies opened and closed, diary entries, new people, sign-ins),
 * ceremonies by direction and by type, people by role, and the circles that
 * held the most ceremonies. Read from the wheel and the audit log.
 */
export async function GET(request: Request) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const range = new URL(request.url).searchParams.get("range") ?? "30d";
  const days = RANGES[range] ?? 30;
  const now = Date.now();
  const since = now - days * DAY;
  try {
    const [humans, circleNodes, ceremonies, beats, audits] = await Promise.all([
      wheel().nodes.list({ type: "human", limit: "all" }),
      wheel().nodes.list({ type: "circle", limit: "all" }),
      wheel().ceremonies.list({ limit: "all" }),
      wheel().beats.list({ limit: "all" }),
      auditLog().query({ since: new Date(since).toISOString(), limit: 100000 }),
    ]);
    const people = humans.items.map(personFromNode).filter((p): p is NonNullable<typeof p> => p !== null);
    const circles = circleNodes.items.map(circleFromNode).filter((c): c is NonNullable<typeof c> => c !== null);
    const daily = new Map<string, { date: string; turns: number; ceremonies_opened: number; ceremonies_closed: number; diary: number; new_people: number; sign_ins: number }>();
    for (let i = days - 1; i >= 0; i--) {
      const d = dayKey(new Date(now - i * DAY).toISOString());
      daily.set(d, { date: d, turns: 0, ceremonies_opened: 0, ceremonies_closed: 0, diary: 0, new_people: 0, sign_ins: 0 });
    }
    const bump = (iso: string, key: keyof Omit<NonNullable<ReturnType<typeof daily.get>>, "date">) => {
      const row = daily.get(dayKey(iso));
      if (row) row[key] += 1;
    };
    for (const b of beats.items) if (Date.parse(b.timestamp) >= since) bump(b.timestamp, "turns");
    for (const c of ceremonies.items) if (Date.parse(c.timestamp) >= since) bump(c.timestamp, c.type === "closing" ? "ceremonies_closed" : "ceremonies_opened");
    for (const p of people) if (Date.parse(p.created_at) >= since) bump(p.created_at, "new_people");
    for (const a of audits.records) {
      if (a.action === "diary.written") bump(a.at, "diary");
      if (a.action === "session.signed_in") bump(a.at, "sign_ins");
    }
    const inRange = ceremonies.items.filter((c) => Date.parse(c.timestamp) >= since);
    const byDirection: Record<string, number> = { east: 0, south: 0, west: 0, north: 0 };
    const byType: Record<string, number> = {};
    const byCircle: Record<string, number> = {};
    for (const c of inRange) {
      byDirection[c.direction] = (byDirection[c.direction] ?? 0) + 1;
      byType[c.type] = (byType[c.type] ?? 0) + 1;
      if (c.circle_id) byCircle[c.circle_id] = (byCircle[c.circle_id] ?? 0) + 1;
    }
    const byRole: Record<string, number> = {};
    for (const r of ROLES) byRole[r] = 0;
    for (const p of people) byRole[p.role] += 1;
    const topCircles = Object.entries(byCircle)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([id, n]) => ({ id, name: circles.find((c) => c.id === id)?.name ?? "(circle no longer on the wheel)", ceremonies: n }));
    return NextResponse.json(
      {
        range: `${days}d`,
        since: new Date(since).toISOString(),
        daily: [...daily.values()],
        ceremonies_by_direction: byDirection,
        ceremonies_by_type: byType,
        people_by_role: byRole,
        top_circles: topCircles,
        totals: {
          turns: beats.items.filter((b) => Date.parse(b.timestamp) >= since).length,
          ceremonies: inRange.length,
          diary: audits.records.filter((a) => a.action === "diary.written").length,
          sign_ins: audits.records.filter((a) => a.action === "session.signed_in").length,
          new_people: people.filter((p) => Date.parse(p.created_at) >= since).length,
          witnessings: audits.records.filter((a) => a.action === "turn.witnessed").length,
        },
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "identity/analytics");
  }
}
