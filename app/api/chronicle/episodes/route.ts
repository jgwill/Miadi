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
  mintEpisode,
  previewAllocation,
  type LineageEdgeRequest,
} from "@miadi/inquiry-weave";
import { requireApiAccess } from "@/lib/api-access";
import { openReviewCeremony, PERSON_REQUIRED, reviewPerson } from "@/lib/review-ceremony";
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
      circle_id: "optional: hold the review's talking circle in this circle",
      number: "optional; absent → allocated max+1 over disk ∪ origin/main ∪ wheel (never fills a hole)",
      date: "optional YYYY-MM-DD",
      status: "optional, default vessel",
      lineage: [{ field: "continues_from | relates_to", to: "<ref>", relation: "<prose>", reverse: "<prose, optional>" }],
      inquiry: { artefact: "<directory name on the server's inquiry shelf>", issue: "owner/repo#n (optional)" },
      register: "default true",
      land: "default true (commit + push, path-limited to the vessel files)",
      dryRun: "default false. A dry run writes nothing and answers ok:false by construction (nothing is proven). With review, it reads the review (a bad or missing one refuses) and answers review:null (nothing attached) plus wouldAttachReview: the version it would pin, the relation, the node and edge ids, and whether the talking circle would open or be owed",
    },
    note: "a POST without `number` twice mints two episodes; when a retry is possible, GET ?allocate=1 first and POST with the number",
  },
  "GET /api/chronicle/episodes/{ref}": "five-stage closing proof (public)",
  "POST /api/chronicle/episodes/{ref}/land": "commit + push the vessel files (recovery verb)",
  "POST /api/chronicle/episodes/{ref}/lineage": "{ field, to, relation, reverse?, land?, dryRun? }",
  "POST /api/chronicle/episodes/{ref}/inquiry": "{ artefact, issue?, land?, dryRun? }",
  "POST /api/chronicle/episodes/{ref}/register": "{ land?, dryRun? } — redeem a registration receipt",
  "GET /api/chronicle/episodes/{ref}/reviews": "the reviews the episode holds, their ceremonies, and whether a review moved past the version used (public; ?live=0 skips the service)",
  "POST /api/chronicle/episodes/{ref}/reviews": "{ review, relation?, obligations?, intention?, circle_id?, ceremony?, land?, dryRun? } — the review enters the episode and the wheel, and a person's talking circle about it opens (jgwill/Miadi#682)",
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
    chronicle: {
      root: context.chronicleRoot,
      inquiryRoot: context.inquiryRoot,
      wheel: context.wheelUrl,
    },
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
  const person = review && optionalBoolean(body.ceremony, true) ? await reviewPerson(request) : null;

  try {
    const result = await mintEpisode(doorContext(), {
      title: typeof body.title === "string" ? body.title : "",
      goal: typeof body.goal === "string" ? body.goal : "",
      references: Array.isArray(body.references) ? body.references.map(String) : [],
      number: body.number === undefined || body.number === null ? undefined : (body.number as number),
      date: optionalString(body.date),
      status: optionalString(body.status),
      lineage: lineageFromBody(body.lineage),
      inquiry,
      review,
      reviewRelation: optionalString(body.reviewRelation) ?? optionalString(body.relation),
      ceremony: optionalBoolean(body.ceremony, true),
      hold:
        review && optionalBoolean(body.ceremony, true)
          ? ({ identity, review: held }) =>
              openReviewCeremony(person, {
                episodePath: identity.name,
                episodeNumber: identity.number,
                review: held,
                intention: optionalString(body.intention),
                circleId: optionalString(body.circle_id),
                request,
              })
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
    return noStore(result, result.dryRun ? 200 : 201);
  } catch (error) {
    return errorResponse(error);
  }
}
