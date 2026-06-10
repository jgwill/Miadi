// Sink abstraction: every delivery target (file, HTTP, queue) is an adapter
// behind this boundary. The file sink preserves legacy JSONL parity; future
// sinks consume the same context without changing local file behavior.

import type { HookEventEnvelope } from "../envelope";

export type SinkContext = {
  agent: string;
  nativeEvent: string;
  canonicalEvent: string;
  sessionId: string;
  sessionRoot: string;
  sessionDir: string;
  stamped: Record<string, unknown>;
  envelope: HookEventEnvelope;
  writesAllLedger: boolean;
  globalLedgerPath?: string;
};

export interface HookSink {
  readonly name: string;
  emit(context: SinkContext): void | Promise<void>;
}
