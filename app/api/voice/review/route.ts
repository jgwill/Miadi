import { requireApiAccess } from "@/lib/api-access"
// POST /api/voice/review — the #457 entry point.
// Accepts a `miadi.plan.audio_review.requested` payload, runs the Assembly
// Voice channel adapter, and returns the delivery manifest. `?dry_run=1` (or
// body `{ dry_run: true }`) produces a manifest with no live TTS/network.
import { NextResponse } from "next/server";
import {
  getAssemblyVoiceAdapter,
  isKnownPersona,
  checkOriginInput,
  ORIGIN_CONTRACT_HELP,
  MAX_TEXT_LENGTH,
  MAX_FIELD_LENGTH,
  type AudioReviewRequest,
  type VoiceOriginInput,
} from "@miadi/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = await requireApiAccess(req, { write: true });
  if (denied) return denied;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const b = (body ?? {}) as Record<string, unknown>;

  const text = typeof b.text === "string" ? b.text : "";
  if (!text.trim()) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }
  if (text.length > MAX_TEXT_LENGTH) {
    return NextResponse.json(
      { error: `text exceeds ${MAX_TEXT_LENGTH} characters` },
      { status: 400 },
    );
  }
  if (b.persona !== undefined && (typeof b.persona !== "string" || !isKnownPersona(b.persona))) {
    return NextResponse.json({ error: "unknown persona" }, { status: 400 });
  }
  for (const f of ["target", "source_session_id", "plan_pane_id", "review_pack_id"] as const) {
    const v = b[f];
    if (v !== undefined && (typeof v !== "string" || v.length > MAX_FIELD_LENGTH)) {
      return NextResponse.json({ error: `invalid ${f}` }, { status: 400 });
    }
  }

  const url = new URL(req.url);
  const dryRun = url.searchParams.get("dry_run") === "1" || b.dry_run === true;

  // A live review delivery appends to the same ledger as `/publish`, so it owes
  // the same return address. A dry run writes nothing and needs none — the
  // distinction is what the request DOES, not which route it arrived on.
  if (!dryRun) {
    const originProblems = checkOriginInput(b.origin as VoiceOriginInput | undefined);
    if (originProblems.length > 0) {
      return NextResponse.json(
        {
          error: "origin is required — a voice nobody can answer is refused",
          problems: originProblems,
          help: ORIGIN_CONTRACT_HELP,
        },
        { status: 400 },
      );
    }
  }

  const request: AudioReviewRequest = {
    origin: b.origin as VoiceOriginInput | undefined,
    text: typeof b.text === "string" ? b.text : "",
    persona: typeof b.persona === "string" ? b.persona : undefined,
    lang: b.lang === "fr" || b.lang === "en" ? b.lang : undefined,
    target: typeof b.target === "string" ? b.target : undefined,
    source_session_id:
      typeof b.source_session_id === "string" ? b.source_session_id : undefined,
    plan_pane_id: typeof b.plan_pane_id === "string" ? b.plan_pane_id : undefined,
    review_pack_id: typeof b.review_pack_id === "string" ? b.review_pack_id : undefined,
    project_path: typeof b.project_path === "string" ? b.project_path : undefined,
    metadata:
      b.metadata && typeof b.metadata === "object"
        ? (b.metadata as Record<string, unknown>)
        : undefined,
  };

  const manifest = await getAssemblyVoiceAdapter().deliver(request, { dryRun });
  return NextResponse.json(manifest, { status: manifest.ok ? 200 : 500 });
}
