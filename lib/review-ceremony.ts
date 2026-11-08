/**
 * The talking circle a review opens when it enters an episode (jgwill/Miadi#682).
 *
 * The episode door (`@miadi/inquiry-weave` `attachEpisodeReview`) records the
 * review and relates it on the wheel; this is the hook it calls to open the
 * ceremony, because a circle is opened by a person and the library holds no
 * identity. The rules are those of `POST /api/circles` and
 * `POST /api/circles/[id]/ceremonies`: the circle is the one named, else one
 * opened for this episode where this person may hold a ceremony (its main
 * circle first, jgwill/Miadi#867), else a new
 * "Episode <N> review circle" when their role carries `create_circles`.
 * Whatever cannot open is answered as owed, with the reason, and never thrown.
 */

import { circleFromNode, circleNode, membersOf, membershipEdge, NewCircleSchema } from "@medicine-wheel/community-identity";
import type { ReviewHold } from "@miadi/inquiry-weave";
import { reviewNodeId } from "@miadi/episodic-memory-schema";
import { audit, identityFromToken, identityOf, may, type Identity } from "@/lib/identity";
import { wheel } from "@/lib/wheel";
import { writeCeremonyNote } from "@/lib/chronicle-vessel";
import { withoutFactory } from "@/lib/miadi-factory";

export interface ReviewCeremonyInput {
  episodePath: string;
  episodeNumber?: number;
  review: { id: string; title: string; url: string };
  /** What the circle holds, in the person's words. Absent: a sentence naming the review. */
  intention?: string;
  /** Hold it in this circle rather than choosing one. */
  circleId?: string;
  request?: Request;
}

export const PERSON_REQUIRED =
  "a talking circle is opened by a person: sign in (the browser cookie), or send the person's token in x-miadi-person-token beside the writer token (or as the bearer, for an admin), then repeat the call";

/** The header an agent holding the writer token uses to say which person it acts for. */
export const PERSON_TOKEN_HEADER = "x-miadi-person-token";

/**
 * Who opens the circle. The episode door's write gate admits the writer token,
 * which is no person; an agent then names the person it acts for in
 * `x-miadi-person-token`. Otherwise the bearer or the cookie. An unreadable
 * identity (the wheel behind it is down) is no identity: the circle is owed.
 */
export async function reviewPerson(request: Request): Promise<Identity | null> {
  const named = request.headers.get(PERSON_TOKEN_HEADER)?.trim();
  if (named) return identityFromToken(named).catch(() => null);
  return identityOf(request).catch(() => null);
}

export function reviewIntention(review: { title: string; url: string }): string {
  return `Discuss the review "${review.title}" — ${review.url}`;
}

export async function openReviewCeremony(identity: Identity | null, input: ReviewCeremonyInput): Promise<ReviewHold> {
  if (!identity || identity.person.id.startsWith("system:")) return { state: "owed", reason: PERSON_REQUIRED };
  const me = identity.person;
  const admin = me.role === "admin";
  const subjectId = reviewNodeId(input.review.id);

  // The wheel is the truth about what is open: a ceremony already held about this
  // review in this episode is answered, never doubled, whatever the manifest says.
  const held = await wheel().ceremonies.list({ subject_id: subjectId, episode_path: input.episodePath, type: "talking_circle", limit: "all" });
  const existing = [...held.items].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))[0];
  if (existing) return { state: "already-open", ceremony: existing.id, ...(existing.circle_id ? { circle: existing.circle_id } : {}) };

  const [nodes, edges] = await Promise.all([wheel().nodes.list({ type: "circle", limit: "all" }), wheel().edges.list({ limit: "all" })]);
  const circles = nodes.items.map(circleFromNode).filter((c): c is NonNullable<typeof c> => c !== null);
  const facilitates = await may(identity, "facilitate_ceremony");

  // The seat rule of POST /api/circles/[id]/ceremonies.
  const mayHold = (circle: (typeof circles)[number]) => {
    const members = membersOf(circle.id, edges.items);
    if (admin || circle.facilitator_id === me.id || members.some((m) => m.person_id === me.id && m.role === "facilitator")) return true;
    return facilitates && members.some((m) => m.person_id === me.id);
  };

  let circle: (typeof circles)[number] | undefined;
  if (input.circleId) {
    circle = circles.find((c) => c.id === input.circleId);
    if (!circle) return { state: "owed", reason: `no circle ${input.circleId} on the wheel` };
    if (!circle.active) return { state: "owed", reason: `${circle.name} is inactive` };
    if (!mayHold(circle)) return { state: "owed", reason: `your seat in ${circle.name} does not let you open a ceremony there (needs facilitator, or facilitate_ceremony)` };
  } else {
    circle = circles
      .filter((c) => c.active && c.episode_path === input.episodePath && mayHold(c))
      // The episode's main circle first: its reviews are talked about where its people already talk (jgwill/Miadi#867).
      .sort(
        (a, b) =>
          Number(b.episode_role === "main") - Number(a.episode_role === "main") ||
          Number(b.facilitator_id === me.id) - Number(a.facilitator_id === me.id) ||
          Date.parse(a.created_at) - Date.parse(b.created_at),
      )[0];
  }

  if (!circle) {
    if (!(await may(identity, "create_circles"))) {
      return {
        state: "owed",
        reason: `your role (${me.role}) does not carry create_circles, and no circle opened for this episode lets you open a ceremony; a facilitator or an admin can repeat the call`,
      };
    }
    const label = input.episodeNumber !== undefined ? `Episode ${input.episodeNumber}` : input.episodePath;
    const parsed = NewCircleSchema.parse({
      name: `${label} review circle`,
      intention: `Gather around the reviews ${label} holds`,
      facilitator_id: me.id,
      direction: "east",
      circle_type: "ongoing",
      episode_path: input.episodePath,
    });
    const node = circleNode(parsed);
    const created = await wheel().nodes.create({ id: node.id, name: node.name, type: "circle", ...(node.direction ? { direction: node.direction } : {}), metadata: node.metadata });
    const edge = membershipEdge(me.id, created.id, "facilitator");
    await wheel().edges.create({ from_id: edge.from_id, to_id: edge.to_id, relationship_type: edge.relationship_type, strength: edge.strength, ceremony_honored: edge.ceremony_honored, obligations: edge.obligations });
    await audit(identity, "circle.created", { type: "circle", id: created.id }, { name: created.name, facilitator_id: me.id, episode_path: input.episodePath, review: input.review.id }, input.request);
    circle = circleFromNode(created) ?? undefined;
    if (!circle) return { state: "owed", reason: `the wheel did not return circle ${created.id} as a circle` };
  }

  // A circle opened just now seats only its facilitator; the edge list read above predates it.
  const seated = membersOf(circle.id, edges.items).map((m) => m.person_id);
  // The Miadi Factory holds a Root Circle and does not speak in it.
  const speakers = withoutFactory(seated);
  const members = speakers.length ? speakers : [me.id];
  const ceremony = await wheel().ceremonies.create({
    type: "talking_circle",
    direction: "east",
    participants: members,
    medicines_used: [],
    intentions: [input.intention?.trim() || reviewIntention(input.review)],
    circle_id: circle.id,
    subject_id: subjectId,
    source: `miadi:/api/chronicle/episodes/${input.episodePath}/reviews`,
    episode_path: input.episodePath,
    relations_honored: [me.id],
  });
  // The ceremony exists from here on: a note that cannot be written is reported, never thrown.
  const note = await writeCeremonyNote(input.episodePath, ceremony, {
    openedBy: me.name,
    circle: circle.name,
    about: { label: `Review — ${input.review.title}`, url: input.review.url },
  }).catch((error: unknown) => ({ relative_path: `ceremonies/${ceremony.id}/notes.md`, written: false, reason: error instanceof Error ? error.message : String(error) }));
  await audit(identity, "ceremony.opened", { type: "ceremony", id: ceremony.id }, { type: ceremony.type, direction: ceremony.direction, circle_id: circle.id, episode_path: input.episodePath, review: input.review.id }, input.request);
  return { state: "opened", ceremony: ceremony.id, circle: circle.id, note };
}
