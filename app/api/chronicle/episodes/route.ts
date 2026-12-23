/**
 * The Chronicle episode door — mint a vessel without touching the files.
 *
 *   GET  /api/chronicle/episodes                usage, capabilities,
 *        ?allocate=1                            allocation preview (max+1 over disk ∪ origin ∪ wheel)
 *        ?number=N                              is N free everywhere the chronicle is known
 *   POST /api/chronicle/episodes                mint → register → land (commit + push) → prove
 *
 * Design: miadi-orchestration-kit foundations/chronicle-one-skill/03-api-design.md.
 * Ref: jgwill/Miadi#621, jgwill/Miadi#584, jgwill/Miadi#501.
 */

import {
  checkEpisodeNumber,
  landEpisode,
  mintEpisode,
  previewAllocation,
  type LineageEdgeRequest,
} from "@miadi/inquiry-weave";
import { requireApiAccess } from "@/lib/api-access";
import { openReviewCeremony, PERSON_REQUIRED, reviewPerson } from "@/lib/review-ceremony";
import { episodeAuthor, mainCircleNames, NO_AUTHOR, openEpisodeMainCircle, type MainCircleHold } from "@/lib/episode-main-circle";
import { actsAsFactory } from "@/lib/miadi-factory";
import { titleOf } from "@/lib/episode-title";
import {
  capabilities,
  doorContext,
  errorResponse,
  noStore,
  optionalBoolean,
  optionalString,
  readJsonBody,
} from "./shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const USAGE = {
  "GET /api/chronicle/episodes": "this document; ?allocate=1 previews the next number; ?number=N checks one number",
  "POST /api/chronicle/episodes": {
    body: {
      title: "required unless review is given (then the review's title)",
      goal: "required unless review is given (then a sentence naming the review, reported in fromReview)",
      references: ["required, ≥1, unless review is given (then miadi-review:<uuid>); the first owner/repo#n becomes source_issue"],
      review: "optional: a review URL, its /json form, miadi-review:<uuid> or the uuid — the episode is born from it and holds it as POST …/reviews would, talking circle included for a person",
      reviewRelation: "optional kebab-case contribution, default discusses",
      intention: "optional: what the review's talking circle holds, in the person's words",
      circle_id: "optional: hold the review's talking circle in this circle (default: the episode's main circle)",
      mainCircle: "default true: the episode is born with its main circle and main ceremony, opened by the person (x-miadi-person-token beside the writer token, or the bearer or cookie of the person); with the writer token alone, by the Miadi Factory for the episode's author (jgwill/Miadi#867, K12)",
      author: "optional: the episode's author, by person id or exact name, whom the Factory seats as the circle's facilitator; absent, MIADI_EPISODE_AUTHOR",
      circle_name: "optional: the main circle's name; absent, the default of mainCircle.names, which the person may choose from later",
      circle_intention: "optional: what the main ceremony holds, in the person's words; absent, the episode's goal",
      spirits: ["optional: agent-spirits seated in the main circle, by person id or exact name; absent, MIADI_EPISODE_SPIRITS"],
      number: "optional; absent → allocated max+1 over disk ∪ origin/main ∪ wheel (never fills a hole)",
      date: "optional YYYY-MM-DD",
      status: "optional, default vessel",
      audience: "optional: community (default, people signed in to Miadi) or public (everyone). The answer says which, in audience and readBy",
      openedAs: { branch: "made_again | starts_from | separate (chapter is refused: it takes no episode number)", of: "<ref>, for made_again and starts_from", reason: "why this branch holds, kept in episode.yaml" },
      lineage: [{ field: "continues_from | branch_of | relates_to", to: "<ref>", relation: "<prose>", reverse: "<prose, optional>" }],
      inquiry: { artefact: "<directory name on the server's inquiry shelf>", issue: "owner/repo#n (optional)" },
      register: "default true",
      land: "default true (commit + push, path-limited to the vessel files)",
      dryRun: "default false. A dry run writes nothing and answers ok:false by construction (nothing is proven). With review, it reads the review (a bad or missing one refuses) and answers review:null (nothing attached) plus wouldAttachReview: the version it would pin, the relation, the node and edge ids, and whether the talking circle would open or be owed",
    },
    note: "a POST without `number` twice mints two episodes; when a retry is possible, GET ?allocate=1 first and POST with the number",
  },
  "POST /api/chronicle/episodes/audience": "{ episodes: [<ref>], set?: community | public, because?, confirm?, dryRun? } without set, who can read each episode. Opening one to the public answers first with the files a visitor would see and a code to send back in confirm",
  "GET /api/chronicle/episodes/{ref}": "five-stage closing proof (public)",
  "POST /api/chronicle/episodes/{ref}/land": "commit + push the vessel files (recovery verb)",
  "POST /api/chronicle/episodes/{ref}/lineage": "{ field, to, relation, reverse?, land?, dryRun? }",
  "POST /api/chronicle/episodes/{ref}/inquiry": "{ artefact, issue?, land?, dryRun? }",
  "POST /api/chronicle/episodes/{ref}/register": "{ land?, dryRun? } — redeem a registration receipt",
  "GET /api/chronicle/episodes/{ref}/reviews": "the reviews the episode holds, their ceremonies, and whether a review moved past the version used (public; ?live=0 skips the service)",
  "POST /api/chronicle/episodes/{ref}/reviews": "{ review, relation?, obligations?, intention?, circle_id?, ceremony?, land?, dryRun? } — the review enters the episode and the wheel, and a person's talking circle about it opens (jgwill/Miadi#682)",
  "GET /api/chronicle/episodes/{ref}/circle": "the episode's main circle, its main ceremony and the name variations (a signed-in reader)",
  "POST /api/chronicle/episodes/{ref}/circle": "{ name?, intention?, spirits?, land?, dryRun? } — open the main circle and ceremony of an episode that has none (jgwill/Miadi#867)",
  "GET /api/chronicle/episodes/{ref}/wheel": "the episode on the medicine wheel: registered?, and for a signed-in reader its ceremonies, its circles, and where they may open a new one (jgwill/medicine-wheel#141)",
  auth: "every POST needs the writer token (Authorization: Bearer, x-miadi-token, or ?token=); GETs are public",
  ref: "an episode number, epNNN, or the directory name — never a path",
  design: "miadi-orchestration-kit foundations/chronicle-one-skill/03-api-design.md",
};

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const context = doorContext();
  const body: Record<string, unknown> = {
    usage: USAGE,
    capabilities: await capabilities(request),
    // This host's folders and wheel address, for people who read the API. The usage document stays public.
    ...((await requireApiAccess(request))
      ? {}
      : {
          chronicle: {
            root: context.chronicleRoot,
            inquiryRoot: context.inquiryRoot,
            wheel: context.wheelUrl,
          },
        }),
  };
  // Number checks and allocation name every folder, community ones included:
  // minting aids for people who read the API (jgwill/Miadi#712).
  if (params.get("number") !== null || params.get("allocate") === "1") {
    const denied = await requireApiAccess(request);
    if (denied) return denied;
  }
  try {
    const numberParam = params.get("number");
    if (numberParam !== null) {
      const number = Number(numberParam);
      if (!Number.isSafeInteger(number) || number < 1) {
        return noStore({ error: "invalid_number", message: "number must be a positive integer" }, 422);
      }
      const check = await checkEpisodeNumber(context, number);
      body.number = { value: number, free: !check.taken, existing: check.existing, observed: check.observed };
    }
    if (params.get("allocate") === "1") {
      const allocation = await previewAllocation(context, { skipFetch: numberParam !== null });
      body.allocation = allocation;
    }
    return noStore(body);
  } catch (error) {
    return errorResponse(error);
  }
}

function lineageFromBody(value: unknown): LineageEdgeRequest[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) return [{ field: "" as LineageEdgeRequest["field"], to: "", relation: "" }];
  return value.map((edge) => {
    const record = (edge && typeof edge === "object" ? edge : {}) as Record<string, unknown>;
    return {
      field: record.field as LineageEdgeRequest["field"],
      to: typeof record.to === "string" ? record.to : "",
      relation: typeof record.relation === "string" ? record.relation : "",
      reverse: optionalString(record.reverse),
    };
  });
}

/**
 * The episode's references. A mint that weaves an inquiry and names no
 * reference rests on that inquiry: its shelf address and its issue. The
 * connector's approved inquiry-to-episode request and /research's "Start an
 * episode" send only the inquiry, and were refused with identity_required
 * (jgwill/Miadi#884).
 */
function referencesOf(given: unknown, inquiry: { artefact: string; issue?: string } | undefined): string[] {
  const listed = Array.isArray(given) ? given.map(String).map((r) => r.trim()).filter(Boolean) : []
  if (listed.length > 0 || !inquiry?.artefact) return listed
  const issue = inquiry.issue?.match(/^([\w.-]+)\/([\w.-]+)#(\d+)$/)
  return [`inquiry-artefact:${inquiry.artefact}`, ...(issue ? [`https://github.com/${issue[1]}/${issue[2]}/issues/${issue[3]}`] : inquiry.issue ? [inquiry.issue] : [])]
}

export async function POST(request: Request) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;

  const read = await readJsonBody(request);
  if ("denied" in read) return read.denied;
  const body = read.body;

  const inquiry =
    body.inquiry && typeof body.inquiry === "object"
      ? {
          artefact: String((body.inquiry as Record<string, unknown>).artefact ?? ""),
          issue: optionalString((body.inquiry as Record<string, unknown>).issue),
        }
      : undefined;

  const review = optionalString(body.review);
  const reviewCircle = Boolean(review) && optionalBoolean(body.ceremony, true);
  const wantsMain = optionalBoolean(body.mainCircle, true);
  const person = reviewCircle || wantsMain ? await reviewPerson(request) : null;
  const spirits = Array.isArray(body.spirits) ? body.spirits.filter((s): s is string => typeof s === "string") : undefined;
  // The episode's main circle opens once: inside a review's hold (so the review is talked about in it), else after the mint. #867
  let main: MainCircleHold | undefined;
  const openMain = async (identity: { name: string; number?: number }, title?: string) => {
    main = await openEpisodeMainCircle(person, {
      episodePath: identity.name,
      episodeNumber: identity.number,
      title,
      goal: optionalString(body.goal),
      name: optionalString(body.circle_name),
      intention: optionalString(body.circle_intention),
      spirits,
      author: optionalString(body.author),
      request,
    }).catch((error: unknown): MainCircleHold => ({
      state: "owed",
      reason: error instanceof Error ? error.message : String(error),
      names: mainCircleNames({ path: identity.name, number: identity.number, title }),
    }));
    return main;
  };

  try {
    const result = await mintEpisode(doorContext(), {
      title: typeof body.title === "string" ? body.title : "",
      goal: typeof body.goal === "string" ? body.goal : "",
      references: referencesOf(body.references, inquiry),
      number: body.number === undefined || body.number === null ? undefined : (body.number as number),
      date: optionalString(body.date),
      status: optionalString(body.status),
      audience: body.audience as string | undefined,
      lineage: lineageFromBody(body.lineage),
      openedAs:
        body.openedAs && typeof body.openedAs === "object"
          ? {
              branch: String((body.openedAs as Record<string, unknown>).branch ?? ""),
              of: optionalString((body.openedAs as Record<string, unknown>).of) ?? ((body.openedAs as Record<string, unknown>).of as number | undefined),
              reason: String((body.openedAs as Record<string, unknown>).reason ?? ""),
            }
          : undefined,
      inquiry,
      review,
      reviewRelation: optionalString(body.reviewRelation) ?? optionalString(body.relation),
      ceremony: optionalBoolean(body.ceremony, true),
      hold: reviewCircle
        ? async ({ identity, review: held }) => {
            const opened = wantsMain ? await openMain(identity, optionalString(body.title) ?? held.title) : undefined;
            return openReviewCeremony(person, {
              episodePath: identity.name,
              episodeNumber: identity.number,
              review: held,
              intention: optionalString(body.intention),
              circleId: optionalString(body.circle_id) ?? (opened && opened.state !== "owed" ? opened.circle.id : undefined),
              request,
            });
          }
        : undefined,
      register: optionalBoolean(body.register, true),
      land: optionalBoolean(body.land, true),
      dryRun: optionalBoolean(body.dryRun, false),
    });
    // The library cannot know who the opener acts for; this route does. #682
    if (result.wouldAttachReview?.ceremony.expect === "opener-runs") {
      result.wouldAttachReview.ceremony = person && !person.person.id.startsWith("system:")
        ? { expect: "opens", reason: `as ${person.person.name}, in a circle opened for this episode or a new review circle; seat rules are checked when it opens` }
        : { expect: "owed", reason: PERSON_REQUIRED };
    }
    if (!wantsMain) return noStore(result, result.dryRun ? 200 : 201);
    if (result.dryRun) {
      const names = mainCircleNames({ path: result.identity.name, number: result.identity.number, title: optionalString(body.title) });
      const author = actsAsFactory(person) ? await episodeAuthor(optionalString(body.author)) : null;
      const wouldOpenMainCircle = author
        ? { expect: "opens", reason: `as Miadi Factory, for ${author.name}, facilitator of the episode's main circle`, names }
        : person && !person.person.id.startsWith("system:")
          ? { expect: "opens", reason: `as ${person.person.name}, facilitator of the episode's main circle`, names }
          : { expect: "owed", reason: actsAsFactory(person) ? NO_AUTHOR : PERSON_REQUIRED, names };
      return noStore({ ...result, wouldOpenMainCircle }, 200);
    }
    const title = optionalString(body.title) ?? (await titleOf(result.identity.dir).catch(() => undefined)) ?? undefined;
    if (!main && (result.registration.state === "registered" || result.registration.state === "already-registered")) await openMain(result.identity, title);
    if (!main) {
      main = { state: "owed", reason: "the episode is not on the wheel yet; POST …/register, then POST …/circle", names: mainCircleNames({ path: result.identity.name, number: result.identity.number, title }) };
    }
    // The main ceremony's note is not one of the vessel files the mint lands, whether it was written
    // inside a review's hold or after the mint, so it is landed now.
    let mainLanding: Awaited<ReturnType<typeof landEpisode>> | null = null;
    if (main.state !== "owed" && main.note?.written && optionalBoolean(body.land, true)) {
      mainLanding = await landEpisode(doorContext(), result.identity.name, { subject: `ep${result.identity.number ?? ""}: the main circle opens (${main.circle.name})` }).catch(() => null);
      if (!mainLanding?.ok) result.owedActions.push(`POST /api/chronicle/episodes/${result.identity.name}/land (the main ceremony's note)`);
    }
    return noStore({ ...result, mainCircle: main, ...(mainLanding ? { mainCircleLanding: mainLanding.landing } : {}) }, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
