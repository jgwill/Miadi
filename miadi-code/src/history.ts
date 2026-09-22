/**
 * Chat History Store for Miadi-Code
 * Append-only JSONL log per session in ~/.config/miadi-code/sessions/<sessionId>/
 */

import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, unlinkSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';
import { ChatMessage } from './types.js';
import { normalizeChatMessage } from './perspectives/compat.js';

const SESSION_DIR = join(homedir(), '.config', 'miadi-code', 'sessions');

// ═══════════════════════════════════════════════════════════════════
// Path Resolution
// ═══════════════════════════════════════════════════════════════════

export function getSessionDir(sessionId: string): string {
  return join(SESSION_DIR, sessionId);
}

export function getHistoryPath(sessionId: string): string {
  return join(getSessionDir(sessionId), 'history.jsonl');
}

function ensureSessionHistoryDir(sessionId: string): void {
  const dir = getSessionDir(sessionId);
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

// ═══════════════════════════════════════════════════════════════════
// Write Operations
// ═══════════════════════════════════════════════════════════════════

export function appendMessage(sessionId: string, message: ChatMessage): void {
  ensureSessionHistoryDir(sessionId);
  const historyPath = getHistoryPath(sessionId);
  const line = JSON.stringify(message) + '\n';
  appendFileSync(historyPath, line, 'utf8');
}

export function saveUserMessage(
  sessionId: string,
  content: string,
): void {
  appendMessage(sessionId, {
    role: 'user',
    content,
    timestamp: new Date().toISOString(),
    sessionId,
  });
}

export function saveAssistantMessage(
  sessionId: string,
  content: string,
  events?: ChatMessage['events'],
  perspectiveState?: ChatMessage['perspectiveState'],
): void {
  appendMessage(sessionId, {
    role: 'assistant',
    content,
    timestamp: new Date().toISOString(),
    sessionId,
    events,
    perspectiveState,
  });
}

// ═══════════════════════════════════════════════════════════════════
// Read Operations
// ═══════════════════════════════════════════════════════════════════

export function loadHistory(sessionId: string): ChatMessage[] {
  const historyPath = getHistoryPath(sessionId);
  if (!existsSync(historyPath)) {
    return [];
  }

  try {
    const content = readFileSync(historyPath, 'utf8');
    const lines = content.split('\n').filter(line => line.trim());
    const messages: ChatMessage[] = [];

    for (const line of lines) {
      try {
        // Lines written before jgwill/Miadi#676 carry universeState; read both.
        messages.push(normalizeChatMessage(JSON.parse(line)));
      } catch {
        // Skip malformed lines
      }
    }

    return messages;
  } catch {
    return [];
  }
}

export function getHistoryMessageCount(sessionId: string): number {
  return loadHistory(sessionId).length;
}

// ═══════════════════════════════════════════════════════════════════
// Cleanup
// ═══════════════════════════════════════════════════════════════════

export function clearHistory(sessionId: string): void {
  const historyPath = getHistoryPath(sessionId);
  if (existsSync(historyPath)) {
    unlinkSync(historyPath);
  }
}
