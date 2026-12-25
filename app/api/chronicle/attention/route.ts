/**
 * Human/agent HTTP door for Chronicle ATTENTION.
 *
 * The filesystem is never addressed by the caller. Episode and item identity
 * are resolved by @miadi/inquiry-weave, which also owns the answer transaction
 * shared with passages and MCP. Reads are public testimony; an answer needs a
 * writer, or a person given "Address Episode Attention" in /admin → People.
 * Refs: jgwill/Miadi#631, jgwill/Miadi#635.
 */

import { NextRequest, NextResponse } from "next/server";
import {
  ATTENTION_ANSWER_MAX_CHARS,
  ATTENTION_FILE,
  ATTENTION_RECEIPT_FILE,
  AttentionServiceError,
  EpisodeResolutionError,
  answerChronicleAttention,
  getChronicleAttention,
  listChronicleAttention,
} from "@miadi/inquiry-weave";
import { mayWrite, personAccess } from "@/lib/api-access";
import { requireMiadiAuth } from "@/lib/api-gate";
import { communityEpisodes, requestIsSignedIn } from "@/lib/chronicle-audience";
import { ADDRESS_ATTENTION_PERMISSION } from "@/lib/community/permissions";
import { identityOf, may } from "@/lib/identity";
import { chronicleRoot } from "@/app/chronicle/lib/getManifest";
import { landDoorWrite } from "@/lib/chronicle-landing";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function noStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

function configuredWheelUrl(): string {
  return (
    process.env.MW_API_URL_OVERRIDE ??
    process.env.MW_API_URL ??
    process.env.MIADI_CHRONICLE_MW_URL ??
    ""
  );
}

function errorResponse(error: unknown) {
  if (error instanceof AttentionServiceError) {
    const status =
      error.code === "invalid_answer"
        ? 422
        : error.code === "store_not_found" || error.code === "item_not_found"
          ? 404
          : 409;
    return noStore({ error: error.code, message: error.message }, status);
  }
  if (error instanceof EpisodeResolutionError) {
    return noStore({ error: "episode_not_found", message: error.message }, 404);
  }
  const message = error instanceof Error ? error.message : String(error);
  console.error("[chronicle/attention]", error);
  return noStore({ error: "attention_failed", message }, 500);
}

/** Would an answer from this caller be admitted? For the `capabilities` answer. */
async function mayAnswer(request: Request): Promise<boolean> {
  if (await mayWrite(request)) return true;
  const access = await personAccess(request, "POST");
  return access !== null && (await may(access.identity, ADDRESS_ATTENTION_PERMISSION));
}

/** Null to proceed: a writer, then a person given the permission. A known person without it gets a 403 naming it. */
async function requireAnswer(request: Request): Promise<Response | null> {
  const denied = requireMiadiAuth(request, { write: true });
  if (!denied) return null;
  const access = await personAccess(request);
  if (!access) return denied;
  if (access.tier === "write") return null;
  if (await may(access.identity, ADDRESS_ATTENTION_PERMISSION)) return null;
  return noStore(
    {
      error: "forbidden",
      message: `${access.identity.person.name} may not answer Attention. It needs "Address Episode Attention"; an admin gives it in /admin → People → Additional permissions.`,
      needs: [ADDRESS_ATTENTION_PERMISSION],
    },
    403,
  );
}

/** List open/all items, or pull one item and its episode-local context. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  // Chronicle rooms are public, and their Attention record is part of what a
  // community reader may witness. This capability is intentionally narrower
  // than Tide working-state reads: no pane, host, or runtime state is exposed.
  // The answer gate is still evaluated so the host can render an honest answer
  // or view-only variant without attempting a mutation first.
  const capabilities = {
    view: true,
    answer: await mayAnswer(request),
  };
  if (params.get("capabilities") === "1") return noStore({ capabilities });

  const episode = params.get("episode")?.trim() || undefined;
  const id = params.get("id")?.trim() || undefined;
  const stateParam = params.get("state") ?? "open";
  if (!(["open", "answered", "all"] as string[]).includes(stateParam)) {
    return noStore(
      {
        error: "invalid_state",
        message: "state must be open, answered, or all",
      },
      400,
    );
  }
  if (id && !episode) {
    return noStore(
      {
        error: "episode_required",
        message: "episode is required when id is given",
      },
      400,
    );
  }

  // An episode for the community keeps its Attention from a visitor (jgwill/Miadi#712).
  const hidden = (await requestIsSignedIn(request)) ? new Set<string>() : communityEpisodes();
  try {
    if (episode && id) {
      const item = await getChronicleAttention(chronicleRoot(), episode, id, {
        includeContext: true,
      });
      if (hidden.has(item.episode)) return noStore({ error: "item_not_found", message: "No such Attention item" }, 404);
      return noStore({ capabilities, item });
    }
    const items = (
      await listChronicleAttention(chronicleRoot(), {
        episode,
        state: stateParam as "open" | "answered" | "all",
        includeContext: params.get("context") === "1",
      })
    ).filter((item) => !hidden.has(item.episode));
    return noStore({ capabilities, count: items.length, items });
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * Record one explicit answer, land the two files it wrote, then report file, wheel and landing.
 * `land: false` leaves them in the checkout for a caller that commits its own work.
 */
export async function POST(request: NextRequest) {
  const denied = await requireAnswer(request);
  if (denied) return denied;

  let body: {
    episode?: unknown;
    id?: unknown;
    answer?: unknown;
    expectedState?: unknown;
    land?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return noStore(
      { error: "invalid_json", message: "request body must be JSON" },
      400,
    );
  }

  const episode = typeof body.episode === "string" ? body.episode.trim() : "";
  const id = typeof body.id === "string" ? body.id.trim() : "";
  const answer = typeof body.answer === "string" ? body.answer : "";
  if (!episode || !id) {
    return noStore(
      { error: "identity_required", message: "episode and id are required" },
      422,
    );
  }
  if (!answer.trim()) {
    return noStore(
      { error: "invalid_answer", message: "answer must not be empty" },
      422,
    );
  }
  if (answer.length > ATTENTION_ANSWER_MAX_CHARS) {
    return noStore(
      {
        error: "invalid_answer",
        message: `answer exceeds ${ATTENTION_ANSWER_MAX_CHARS} characters`,
      },
      422,
    );
  }
  if (body.expectedState !== undefined && body.expectedState !== "open") {
    return noStore(
      {
        error: "invalid_expected_state",
        message: "the answer door expects state=open",
      },
      422,
    );
  }

  try {
    const result = await answerChronicleAttention(
      chronicleRoot(),
      episode,
      id,
      answer,
      {
        expectedState: "open",
        mwUrl: configuredWheelUrl(),
      },
    );
    const landing = await landDoorWrite({
      door: "POST /api/chronicle/attention",
      episode: result.episode,
      files: [ATTENTION_FILE, ATTENTION_RECEIPT_FILE],
      what: `attention ${id} answered`,
      by: (await identityOf(request).catch(() => null))?.person.name,
      land: body.land,
    });
    return noStore({ ok: true, result, landing });
  } catch (error) {
    return errorResponse(error);
  }
}
