/**
 * Session Management for Miadi-Code
 *
 * The file on disk is the source of truth: it is synchronous, survives a
 * network outage, and a terminal agent that loses its session history to a
 * failed HTTP call has lost the thing it exists to keep.
 *
 * Redis is a mirror into the SAME Upstash instance the Miadi platform writes
 * to, so terminal sessions are visible beside the platform's own state. This
 * header claimed "Redis-backed persistence compatible with Miadi-18/app" for
 * months while no Redis client was imported anywhere in the package.
 */

import { existsSync, mkdirSync } from 'fs';
import { writeJsonAtomic, readJsonSafe, preserveCorruptFile } from '@miadi/node-service-kit/json';
import { homedir } from 'os';
import { join } from 'path';
import { SessionMeta, ThreePerspectiveState } from './types.js';
import { normalizeSessionMeta } from './perspectives/compat.js';
import { MiadiRedis, resolveRedisRest, SESSION_INDEX_KEY, sessionKey } from './redis.js';

const SESSION_DIR = join(homedir(), '.config', 'miadi-code', 'sessions');
const SESSION_INDEX_PATH = join(SESSION_DIR, 'index.json');

/** 30 days, matching the platform's own EH_PDE_TTL default. */
const SESSION_TTL_SECONDS = 2592000;

// ═══════════════════════════════════════════════════════════════════
// Session Store (file is authoritative; Redis mirrors to the platform)
// ═══════════════════════════════════════════════════════════════════

function ensureSessionDir(): void {
  if (!existsSync(SESSION_DIR)) {
    mkdirSync(SESSION_DIR, { recursive: true });
  }
}

/**
 * Read the index, distinguishing "absent" from "could not be read".
 *
 * The old body caught every failure and returned `[]`. A torn index therefore
 * reported "no saved sessions", and the next `rememberSession` wrote a
 * one-element array over it — every prior session destroyed, silently. An
 * unreadable file (EACCES, EISDIR) took the same path, so a permissions
 * problem also ended in an empty document written over intact data.
 *
 * `writable` is false exactly when the existing bytes are still there and
 * unread; nothing may overwrite the file in that state.
 */
function readSessionIndex(): { sessions: SessionMeta[]; writable: boolean } {
  ensureSessionDir();
  const result = readJsonSafe<SessionMeta[]>(SESSION_INDEX_PATH);

  if (result.ok) {
    // Entries written before jgwill/Miadi#676 carry universeState; read both.
    return { sessions: Array.isArray(result.data) ? result.data.map(normalizeSessionMeta) : [], writable: true };
  }
  if (result.missing) {
    return { sessions: [], writable: true };
  }
  if (result.corrupt) {
    const backup = preserveCorruptFile(SESSION_INDEX_PATH, result.raw);
    console.warn(
      `⚠️  session index at ${SESSION_INDEX_PATH} is unparseable` +
      (backup ? ` — original preserved at ${backup}` : ' — and the backup could not be written'),
    );
    // Safe to rewrite: the bytes survive in the backup.
    return { sessions: [], writable: Boolean(backup) };
  }
  console.warn(`⚠️  session index unreadable (${result.code}) — leaving ${SESSION_INDEX_PATH} untouched`);
  return { sessions: [], writable: false };
}

function loadSessionIndex(): SessionMeta[] {
  return readSessionIndex().sessions;
}

function saveSessionIndex(sessions: SessionMeta[]): void {
  ensureSessionDir();
  // Atomic: a crash mid-write is what produced the torn index in the first place.
  writeJsonAtomic(SESSION_INDEX_PATH, sessions);
}

/** Write only when the current file has been accounted for. */
function saveSessionIndexIfSafe(sessions: SessionMeta[], writable: boolean): void {
  if (!writable) return;
  saveSessionIndex(sessions);
}

export function rememberSession(meta: SessionMeta): void {
  const { sessions, writable } = readSessionIndex();
  const existing = sessions.findIndex(s => s.id === meta.id);
  
  if (existing >= 0) {
    sessions[existing] = meta;
  } else {
    sessions.push(meta);
  }
  
  // Keep only last 100 sessions
  if (sessions.length > 100) {
    sessions.splice(0, sessions.length - 100);
  }

  saveSessionIndexIfSafe(sessions, writable);
}

export function getSession(sessionId: string): SessionMeta | undefined {
  const sessions = loadSessionIndex();
  return sessions.find(s => s.id === sessionId);
}

/**
 * The most recent session for a project, optionally narrowed to one engine.
 *
 * The engine filter is not cosmetic. Session ids belong to the engine that
 * issued them: a Claude session id is a UUID, a Gemini or Copilot one is not.
 * Without the filter, running `--gemini` and then `--claude` in the same
 * project handed Gemini's id to `claude --resume`, and Claude Code exits 1 with
 * "not a UUID and does not match any session title" — the whole prompt lost.
 */
export function getLastSessionForProject(
  projectRoot: string,
  engine?: SessionMeta['engine'],
): SessionMeta | undefined {
  return loadSessionIndex()
    .filter(s => s.projectRoot === projectRoot)
    .filter(s => (engine ? s.engine === engine : true))
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())[0];
}

export function listSessions(): SessionMeta[] {
  return loadSessionIndex();
}

export function clearSessions(): void {
  saveSessionIndex([]);
}

export function updateSessionPerspective(
  sessionId: string, 
  perspectiveState: ThreePerspectiveState
): void {
  const sessions = loadSessionIndex();
  const session = sessions.find(s => s.id === sessionId);
  
  if (session) {
    session.perspectiveState = perspectiveState;
    saveSessionIndex(sessions);
  }
}

export function updateSessionMessageCount(sessionId: string): void {
  const sessions = loadSessionIndex();
  const session = sessions.find(s => s.id === sessionId);
  
  if (session) {
    session.messageCount = (session.messageCount || 0) + 1;
    session.lastMessageAt = new Date().toISOString();
    saveSessionIndex(sessions);
  }
}

// ═══════════════════════════════════════════════════════════════════
// Platform Redis Mirror
// ═══════════════════════════════════════════════════════════════════

export interface SyncResult {
  /** False when no REST credentials resolved — not an error, just not wired. */
  configured: boolean;
  ok: boolean;
  count: number;
  error?: string;
}

/**
 * Push the local index into the shared platform instance.
 * Writes the index under one key and each session under its own, so the
 * platform can read a single session without pulling the whole list.
 */
export async function pushSessionsToRedis(client?: MiadiRedis): Promise<SyncResult> {
  const redis = client ?? new MiadiRedis(resolveRedisRest());
  if (!redis.configured) return { configured: false, ok: false, count: 0 };

  const sessions = loadSessionIndex();
  try {
    await redis.set(SESSION_INDEX_KEY, JSON.stringify(sessions), SESSION_TTL_SECONDS);
    for (const s of sessions) {
      await redis.set(sessionKey(s.id), JSON.stringify(s), SESSION_TTL_SECONDS);
    }
    return { configured: true, ok: true, count: sessions.length };
  } catch (err) {
    return {
      configured: true,
      ok: false,
      count: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Read the index back out of the shared instance without touching local state.
 * Returns null when Redis is unconfigured or unreachable — the caller keeps
 * whatever the file already told it.
 */
export async function fetchSessionsFromRedis(client?: MiadiRedis): Promise<SessionMeta[] | null> {
  const redis = client ?? new MiadiRedis(resolveRedisRest());
  if (!redis.configured) return null;
  try {
    const raw = await redis.get(SESSION_INDEX_KEY);
    if (!raw) return [];
    // Upstash returns already-decoded JSON for some clients; accept both shapes.
    return typeof raw === 'string' ? JSON.parse(raw) as SessionMeta[] : raw as SessionMeta[];
  } catch {
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════════
// Session ID Generation
// ═══════════════════════════════════════════════════════════════════

export function generateSessionId(): string {
  // Use crypto if available, fallback to uuid pattern
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  return `miadi-${timestamp}-${random}`;
}
