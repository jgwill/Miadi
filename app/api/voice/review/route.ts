// POST /api/voice/review — the #457 entry point.
// Accepts a `miadi.plan.audio_review.requested` payload, runs the Assembly
// Voice channel adapter, and returns the delivery manifest. `?dry_run=1` (or
// body `{ dry_run: true }`) produces a manifest with no live TTS/network.
import { NextResponse } from "next/server";
import { getAssemblyVoiceAdapter, type AudioReviewRequest } from "@miadi/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const b = (body ?? {}) as Record<string, unknown>;

  const url = new URL(req.url);
  const dryRun = url.searchParams.get("dry_run") === "1" || b.dry_run === true;

  const request: AudioReviewRequest = {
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
