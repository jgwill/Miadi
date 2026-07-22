// GET /api/voice/audio/<key> → stream the MP3 from the AudioStore.
// Keys are single safe segments; traversal (`../`) is rejected by assertSafeKey.
import { NextResponse } from "next/server";
import { getAudioStore, assertSafeKey } from "@miadi/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const { key: segments } = await params;
  const key = (segments ?? []).join("/");
  try {
    assertSafeKey(key);
  } catch {
    return NextResponse.json({ error: "Invalid key" }, { status: 400 });
  }

  const found = await getAudioStore().fetch(key);
  if (!found) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (found.kind === "redirect") {
    return NextResponse.redirect(found.url, 302);
  }
  return new NextResponse(new Uint8Array(found.bytes), {
    status: 200,
    headers: {
      "Content-Type": found.contentType,
      "Content-Length": String(found.bytes.length),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
