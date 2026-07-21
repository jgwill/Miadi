// Session index sink — appends one compact line per session to
// <root>/<sessionIndexPath> (default data/session_index.jsonl) on session.start,
// so other agents can browse a sessiondata root without opening every
// per-session ledger. Mirrors the hermes_write_session_index helper added to
// the upgraded lib.sh. No-op unless the adapter opts in via writesSessionIndex,
// keeping per-agent JSONL parity untouched for adapters that don't.

import { join } from "node:path";

import { appendJsonl } from "../sessiondata";
import type { HookSink, SinkContext } from "./types";

export const sessionIndexSink: HookSink = {
  name: "session-index",
  emit(context: SinkContext): void {
    if (!context.writesSessionIndex) {
      return;
    }
    if (context.canonicalEvent !== "session.start") {
      return;
    }
    const indexFile = join(context.sessionRoot, context.sessionIndexPath);
    appendJsonl(indexFile, {
      session_id: context.sessionId,
      agent: context.agent,
      platform: context.routing.platform ?? null,
      source: context.routing.source ?? null,
      model: context.routing.model ?? null,
      captured_at: context.envelope.captured_at
    });
  }
};
