// File sink — writes the legacy stamped payload to sessiondata JSONL files so
// dual-run output diffs byte-for-byte against the legacy bash hooks (modulo the
// captured_at timestamp value). It writes the stamped payload, NOT the
// envelope, on purpose: the envelope is for non-file sinks.

import { recordEvent } from "../sessiondata";
import type { HookSink, SinkContext } from "./types";

export const fileSink: HookSink = {
  name: "file",
  emit(context: SinkContext): void {
    recordEvent({
      sessionDir: context.sessionDir,
      sessionRoot: context.sessionRoot,
      agent: context.agent,
      nativeEvent: context.nativeEvent,
      stamped: context.stamped,
      writesAllLedger: context.writesAllLedger,
      globalLedgerPath: context.globalLedgerPath
    });
  }
};
