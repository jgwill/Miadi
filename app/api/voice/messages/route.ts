// GET /api/voice/messages → the full manifest { messages: [] }.
// GET /api/voice/messages?episode=<folder> → the episode's playback projection
//   { episode, voices: [], unplayable: [] } (jgwill/Miadi#604).
//
// The unscoped answer is byte-identical to what this route returned before the
// parameter existed. The scoped answer filters through @miadi/voice-client's
// `filterByEpisode`/`episodeOf` — the single implementation of the binding
// read (voice-episode-binding.spec.md § Playback path) — never a parallel
// filter written here. This route serves the LEDGER corpus; the folder corpus
// meets it only in the room projection (`app/chronicle/lib/episodeRoom.ts`),
// which is the one place the spec lets the two corpora meet (spec:527-545).
import { NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/api-access";
import { episodeHiddenFromRequest, requestIsSignedIn } from "@/lib/chronicle-audience";
import { FROM_THE_START, readFrom, readingVoices, requestExchangeFrom } from "@/lib/private-exchange";
import { isCompanionVoice } from "@miadi/companion-ui/thread";
import { getLedger } from "@miadi/voice";
import {
  EPISODE_FOLDER_PATTERN,
  VOICE_ROUTES,
  episodeFolderOf,
  episodeOf,
  filterByEpisode,
} from "@miadi/voice-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  // The whole ledger is the operator's: agents' messages with host paths and
  // pane names (jgwill/Miadi#712). Of a public episode, a visitor gets the voices
  // that read one of its texts, and nothing a companion and a person said to
  // each other (jgwill/Miadi#1367). A person signed in also gets the episode's other
  // recordings, and a companion's replies where its conversation opens to them (#1427).
  const raw = new URL(req.url).searchParams.get("episode");
  if (raw === null) {
    const denied = await requireApiAccess(req);
    if (denied) return denied;
    return NextResponse.json(await getLedger().read());
  }
  const manifest = await getLedger().read();

  const episode = episodeFolderOf(raw.trim());
  if (!EPISODE_FOLDER_PATTERN.test(episode)) {
    return NextResponse.json(
      { error: "episode must be a chronicle folder name (YYYY-MM-DD-episode-NNN-slug)" },
      { status: 400 },
    );
  }

  // An episode for the community keeps its voices from a visitor (#712).
  if (await episodeHiddenFromRequest(req, episode)) {
    return NextResponse.json({ error: "episode not found" }, { status: 404 });
  }

  const readings = readingVoices(episode);
  const from = await requestExchangeFrom(req, episode);
  const signedIn = from === FROM_THE_START || (await requestIsSignedIn(req));
  const bound = filterByEpisode(manifest.messages, episode).filter(
    (m) => readings.has(m.id) || (isCompanionVoice(m) ? readFrom(from, m.timestamp) : signedIn),
  );
  const voices: unknown[] = [];
  const unplayable: Array<{ messageId: string; reason: string }> = [];
  for (const m of bound) {
    if (!m.audio_file) {
      // Found but not servable — reported with its reason, never silently
      // dropped (spec:315-341). Legal state: non-TTS integration records
      // carry `audio_file: null` by design.
      unplayable.push({
        messageId: m.id,
        reason: "record carries no audio_file — text-only; the spoken text survives in the ledger",
      });
      continue;
    }
    const reading = episodeOf(m);
    voices.push({
      messageId: m.id,
      url: VOICE_ROUTES.audio(m.audio_file),
      contentType: "audio/mpeg",
      persona: m.persona,
      lang: m.lang,
      timestamp: m.timestamp,
      text: m.text,
      listened: m.listened,
      // The record-level binding, mapped onto the resolution vocabulary the
      // MCP surface already speaks (packages/voice-mcp/src/handlers.ts).
      binding: reading.binding === "declared" ? "voice-record-binding" : "cwd",
      // The corpus discriminator: this route answers for the spoken corpus
      // only, so a client merging with folder tracks can tell them apart.
      corpus: "ledger",
    });
  }

  return NextResponse.json({ episode, voices, unplayable });
}
