// AgentAdapter: declarative description of one provider hook suite's behavior,
// distilled from the lib.sh diff table in docs/event-taxonomy.md. Adapters carry
// data, not logic — session-id resolution and canonical mapping are derived from
// these fields by defineAdapter.

import { toCanonicalEvent, type AgentKind, type CanonicalEvent } from "../events";

export type SessionIdSource =
  | { kind: "env"; name: string }
  | { kind: "json"; path: string };

export type AgentAdapterConfig = {
  agent: AgentKind;
  capturedBy: string;
  sessionRoot: string;
  // Env var that overrides sessionRoot at runtime (e.g. CODEX_SESSIONDATA_ROOT).
  sessionRootEnv?: string;
  sessionIdSources: SessionIdSource[];
  sessionIdFallback: string;
  writesAllLedger: boolean;
  hasAliasWrite: boolean;
  rawWrapInvalidJson: boolean;
  exitOnEmptyStdin: boolean;
  // Path relative to sessionRoot for an extra global ledger (Hermes-only).
  globalLedgerPath?: string;
};

export type EnvLike = Record<string, string | undefined>;

export type AgentAdapter = AgentAdapterConfig & {
  resolveSessionRoot(env: EnvLike): string;
  resolveSessionId(parsed: Record<string, unknown>, env: EnvLike): string;
  toCanonical(nativeEvent: string): CanonicalEvent | undefined;
};

function readJsonPath(
  parsed: Record<string, unknown>,
  path: string
): unknown {
  const segments = path.replace(/^\./, "").split(".");
  let current: unknown = parsed;
  for (const segment of segments) {
    if (typeof current !== "object" || current === null) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
}

function isUsable(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value !== "null";
}

export function defineAdapter(config: AgentAdapterConfig): AgentAdapter {
  return {
    ...config,
    resolveSessionRoot(env: EnvLike): string {
      if (config.sessionRootEnv) {
        const override = env[config.sessionRootEnv];
        if (isUsable(override)) {
          return override;
        }
      }
      return config.sessionRoot;
    },
    resolveSessionId(parsed: Record<string, unknown>, env: EnvLike): string {
      for (const source of config.sessionIdSources) {
        if (source.kind === "env") {
          const value = env[source.name];
          if (isUsable(value)) {
            return value;
          }
        } else {
          const value = readJsonPath(parsed, source.path);
          if (isUsable(value)) {
            return value;
          }
        }
      }
      return config.sessionIdFallback;
    },
    toCanonical(nativeEvent: string): CanonicalEvent | undefined {
      return toCanonicalEvent(config.agent, nativeEvent);
    }
  };
}
