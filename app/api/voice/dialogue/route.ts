import { requireApiAccess } from "@/lib/api-access"
// POST /api/voice/dialogue — several personas, one ordered conversation, one track.
// { turns: [{ persona, text, lang? }], lang?, source?, project_path?, episode?,
//   dialogue_id?, gap_ms?, metadata?, origin }
//   → produceDialogue() → 201 { dialogue, turns, joined }.
//
// The same gates as POST /api/voice/publish, in the same order: writer access,
// turns, origin, episode folder, metadata. Every turn then goes through
// produce(), which probes the return address and binds the episode itself
// (jgwill/Miadi#920). The request shape is `VoiceDialogueRequest` in
// @miadi/voice-client, read from source for the reason the publish route gives.
import { NextResponse } from "next/server";
import {
  produceDialogue,
  checkDialogueTurns,
  checkOriginInput,
  ORIGIN_CONTRACT_HELP,
  OriginUnverifiedError,
  DialogueInputError,
  DialoguePartialError,
  MAX_TEXT_LENGTH,
  MAX_FIELD_LENGTH,
  type DialogueTurn,
  type ProduceDialogueOptions,
  type VoiceOriginInput,
} from "@miadi/voice";
import {
  EPISODE_METADATA_KEY,
  EPISODE_FOLDER_PATTERN,
  type VoiceDialogueRequest,
} from "@/packages/voice-client/src/envelope";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Forty turns of Edge-TTS at about the speed of speech, then one ffmpeg join.
export const maxDuration = 900;

export async function POST(req: Request) {
  const denied = await requireApiAccess(req, { write: true });
  if (denied) return denied;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const b = (body ?? {}) as { [K in keyof VoiceDialogueRequest]?: unknown };

  const turnProblems = checkDialogueTurns(b.turns, MAX_TEXT_LENGTH);
  if (turnProblems.length > 0) {
    return NextResponse.json({ error: "dialogue refused", problems: turnProblems }, { status: 400 });
  }
  if (b.source !== undefined && (typeof b.source !== "string" || b.source.length > MAX_FIELD_LENGTH)) {
    return NextResponse.json({ error: "invalid source" }, { status: 400 });
  }
  if (b.dialogue_id !== undefined && (typeof b.dialogue_id !== "string" || b.dialogue_id.length > MAX_FIELD_LENGTH)) {
    return NextResponse.json({ error: "invalid dialogue_id" }, { status: 400 });
  }
  if (b.gap_ms !== undefined && (typeof b.gap_ms !== "number" || !(b.gap_ms >= 0 && b.gap_ms <= 3000))) {
    return NextResponse.json({ error: "gap_ms must be a number from 0 to 3000" }, { status: 400 });
  }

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

  let episode: string | undefined;
  if (b.episode !== undefined) {
    if (typeof b.episode !== "string" || b.episode.length > MAX_FIELD_LENGTH) {
      return NextResponse.json({ error: "invalid episode" }, { status: 400 });
    }
    const trimmed = b.episode.trim().replace(/^chronicle:/, "");
    if (!EPISODE_FOLDER_PATTERN.test(trimmed)) {
      return NextResponse.json(
        { error: "episode must be a chronicle folder name (YYYY-MM-DD-episode-NNN-slug)" },
        { status: 400 },
      );
    }
    episode = trimmed;
  }

  if (b.metadata !== undefined && (typeof b.metadata !== "object" || b.metadata === null || Array.isArray(b.metadata))) {
    return NextResponse.json({ error: "invalid metadata" }, { status: 400 });
  }
  const callerMetadata = (b.metadata ?? undefined) as Record<string, unknown> | undefined;
  const metadata =
    episode || callerMetadata
      ? { ...(callerMetadata ?? {}), ...(episode ? { [EPISODE_METADATA_KEY]: episode } : {}) }
      : undefined;

  const lang = b.lang === "fr" || b.lang === "en" ? b.lang : undefined;

  const options: ProduceDialogueOptions = {
    turns: b.turns as DialogueTurn[],
    origin: b.origin as VoiceOriginInput,
    episode,
    lang,
    metadata,
    source: typeof b.source === "string" ? b.source : "manual",
    projectPath: typeof b.project_path === "string" ? b.project_path : undefined,
    dialogueId: typeof b.dialogue_id === "string" ? b.dialogue_id : undefined,
    gapMs: typeof b.gap_ms === "number" ? b.gap_ms : undefined,
  };

  // Streamed when asked: headers go out at once, a line per turn and a
  // keep-alive every 30 s, the answer on the last line. A dialogue takes longer
  // than the five minutes Node's fetch waits for headers (jgwill/Miadi#920).
  if ((req.headers.get("accept") ?? "").includes("application/x-ndjson")) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let open = true;
        const line = (event: Record<string, unknown>) => {
          if (!open) return;
          try {
            controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
          } catch {
            open = false; // the caller left; the dialogue still finishes and is in the ledger
          }
        };
        const beat = setInterval(() => line({ event: "waiting", at: new Date().toISOString() }), 30_000);
        try {
          const result = await produceDialogue({
            ...options,
            onTurn: (record, turn, of) => line({ event: "turn", turn, of, id: record.id, persona: record.persona }),
          });
          line({ event: "done", status: 201, ...result });
        } catch (e) {
          const { status, body } = failure(e);
          line({ event: "error", status, ...body });
        } finally {
          clearInterval(beat);
          if (open) {
            try { controller.close(); } catch { /* already closed by the caller leaving */ }
          }
        }
      },
    });
    return new Response(stream, {
      status: 200,
      headers: {
        "content-type": "application/x-ndjson; charset=utf-8",
        "cache-control": "no-store, no-transform",
        "x-accel-buffering": "no",
      },
    });
  }

  try {
    const result = await produceDialogue(options);
    return NextResponse.json(result, { status: 201 });
  } catch (e) {
    const { status, body } = failure(e);
    return NextResponse.json(body, { status });
  }
}

/** One mapping from a failure to its status and body, for the JSON and the streamed answer alike. */
function failure(e: unknown): { status: number; body: Record<string, unknown> } {
  if (e instanceof DialogueInputError) {
    return { status: 400, body: { error: "dialogue refused", problems: e.problems } };
  }
  // The first turn carries the origin probe: an address not in the live
  // inventory is the caller's mistake, and nothing was published.
  if (e instanceof OriginUnverifiedError) {
    return {
      status: 400,
      body: {
        error: "the declared return address is not live — nothing was published",
        problems: [e.result.observed ?? e.result.reason ?? "the multiplexer does not know it"],
        probe: e.result.probe,
        help: ORIGIN_CONTRACT_HELP,
      },
    };
  }
  const msg = e instanceof Error ? e.message : "Dialogue failed";
  return {
    status: /timed out/i.test(msg) ? 504 : 500,
    body: { error: msg, ...(e instanceof DialoguePartialError ? { produced: e.produced } : {}) },
  };
}
