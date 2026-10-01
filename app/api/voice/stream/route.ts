// GET /api/voice/stream — Server-Sent Events, the serverless-friendly
// replacement for the source Socket.io broadcaster.
//   - on connect: `hello { agents, server_time }`
//   - on ledger change: `new_message` exactly once per message id
// A per-connection seen-set (seeded from the current ledger) + lastBroadcastId
// dedupe guarantees one emit per id even if the poll sees the same append twice.
import { getLedger, PERSONA_IDS, posNum } from "@miadi/voice";
import { requireApiAccess } from "@/lib/api-access";
import type { VoiceMessage } from "@miadi/voice";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// posNum-guarded: a non-numeric env would make Number(...) NaN → setInterval
// coerces NaN to 0 → a tight poll loop hammering the ledger every tick.
const POLL_MS = posNum(process.env.ASSEMBLY_VOICE_SSE_POLL_MS, 2000);
const HEARTBEAT_MS = 25000;

function sse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function GET(req: Request) {
  const denied = await requireApiAccess(req); // the live ledger feed (jgwill/Miadi#712)
  if (denied) return denied;
  const ledger = getLedger();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const seen = new Set<string>();
      let lastBroadcastId: string | null = null;

      const send = (chunk: string) => {
        if (!closed) controller.enqueue(encoder.encode(chunk));
      };

      // hello — agents + server time
      send(
        sse("hello", {
          agents: PERSONA_IDS,
          server_time: new Date().toISOString(),
        }),
      );

      // Seed seen-set with existing ids so only messages appended AFTER connect
      // are broadcast (mirrors "emit the latest unseen message").
      try {
        const { messages } = await ledger.read();
        for (const m of messages) seen.add(m.id);
        if (messages.length) lastBroadcastId = messages[messages.length - 1].id;
      } catch {
        /* invalid→empty: start from nothing */
      }

      const poll = async () => {
        if (closed) return;
        try {
          const { messages } = await ledger.read();
          for (const m of messages as VoiceMessage[]) {
            if (!seen.has(m.id) && m.id !== lastBroadcastId) {
              seen.add(m.id);
              lastBroadcastId = m.id;
              send(sse("new_message", m));
            } else {
              seen.add(m.id);
            }
          }
        } catch {
          /* transient read error — keep the stream open, retry next tick */
        }
      };

      const pollTimer = setInterval(poll, POLL_MS);
      const beatTimer = setInterval(() => send(`: ping\n\n`), HEARTBEAT_MS);

      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(pollTimer);
        clearInterval(beatTimer);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      req.signal.addEventListener("abort", close);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
