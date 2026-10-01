// GET /api/voice/audio/<key> → stream the MP3 from the AudioStore.
// Keys are single safe segments; traversal (`../`) is rejected by assertSafeKey.
import { NextResponse } from "next/server";
import { getAudioStore, assertSafeKey, getLedger } from "@miadi/voice";
import { episodeOf } from "@miadi/voice-client";
import { requireApiAccess } from "@/lib/api-access";
import { communityEpisodes } from "@/lib/chronicle-audience";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * True when a message bound to a public chronicle episode carries this audio:
 * the room plays it to anyone. An episode for the community does not (#712).
 */
async function belongsToAPublicEpisode(key: string): Promise<boolean> {
  const { messages } = await getLedger().read();
  const hidden = communityEpisodes();
  return messages.some((m) => {
    if (m.audio_file !== key) return false;
    const episode = episodeOf(m).episode;
    return episode !== null && !hidden.has(episode);
  });
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  const { key: segments } = await params;
  const key = (segments ?? []).join("/");
  try {
    assertSafeKey(key);
  } catch {
    return NextResponse.json({ error: "Invalid key" }, { status: 400 });
  }

  // A reader of the ledger hears everything; anyone else hears what an episode
  // room plays (jgwill/Miadi#712).
  const denied = await requireApiAccess(req);
  if (denied && !(await belongsToAPublicEpisode(key))) return denied;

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
      // private: a shared cache in front of this host must not answer the next
      // visitor with audio this one was allowed to hear.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
