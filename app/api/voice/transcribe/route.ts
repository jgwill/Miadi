import { NextResponse } from "next/server";
import { may, requireIdentity } from "@/lib/identity";
import { audioFrom, transcribe, TranscribeError } from "@/lib/transcribe";
import { liveDisabled } from "@/app/ncp/lib/agent-turn";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The words a person said, as text to read and correct before it goes
 * anywhere: a turn, a question to the circles' memory. The record buttons of
 * components/voice call it. A transcription is paid for, so it is open to a
 * person who may speak in a circle (`create_beats`) or ask the memory
 * (`ask_memory`). The recording is not kept. jgwill/Miadi#884
 *
 *   POST /api/voice/transcribe   multipart: audio=<recording>
 */
export async function POST(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  if (gate.identity.person.id.startsWith("system:")) return NextResponse.json({ error: "Sign in as a person to record" }, { status: 403 });
  const [speaks, asks, replies] = await Promise.all([may(gate.identity, "create_beats"), may(gate.identity, "ask_memory"), may(gate.identity, "reply_shared_memory")]);
  if (!speaks && !asks && !replies) return NextResponse.json({ error: "Recording is for a person who may speak in a circle or ask its memory." }, { status: 403 });
  if (liveDisabled()) return NextResponse.json({ error: "Model calls are turned off here (NCP_AGENT_DISABLED). Type it instead." }, { status: 503 });
  try {
    const result = await transcribe(await audioFrom(request));
    return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    if (err instanceof TranscribeError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[voice transcribe] error:", err);
    return NextResponse.json({ error: "The take could not be transcribed. Type it instead." }, { status: 500 });
  }
}
