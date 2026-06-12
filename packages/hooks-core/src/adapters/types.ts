// AgentAdapter: declarative description of one provider hook suite's behavior,
// distilled from the lib.sh diff table in docs/event-taxonomy.md. Adapters carry
// data, not logic — session-id resolution and canonical mapping are derived from
// these fields by defineAdapter.

import { toCanonicalEvent, type AgentKind, type CanonicalEvent, type RoutingInfo } from "../events";

export type SessionIdSource =
  | { kind: "env"; name: string }
  | { kind: "json"; path: string };

// A routing field is resolved from the same kind of ordered sources as the
// session id: first usable env var or JSON path wins.
export type RoutingSources = {
  platform?: SessionIdSource[];
  source?: SessionIdSource[];
  model?: SessionIdSource[];
};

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
  // Ordered sources for routing metadata (platform/source/model). Absent fields
  // resolve to undefined; the whole block is optional.
  routing?: RoutingSources;
  // When true, session.start appends a line to the session index ledger.
  writesSessionIndex?: boolean;
  // Path relative to sessionRoot for the session index (default below).
  sessionIndexPath?: string;
};

export const DEFAULT_SESSION_INDEX_PATH = "data/session_index.jsonl";

export type EnvLike = Record<string, string | undefined>;

export type AgentAdapter = AgentAdapterConfig & {
  resolveSessionRoot(env: EnvLike): string;
  resolveSessionId(parsed: Record<string, unknown>, env: EnvLike): string;
  resolveRouting(parsed: Record<string, unknown>, env: EnvLike): RoutingInfo;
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

// First usable env var or JSON path wins; undefined when none resolve. Shared
// by session-id and routing resolution so both treat empty/"null" identically.
function resolveFromSources(
  sources: SessionIdSource[] | undefined,
  parsed: Record<string, unknown>,
  env: EnvLike
): string | undefined {
  if (!sources) {
    return undefined;
  }
  for (const source of sources) {
    const value =
      source.kind === "env" ? env[source.name] : readJsonPath(parsed, source.path);
    if (isUsable(value)) {
      return value;
    }
  }
  return undefined;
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
      return (
        resolveFromSources(config.sessionIdSources, parsed, env) ??
        config.sessionIdFallback
      );
    },
    resolveRouting(parsed: Record<string, unknown>, env: EnvLike): RoutingInfo {
      const routing: RoutingInfo = {};
      const platform = resolveFromSources(config.routing?.platform, parsed, env);
      const source = resolveFromSources(config.routing?.source, parsed, env);
      const model = resolveFromSources(config.routing?.model, parsed, env);
      if (platform !== undefined) routing.platform = platform;
      if (source !== undefined) routing.source = source;
      if (model !== undefined) routing.model = model;
      return routing;
    },
    toCanonical(nativeEvent: string): CanonicalEvent | undefined {
      return toCanonicalEvent(config.agent, nativeEvent);
    }
  };
}
