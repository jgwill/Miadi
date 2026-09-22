/**
 * Canonical Hook Emission
 *
 * miadi-code kept its sessions in ~/.config/miadi-code/sessions/index.json — a
 * private drawer no other agent on the box could see. Every other Miadi agent
 * writes canonical hook events into a sessiondata root, and hooks-core's
 * sessionIndexSink exists so "other agents can browse a sessiondata root
 * without opening every per-session ledger".
 *
 * This makes miadi-code one of those agents. The local index stays — it is
 * still the durable record the CLI reads back — and the sessiondata root gains
 * the events, so the herd can see a terminal session start and end.
 *
 * Emission never throws and never blocks: a session must open even when the
 * sessiondata root is absent, read-only, or on a host that has none.
 */

import {
  buildAgentEnvelope,
  ensureSessionDirs,
  recordEvent,
  sessionIndexSink,
  stampPayload,
  type AgentKind,
  type CanonicalEvent,
  type RoutingInfo,
} from '@miadi/hooks-core';
import type { EpisodeMetadata, SessionCharter } from '@miadi/episodic-memory-schema';
import { resolveSetting } from './platform.js';
import type { Engine, SessionMeta } from './types.js';

/** Env vars naming the sessiondata root, matching the platform's own order. */
export const SESSION_ROOT_ENV = ['MIADI_SESSION_DIR', 'CONDUCTOR_SESSION_ROOT'];

/** The identity miadi-code reports itself as in a hook envelope. */
export const CAPTURED_BY = 'miadi-code';

/**
 * hooks-core's AgentKind is the set of provider hook suites: claude, codex,
 * gemini, hermes, copilot. miadi-code's engine list is not identical — `ollama`
 * has no hook suite — so the mapping is explicit rather than a cast, and an
 * unmapped engine reports as the engine actually driving the session.
 */
const ENGINE_TO_AGENT: Record<Engine, AgentKind> = {
  claude: 'claude',
  gemini: 'gemini',
  copilot: 'copilot',
  // Ollama runs locally with no provider hook suite; its events are still worth
  // recording, and 'hermes' is the runtime identity closest to a local engine.
  ollama: 'hermes',
};

export function agentKindForEngine(engine: Engine): AgentKind {
  return ENGINE_TO_AGENT[engine] ?? 'claude';
}

/** The sessiondata root, or undefined when this host has none configured. */
export function getSessionRoot(): string | undefined {
  return resolveSetting(SESSION_ROOT_ENV, '') || undefined;
}

export interface SessionEventInput {
  canonicalEvent: Extract<CanonicalEvent, 'session.start' | 'session.end'>;
  sessionId: string;
  engine: Engine;
  model: string;
  projectRoot: string;
  /** Extra fields folded into the payload; nothing secret belongs here. */
  extra?: Record<string, unknown>;
}

export interface SessionEventResult {
  emitted: boolean;
  /** Why nothing was written, when emitted is false. */
  reason?: 'no-session-root' | 'write-failed';
  eventFile?: string;
  sessionDir?: string;
}

/**
 * Record one lifecycle event into the sessiondata root and the shared session
 * index. Returns a result rather than throwing — the caller is opening a chat
 * session, and a missing sessiondata root is not a reason to refuse.
 */
export function emitSessionEvent(input: SessionEventInput): SessionEventResult {
  const sessionRoot = getSessionRoot();
  if (!sessionRoot) return { emitted: false, reason: 'no-session-root' };

  const agent = agentKindForEngine(input.engine);
  const nativeEvent = input.canonicalEvent === 'session.start' ? 'SessionStart' : 'SessionEnd';
  const routing: RoutingInfo = {
    platform: CAPTURED_BY,
    source: input.engine,
    model: input.model,
  };

  try {
    const sessionDir = ensureSessionDirs(sessionRoot, input.sessionId);
    const stamped = stampPayload(
      {
        session_id: input.sessionId,
        engine: input.engine,
        model: input.model,
        project_root: input.projectRoot,
        ...input.extra,
      },
      CAPTURED_BY,
    );

    const envelope = buildAgentEnvelope({
      agent,
      nativeEvent,
      canonicalEvent: input.canonicalEvent,
      sessionId: input.sessionId,
      capturedBy: CAPTURED_BY,
      capturedAt: stamped.captured_at,
      payload: stamped,
      routing,
    });

    const recorded = recordEvent({
      sessionDir,
      sessionRoot,
      agent,
      nativeEvent,
      stamped,
      writesAllLedger: true,
    });

    // The whole point of adopting hooks-core: one browsable line per session in
    // the shared index, so a terminal session is discoverable without opening
    // this agent's private files.
    sessionIndexSink.emit({
      agent,
      nativeEvent,
      canonicalEvent: input.canonicalEvent,
      sessionId: input.sessionId,
      sessionRoot,
      sessionDir,
      stamped,
      envelope,
      writesAllLedger: true,
      routing,
      writesSessionIndex: true,
      sessionIndexPath: 'data/session_index.jsonl',
    });

    return { emitted: true, eventFile: recorded.eventFile, sessionDir };
  } catch {
    return { emitted: false, reason: 'write-failed' };
  }
}

/**
 * Describe a miadi-code session in the platform's episodic-memory vocabulary.
 *
 * SessionMeta is this package's own ad-hoc shape. EpisodeMetadata is the shape
 * every other Miadi surface already reads, so a session can travel instead of
 * needing a translator wherever it lands.
 */
export function toEpisodeMetadata(
  meta: SessionMeta,
  charter: Partial<SessionCharter> = {},
): EpisodeMetadata {
  return {
    sessionId: meta.id,
    openedAt: meta.startedAt,
    ...(meta.lastMessageAt ? { closedAt: meta.lastMessageAt } : {}),
    charter: {
      purpose: charter.purpose ?? `miadi-code terminal session in ${meta.projectRoot ?? 'unknown project'}`,
      protocols: charter.protocols ?? ['three-perspective', `engine:${meta.engine}`],
      audience: charter.audience ?? 'miadi-agents',
      // A live terminal session is never final; it is being written.
      authority: charter.authority ?? 'draft',
    },
  };
}
