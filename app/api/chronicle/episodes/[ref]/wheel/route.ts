/**
 * GET /api/chronicle/episodes/{ref}/wheel — what the medicine wheel holds for
 * one episode, as this reader may see it: whether the episode is registered,
 * the ceremonies bound to it, the circles gathered for it (opened for it, or
 * holding its ceremonies), and where this reader may hold a new ceremony or
 * open a new circle for it.
 *
 * Registration is public, like the rest of the door. Ceremonies and circles
 * are read by people: an anonymous caller gets `reader: null` and empty lists.
 * The reads come from `@medicine-wheel/client` (`episodes.get`,
 * `circlesHeldIn`) and `@medicine-wheel/community-identity` (`episode_path`
 * on a circle, 0.15.1). jgwill/medicine-wheel#141, jgwill/Miadi#647.
 */

import { circlesHeldIn, episodeNodeId } from "@medicine-wheel/client";
import { circleFromNode, circlesOf, mainCircleOf, membersOf } from "@medicine-wheel/community-identity";
import { resolveEpisode } from "@miadi/inquiry-weave";
import { mayWrite } from "@/lib/api-access";
import { identityOf, may, wheelFailure } from "@/lib/identity";
import { ceremonyReader } from "@/lib/ceremony-access";
import { wheel } from "@/lib/wheel";
import { chronicleRoot } from "@/app/chronicle/lib/getManifest";
import { titleOf } from "@/lib/episode-title";
import { EPISODE_PATH, type EpisodeWheelCircle, type EpisodeWheelView } from "@/lib/episode-wheel";
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience";
import { mainCircleNames } from "@/lib/episode-main-circle";
import { errorResponse, noStore, refOf, type RefRouteContext } from "../../shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const EPISODE_NUMBER = /^(?:ep)?\d+$/i;


export async function GET(request: Request, context: RefRouteContext) {
  const ref = await refOf(context);
  if (!EPISODE_NUMBER.test(ref) && !EPISODE_PATH.test(ref)) return noStore({ error: "invalid_ref", message: "An episode number or directory name is expected" }, 422);
  let episodePath: string;
  let episodeNumber: number | undefined;
  let episodeDir: string;
  try {
    const identity = await resolveEpisode(chronicleRoot(), ref);
    episodePath = identity.name;
    episodeNumber = identity.number;
    episodeDir = identity.dir;
  } catch (error) {
    return errorResponse(error);
  }
  // A community episode is not named to a visitor (jgwill/Miadi#712).
  if (await episodeHiddenFromRequest(request, episodePath)) {
    return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
  }
  const node_id = episodeNodeId(episodePath);
  const title = await titleOf(episodeDir);
  const episode = { path: episodePath, ...(episodeNumber !== undefined ? { number: episodeNumber } : {}), ...(title ? { title } : {}), node_id };
  const names = mainCircleNames({ path: episodePath, number: episodeNumber, title });

  try {
    const reader = await identityOf(request);
    const writer = await mayWrite(request);
    if (!reader) {
      const node = await wheel().nodes.get(node_id);
      return noStore({
        episode,
        registered: node !== null,
        reader: null,
        ceremonies: [],
        circles: [],
        hosts: [],
        can: { register: writer && node === null, create_circle: false, freestanding: writer },
        main: { circle_id: null, names, rename: false, open: false },
        truncated: false,
      } satisfies EpisodeWheelView);
    }

    const [held, circleNodes, edges] = await Promise.all([
      wheel().episodes.get(episodePath),
      wheel().nodes.list({ type: "circle", limit: "all" }),
      wheel().edges.list({ limit: "all" }),
    ]);
    const canRead = ceremonyReader(reader);
    const ceremonies = (await Promise.all(held.ceremonies.map(async (c) => ((await canRead(c)) ? c : null)))).filter(
      (c): c is NonNullable<typeof c> => c !== null,
    );

    const me = reader.person.id;
    // The same standing as GET /api/circles and POST /api/circles/[id]/ceremonies: the role, not the token kind.
    const admin = reader.person.role === "admin";
    const seats = new Map(circlesOf(me, edges.items).map((m) => [m.circle_id, m.role]));
    const circles = new Map(
      circleNodes.items.map(circleFromNode).filter((c): c is NonNullable<typeof c> => c !== null).map((c) => [c.id, c]),
    );

    const main = mainCircleOf(episodePath, [...circles.values()]);
    const named = new Map<string, EpisodeWheelCircle>();
    for (const h of circlesHeldIn(ceremonies)) {
      const c = circles.get(h.circle_id);
      named.set(h.circle_id, {
        id: h.circle_id,
        name: c?.name ?? "A circle no longer on the wheel",
        active: c?.active ?? false,
        member: seats.has(h.circle_id),
        opened_for: c?.episode_path === episodePath,
        main: main?.id === h.circle_id,
        gone: !c,
        ceremonies: h.ceremonies,
        open: h.open,
      });
    }
    for (const c of circles.values()) {
      if (c.episode_path !== episodePath || named.has(c.id)) continue;
      // A private circle is named to its members and admins only, and an inactive one likewise.
      // (A circle named above held a ceremony this reader may read, so naming it tells nothing new.)
      if (!seats.has(c.id) && !admin && (!c.is_public || !c.active)) continue;
      named.set(c.id, { id: c.id, name: c.name, active: c.active, member: seats.has(c.id), opened_for: true, main: main?.id === c.id, gone: false, ceremonies: 0, open: 0 });
    }

    // Where this reader may hold a ceremony now: the same seat rule as POST /api/circles/[id]/ceremonies.
    const facilitates = await may(reader, "facilitate_ceremony");
    const hosts = [...circles.values()]
      .filter((c) => c.active)
      .filter((c) => {
        if (admin) return true;
        const seat = seats.get(c.id);
        if (c.facilitator_id === me || seat === "facilitator") return true;
        return seat !== undefined && facilitates;
      })
      .map((c) => ({
        id: c.id,
        name: c.name,
        opened_for: c.episode_path === episodePath,
        seated: seats.has(c.id) || c.facilitator_id === me,
        members: membersOf(c.id, edges.items).length,
      }))
      .sort((a, b) => Number(b.opened_for) - Number(a.opened_for) || Number(b.seated) - Number(a.seated) || a.name.localeCompare(b.name));

    const createCircle = !me.startsWith("system:") && (await may(reader, "create_circles"));
    const mainSeen = main && named.has(main.id) ? main : null;
    return noStore({
      episode,
      registered: held.node !== null,
      reader: { id: me, name: reader.person.name, role: reader.person.role },
      ceremonies,
      circles: [...named.values()],
      hosts,
      can: {
        register: writer && held.node === null,
        create_circle: createCircle,
        freestanding: writer,
      },
      main: {
        circle_id: mainSeen?.id ?? null,
        names,
        rename: Boolean(mainSeen) && (admin || mainSeen!.facilitator_id === me || seats.get(mainSeen!.id) === "facilitator"),
        open: !main && held.node !== null && createCircle,
      },
      truncated: held.truncated,
    } satisfies EpisodeWheelView);
  } catch (err) {
    return wheelFailure(err, "episode wheel");
  }
}
