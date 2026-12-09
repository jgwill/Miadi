import { NextResponse } from "next/server";
import type { CeremonyType, DirectionName } from "@medicine-wheel/ontology-core";
import { WORK_KIND_NAMES, isWorkKindName } from "@medicine-wheel/ontology-core";
import { landEpisode } from "@miadi/inquiry-weave";
import { circleFromNode, membersOf } from "@medicine-wheel/community-identity";
import { audit, may, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";
import { writeCeremonyNote } from "@/lib/chronicle-vessel";
import { withoutFactory } from "@/lib/miadi-factory";
import { EPISODE_PATH } from "@/lib/episode-wheel";
import { mayWrite } from "@/lib/api-access";
import { doorContext } from "@/app/api/chronicle/episodes/shared";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

const DIRECTIONS: DirectionName[] = ["east", "south", "west", "north"];
const TYPES: CeremonyType[] = ["talking_circle", "smudging", "spirit_feeding", "opening", "closing"];

/**
 * Hold a ceremony in this circle — a talking circle by default. The record is
 * the wheel's; the circle's members are its participants; an episode may be
 * named, or not: a ceremony exists with or without a chronicle.
 *
 * With an episode, the ceremony's note is written into the vessel and landed
 * (committed and pushed) for a writer, as the episode circle door lands its
 * own, so the other factory host receives it with a pull. `land: false`
 * keeps it in the vessel; a caller who is not a writer leaves it there too.
 * Either way `owedActions` names the land door (jgwill/Miadi#1229).
 */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const { id } = await context.params;
  const me = gate.identity.person;
  let body: { type?: unknown; direction?: unknown; intention?: unknown; intentions?: unknown; medicines_used?: unknown; episode_path?: unknown; subject_id?: unknown; land?: unknown; work_kind?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const type = (typeof body.type === "string" ? body.type : "talking_circle") as CeremonyType;
  const direction = (typeof body.direction === "string" ? body.direction : "east") as DirectionName;
  if (!TYPES.includes(type)) return NextResponse.json({ error: `type must be one of ${TYPES.join(", ")}` }, { status: 400 });
  if (!DIRECTIONS.includes(direction)) return NextResponse.json({ error: `direction must be one of ${DIRECTIONS.join(", ")}` }, { status: 400 });
  const intentions = Array.isArray(body.intentions)
    ? body.intentions.filter((s): s is string => typeof s === "string" && s.trim() !== "")
    : typeof body.intention === "string" && body.intention.trim()
      ? [body.intention.trim()]
      : [];
  if (intentions.length === 0) return NextResponse.json({ error: "An intention is required to open a ceremony" }, { status: 400 });
  const episodePath = typeof body.episode_path === "string" && body.episode_path.trim() ? body.episode_path.trim() : undefined;
  if (episodePath && !EPISODE_PATH.test(episodePath)) return NextResponse.json({ error: "Invalid episode_path" }, { status: 400 });
  // What the ceremony is held about: a review (review:<uuid>), a PDE (pde:<root uuid>). The wheel refuses a
  // subject whose node it does not hold. Asking memory about that subject then reaches this circle too. jgwill/Miadi#690
  const subjectId = typeof body.subject_id === "string" && body.subject_id.trim() ? body.subject_id.trim() : undefined;
  if (body.subject_id !== undefined && body.subject_id !== null && !subjectId) return NextResponse.json({ error: "subject_id must be a node id" }, { status: 400 });
  if (body.land !== undefined && typeof body.land !== "boolean") return NextResponse.json({ error: "land must be true or false" }, { status: 400 });
  const land = body.land !== false;
  // The kind of work the ceremony holds, from the wheel's WORK_KINDS; `type` stays its form (jgwill/medicine-wheel#198).
  const workKindName = typeof body.work_kind === "string" ? body.work_kind.trim() : undefined;
  const workKind = workKindName && isWorkKindName(workKindName) ? workKindName : undefined;
  if (body.work_kind !== undefined && body.work_kind !== null && !workKind) {
    return NextResponse.json({ error: `work_kind must be one of ${WORK_KIND_NAMES.join(", ")}` }, { status: 400 });
  }
  try {
    const circle = circleFromNode(await wheel().nodes.get(id));
    if (!circle) return NextResponse.json({ error: `No circle ${id}` }, { status: 404 });
    const members = membersOf(id, (await wheel().edges.list({ to: id, limit: "all" })).items);
    // The circle's facilitator and an admin open ceremonies by their seat; another member needs `facilitate_ceremony`.
    const facilitator = circle.facilitator_id === me.id || members.some((m) => m.person_id === me.id && m.role === "facilitator") || me.role === "admin";
    const member = members.some((m) => m.person_id === me.id);
    if (!facilitator && !member) return NextResponse.json({ error: "Only a member of the circle may open a ceremony in it" }, { status: 403 });
    if (!facilitator && !(await may(gate.identity, "facilitate_ceremony"))) return NextResponse.json({ error: `Your role (${me.role}) does not carry facilitate_ceremony` }, { status: 403 });
    if (!circle.active) return NextResponse.json({ error: "The circle is inactive" }, { status: 409 });
    const created = await wheel().ceremonies.create({
      type,
      direction,
      participants: withoutFactory(members.map((m) => m.person_id)),
      medicines_used: Array.isArray(body.medicines_used) ? body.medicines_used.filter((s): s is string => typeof s === "string") : [],
      intentions,
      circle_id: id,
      source: `miadi:/api/circles/${id}/ceremonies`,
      ...(episodePath ? { episode_path: episodePath } : {}),
      ...(subjectId ? { subject_id: subjectId } : {}),
      ...(workKind ? { work_kind: workKind } : {}),
      relations_honored: [me.id],
    });
    const note = episodePath ? await writeCeremonyNote(episodePath, created, { openedBy: me.name, circle: circle.name }) : null;
    await audit(gate.identity, "ceremony.opened", { type: "ceremony", id: created.id }, { type: created.type, direction: created.direction, circle_id: id, ...(episodePath ? { episode_path: episodePath } : {}), ...(subjectId ? { subject_id: subjectId } : {}) }, request);
    const owedActions: string[] = [];
    let landing: unknown = null;
    if (episodePath && note?.written) {
      const landDoor = `POST /api/chronicle/episodes/${episodePath}/land`;
      if (!land) {
        owedActions.push(`${landDoor} (the ceremony's note, kept in the vessel by land: false)`);
      } else if (!(await mayWrite(request))) {
        owedActions.push(`${landDoor} (the ceremony's note, with the writer token)`);
      } else {
        // The ceremony exists on the wheel already: a landing that fails is owed, never a failed open.
        try {
          const number = /-episode-(\d+)-/.exec(episodePath)?.[1] ?? "";
          const landed = await landEpisode(doorContext(), episodePath, { subject: `ep${number}: ceremony ${created.id} opens (${created.type.replace("_", " ")}, ${circle.name})` });
          landing = landed.landing;
          if (!landed.ok) owedActions.push(...landed.owedActions);
        } catch (err) {
          owedActions.push(`${landDoor} (landing the ceremony's note failed: ${err instanceof Error ? err.message : String(err)})`);
        }
      }
    }
    return NextResponse.json({ ceremony: created, ...(note ? { note } : {}), landing, owedActions }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "circle ceremony");
  }
}
