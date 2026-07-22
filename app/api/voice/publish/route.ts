// POST /api/voice/publish — the "publish voice" entry point.
// { text, persona?, lang?, source?, project_path? } → produce() → 201 { message }.
import { NextResponse } from "next/server";
import { produce } from "@miadi/voice";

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
  const text = typeof b.text === "string" ? b.text : "";
  if (!text.trim()) {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }

  const lang = b.lang === "fr" || b.lang === "en" ? b.lang : undefined;

  try {
    const message = await produce({
      text,
      persona: typeof b.persona === "string" ? b.persona : undefined,
      lang,
      source: typeof b.source === "string" ? b.source : "manual",
      projectPath: typeof b.project_path === "string" ? b.project_path : undefined,
    });
    return NextResponse.json({ message }, { status: 201 });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Producer failed" },
      { status: 500 },
    );
  }
}
