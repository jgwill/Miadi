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

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';
import { SessionMeta, ThreeUniverseState } from './types.js';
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

function loadSessionIndex(): SessionMeta[] {
  ensureSessionDir();
  if (!existsSync(SESSION_INDEX_PATH)) {
    return [];
  }
  try {
    return JSON.parse(readFileSync(SESSION_INDEX_PATH, 'utf8'));
  } catch {
    return [];
  }
}

function saveSessionIndex(sessions: SessionMeta[]): void {
  ensureSessionDir();
  writeFileSync(SESSION_INDEX_PATH, JSON.stringify(sessions, null, 2));
}

export function rememberSession(meta: SessionMeta): void {
  const sessions = loadSessionIndex();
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
  
  saveSessionIndex(sessions);
}

export function getSession(sessionId: string): SessionMeta | undefined {
  const sessions = loadSessionIndex();
  return sessions.find(s => s.id === sessionId);
}

export function getLastSessionForProject(projectRoot: string): SessionMeta | undefined {
  const sessions = loadSessionIndex();
  return sessions
    .filter(s => s.projectRoot === projectRoot)
    .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())[0];
}

export function listSessions(): SessionMeta[] {
  return loadSessionIndex();
}

export function clearSessions(): void {
  saveSessionIndex([]);
}

export function updateSessionUniverse(
  sessionId: string, 
  universeState: ThreeUniverseState
): void {
  const sessions = loadSessionIndex();
  const session = sessions.find(s => s.id === sessionId);
  
  if (session) {
    session.universeState = universeState;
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
