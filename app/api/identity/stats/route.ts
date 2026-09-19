import { NextResponse } from "next/server";
import { circleFromNode, personFromNode, ROLES, type Role } from "@medicine-wheel/community-identity";
import { auditLog, credentials, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";

const DAY = 24 * 60 * 60 * 1000;

/**
 * The admin's overview, STPB's `api/admin/stats` on the wheel: people (total,
 * new this week, by role with how many are active), circles (total, active),
 * ceremonies (total, completed, last 30 days), turns (beats, last 30 days),
 * and the last seven days from the audit log and the wheel's timestamps.
 * "Active" for a person means at least one live token that was used in the
 * last 30 days.
 */
export async function GET(request: Request) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  try {
    const now = Date.now();
    const weekAgo = new Date(now - 7 * DAY).toISOString();
    const monthAgo = now - 30 * DAY;
    const [humans, circleNodes, ceremonies, beats] = await Promise.all([
      wheel().nodes.list({ type: "human", limit: "all" }),
      wheel().nodes.list({ type: "circle", limit: "all" }),
      wheel().ceremonies.list({ limit: "all" }),
      wheel().beats.list({ limit: "all" }),
    ]);
    const people = humans.items.map(personFromNode).filter((p): p is NonNullable<typeof p> => p !== null);
    const byRole: Record<string, { total: number; active: number }> = {};
    for (const r of ROLES) byRole[r] = { total: 0, active: 0 };
    await Promise.all(
      people.map(async (p) => {
        const tokens = await credentials().list(p.id);
        const active = p.status === "active" && tokens.some((t) => !t.revoked_at && t.last_used_at && Date.parse(t.last_used_at) >= monthAgo);
        byRole[p.role as Role].total += 1;
        if (active) byRole[p.role as Role].active += 1;
      }),
    );
    const circles = circleNodes.items.map(circleFromNode).filter((c): c is NonNullable<typeof c> => c !== null);
    const closings = ceremonies.items.filter((c) => c.type === "closing");
    const last7 = await auditLog().countSince(weekAgo);
    return NextResponse.json(
      {
        people: {
          total: people.length,
          new_this_week: people.filter((p) => Date.parse(p.created_at) >= now - 7 * DAY).length,
          deactivated: people.filter((p) => p.status === "deactivated").length,
          by_role: byRole,
        },
        circles: { total: circles.length, active: circles.filter((c) => c.active).length },
        ceremonies: {
          total: ceremonies.total ?? ceremonies.items.length,
          completed: closings.length,
          last_30_days: ceremonies.items.filter((c) => Date.parse(c.timestamp) >= monthAgo).length,
        },
        turns: { total: beats.total ?? beats.items.length, last_30_days: beats.items.filter((b) => Date.parse(b.timestamp) >= monthAgo).length },
        last_7_days: {
          new_people: people.filter((p) => Date.parse(p.created_at) >= now - 7 * DAY).length,
          turns_spoken: last7["turn.spoken"] ?? 0,
          ceremonies_opened: ceremonies.items.filter((c) => c.type !== "closing" && Date.parse(c.timestamp) >= now - 7 * DAY).length,
          ceremonies_closed: closings.filter((c) => Date.parse(c.timestamp) >= now - 7 * DAY).length,
          diary_entries: last7["diary.written"] ?? 0,
          sign_ins: last7["session.signed_in"] ?? 0,
          invitations_accepted: last7["invitation.accepted"] ?? 0,
        },
        generated_at: new Date(now).toISOString(),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "identity/stats");
  }
}
