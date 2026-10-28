/**
 *   GET  /api/chronicle/episodes/{ref}/circle   the episode's main circle, its main ceremony and the name variations
 *   POST /api/chronicle/episodes/{ref}/circle   { name?, intention?, spirits?, author?, handToFactory?, land?, dryRun? }
 *
 * The main circle is where an episode's person and agent-spirits talk as it
 * develops (`episode_role: 'main'`, jgwill/medicine-wheel#168), and the main
 * ceremony is the talking circle in it held about the episode. The mint door
 * opens both when an episode is born for a person; this door opens them for
 * an episode born without them (before jgwill/Miadi#867, or with no person
 * present), and answers what is already there. A person opens it with the
 * cookie, the person's bearer, or `x-miadi-person-token` beside the writer
 * token. The writer token alone is the Factory, which opens it for the
 * episode's author (`author`, else MIADI_EPISODE_AUTHOR; K12). The circle is
 * held by the Factory (`lib/miadi-factory.ts`); `handToFactory: true` hands it
 * one a person held before 2026-10-28. The ceremony's
 * note is landed for a writer; otherwise it waits in the vessel and
 * `owedActions` names the land door.
 */

import { circleFromNode, mainCeremonyOf, mainCircleOf, membersOf } from "@medicine-wheel/community-identity";
import { landEpisode, resolveEpisode } from "@miadi/inquiry-weave";
import { mayWrite } from "@/lib/api-access";
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience";
import { chronicleRoot } from "@/app/chronicle/lib/getManifest";
import { titleOf } from "@/lib/episode-title";
import { identityOf, wheelFailure } from "@/lib/identity";
import { episodeAuthor, mainCircleNames, NO_AUTHOR, openEpisodeMainCircle } from "@/lib/episode-main-circle";
import { actsAsFactory } from "@/lib/miadi-factory";
import { PERSON_REQUIRED, reviewPerson } from "@/lib/review-ceremony";
import { wheel } from "@/lib/wheel";
import {
  doorContext,
  errorResponse,
  noStore,
  optionalBoolean,
  optionalString,
  readJsonBody,
  refOf,
  type RefRouteContext,
} from "../../shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function episodeOf(request: Request, context: RefRouteContext) {
  const identity = await resolveEpisode(chronicleRoot(), await refOf(context));
  // A community episode is not named to a visitor (jgwill/Miadi#712).
  if (await episodeHiddenFromRequest(request, identity.name)) return null;
  const title = await titleOf(identity.dir);
  return { path: identity.name, number: identity.number, ...(title ? { title } : {}) };
}

const NOT_FOUND = { error: "episode_not_found", message: "No episode answers to that reference" };

export async function GET(request: Request, context: RefRouteContext) {
  let episode: Awaited<ReturnType<typeof episodeOf>>;
  try {
    episode = await episodeOf(request, context);
  } catch (error) {
    return errorResponse(error);
  }
  if (!episode) return noStore(NOT_FOUND, 404);
  const names = mainCircleNames(episode);
  try {
    const reader = await identityOf(request);
    // A circle is private to its members and admins: a visitor learns only the names it would carry.
    if (!reader) return noStore({ episode, names, reader: null, main: null });
    const [nodes, edges] = await Promise.all([wheel().nodes.list({ type: "circle", limit: "all" }), wheel().edges.list({ limit: "all" })]);
    const circle = mainCircleOf(episode.path, nodes.items.map(circleFromNode).filter((c): c is NonNullable<typeof c> => c !== null));
    const me = reader.person;
    const admin = me.role === "admin";
    const members = circle ? membersOf(circle.id, edges.items) : [];
    const seated = members.some((m) => m.person_id === me.id);
    if (!circle || (!admin && !seated && !circle.is_public)) return noStore({ episode, names, reader: { id: me.id, name: me.name, role: me.role }, main: null });
    const ceremony = mainCeremonyOf((await wheel().ceremonies.list({ circle_id: circle.id, limit: "all" })).items, { episode_path: episode.path, circle_id: circle.id });
    const facilitator = admin || circle.facilitator_id === me.id || members.some((m) => m.person_id === me.id && m.role === "facilitator");
    return noStore({
      episode,
      names,
      reader: { id: me.id, name: me.name, role: me.role },
      main: {
        circle: { id: circle.id, name: circle.name, facilitator_id: circle.facilitator_id, members: members.map((m) => ({ person_id: m.person_id, role: m.role })) },
        ceremony: ceremony ? { id: ceremony.id, timestamp: ceremony.timestamp } : null,
        can: { rename: facilitator },
      },
    });
  } catch (err) {
    return wheelFailure(err, "episode main circle");
  }
}

export async function POST(request: Request, context: RefRouteContext) {
  const read = await readJsonBody(request);
  if ("denied" in read) return read.denied;
  const body = read.body;
  let episode: Awaited<ReturnType<typeof episodeOf>>;
  try {
    episode = await episodeOf(request, context);
  } catch (error) {
    return errorResponse(error);
  }
  if (!episode) return noStore(NOT_FOUND, 404);
  const person = await reviewPerson(request);
  const spirits = Array.isArray(body.spirits) ? body.spirits.filter((s): s is string => typeof s === "string") : undefined;
  if (optionalBoolean(body.dryRun, false)) {
    const names = mainCircleNames(episode);
    const author = actsAsFactory(person) ? await episodeAuthor(optionalString(body.author)) : null;
    const as = author ? `Miadi Factory, for ${author.name}` : person && !person.person.id.startsWith("system:") ? person.person.name : null;
    const reason = actsAsFactory(person) ? NO_AUTHOR : PERSON_REQUIRED;
    return noStore({ episode, dryRun: true, expect: as ? "opens" : "owed", ...(as ? { as } : { reason }), names, name: optionalString(body.name) ?? names[0].name });
  }
  try {
    const main = await openEpisodeMainCircle(person, {
      episodePath: episode.path,
      episodeNumber: episode.number,
      title: episode.title,
      name: optionalString(body.name),
      intention: optionalString(body.intention),
      spirits,
      author: optionalString(body.author),
      handToFactory: optionalBoolean(body.handToFactory, false),
      request,
    });
    const owedActions: string[] = [];
    let landing = null;
    if (main.state !== "owed" && main.note?.written && optionalBoolean(body.land, true)) {
      if (await mayWrite(request)) {
        const landed = await landEpisode(doorContext(), episode.path, { subject: `ep${episode.number ?? ""}: the main circle opens (${main.circle.name})` });
        landing = landed.landing;
        if (!landed.ok) owedActions.push(...landed.owedActions);
      } else {
        owedActions.push(`POST /api/chronicle/episodes/${episode.path}/land (the main ceremony's note, with the writer token)`);
      }
    }
    return noStore({ episode, mainCircle: main, landing, owedActions }, main.state === "opened" ? 201 : 200);
  } catch (err) {
    return wheelFailure(err, "episode main circle open");
  }
}
