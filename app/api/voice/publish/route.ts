import { requireMiadiAuth } from "@/lib/api-gate"
// POST /api/voice/publish — the "publish voice" entry point.
// { text, persona?, lang?, source?, project_path? } → produce() → 201 { message }.
import { NextResponse } from "next/server";
import { produce, isKnownPersona, MAX_TEXT_LENGTH, MAX_FIELD_LENGTH } from "@miadi/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = requireMiadiAuth(req, { write: true });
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
  if (b.source !== undefined && (typeof b.source !== "string" || b.source.length > MAX_FIELD_LENGTH)) {
    return NextResponse.json({ error: "invalid source" }, { status: 400 });
  }

  const lang = b.lang === "fr" || b.lang === "en" ? b.lang : undefined;

  try {
    const message = await produce({
      text,
      // The publisher's return address. Fields the server stamps (serverHost,
      // reach, attested) are added inside produce() and cannot be supplied here.
      origin: (b.origin ?? undefined) as Parameters<typeof produce>[0]["origin"],
      persona: typeof b.persona === "string" ? b.persona : undefined,
      lang,
      source: typeof b.source === "string" ? b.source : "manual",
      projectPath: typeof b.project_path === "string" ? b.project_path : undefined,
    });
    return NextResponse.json({ message }, { status: 201 });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Producer failed";
    const status = /timed out/i.test(msg) ? 504 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
