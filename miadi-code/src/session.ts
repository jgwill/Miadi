/**
 * Session Management for Miadi-Code
 * Redis-backed persistence compatible with Miadi-18/app
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';
import { SessionMeta, ThreeUniverseState } from './types.js';

const SESSION_DIR = join(homedir(), '.config', 'miadi-code', 'sessions');
const SESSION_INDEX_PATH = join(SESSION_DIR, 'index.json');

// ═══════════════════════════════════════════════════════════════════
// Session Store (File-based fallback, Redis integration ready)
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
// Session ID Generation
// ═══════════════════════════════════════════════════════════════════

export function generateSessionId(): string {
  // Use crypto if available, fallback to uuid pattern
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  return `miadi-${timestamp}-${random}`;
}
