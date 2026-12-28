// GET /api/voice/audio/<key> → stream the MP3 from the AudioStore.
// Keys are single safe segments; traversal (`../`) is rejected by assertSafeKey.
import { NextResponse } from "next/server";
import { getAudioStore, assertSafeKey, getLedger } from "@miadi/voice";
import { episodeOf } from "@miadi/voice-client";
import { requireApiAccess } from "@/lib/api-access";
import { communityEpisodes, requestIsSignedIn } from "@/lib/chronicle-audience";
import { readFrom, readingVoices, requestExchangeFrom } from "@/lib/private-exchange";
import { isCompanionVoice } from "@miadi/companion-ui/thread";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * True when a message bound to an episode this caller may enter carries this
 * audio. People signed in hear every episode's voices, and a companion's reply
 * where its conversation opens to them (#1427). A visitor hears, in a
 * public episode, the ones that read a text of it (#712, #1367).
 */
async function belongsToAnEpisodeFor(key: string, req: Request): Promise<boolean> {
  const signedIn = await requestIsSignedIn(req);
  const { messages } = await getLedger().read();
  const hidden = signedIn ? new Set<string>() : communityEpisodes();
  for (const m of messages) {
    if (m.audio_file !== key) continue;
    const episode = episodeOf(m).episode;
    if (episode === null || hidden.has(episode)) continue;
    if (readingVoices(episode).has(m.id)) return true;
    if (!signedIn) continue;
    if (!isCompanionVoice(m)) return true;
    if (readFrom(await requestExchangeFrom(req, episode), m.timestamp)) return true;
  }
  return false;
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
  if (denied && !(await belongsToAnEpisodeFor(key, req))) return denied;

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
