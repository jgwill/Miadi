/**
 * Readers for records written before the perspective rename (jgwill/Miadi#676).
 *
 * Session index entries and history lines written before 2026-09-22 carry
 * `universeState`, `leadUniverse` and a per-reading `universe` key. Readers
 * accept both spellings; writers emit only the perspective names.
 */

import type {
  ChatMessage,
  PerspectiveReading,
  PerspectiveType,
  SessionMeta,
  ThreePerspectiveState,
} from '../types.js';

export const PERSPECTIVE_TYPES: readonly PerspectiveType[] = ['engineer', 'ceremony', 'story_engine'];

/**
 * Map any stored spelling to the bare value: 'engineer-world', 'ENGINEER',
 * 'story-engine-world' and 'story_engine' all resolve to a PerspectiveType.
 */
export function toPerspectiveType(value: unknown): PerspectiveType | undefined {
  if (typeof value !== 'string') return undefined;
  const bare = value.trim().toLowerCase().replace(/[-_\s]world$/, '').replace(/[-\s]/g, '_');
  return (PERSPECTIVE_TYPES as readonly string[]).includes(bare) ? (bare as PerspectiveType) : undefined;
}

type Legacy<T> = T & Record<string, unknown>;

function normalizeReading(raw: unknown, fallback: PerspectiveType): PerspectiveReading {
  const reading = { ...(raw as Legacy<PerspectiveReading>) };
  reading.perspectiveType =
    toPerspectiveType(reading.perspectiveType) ?? toPerspectiveType(reading.universe) ?? fallback;
  delete reading.universe;
  return reading;
}

/** Accept a state written with either the perspective or the universe keys. */
export function normalizePerspectiveState(raw: unknown): ThreePerspectiveState | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const state = { ...(raw as Legacy<ThreePerspectiveState>) };
  const lead = toPerspectiveType(state.leadPerspective) ?? toPerspectiveType(state.leadUniverse);
  if (lead) state.leadPerspective = lead;
  delete state.leadUniverse;
  if (state.engineer) state.engineer = normalizeReading(state.engineer, 'engineer');
  if (state.ceremony) state.ceremony = normalizeReading(state.ceremony, 'ceremony');
  if (state.storyEngine) state.storyEngine = normalizeReading(state.storyEngine, 'story_engine');
  return state;
}

function withPerspectiveState<T extends { perspectiveState?: ThreePerspectiveState }>(raw: T): T {
  const record = { ...(raw as Legacy<T>) };
  const state = normalizePerspectiveState(record.perspectiveState ?? record.universeState);
  delete record.universeState;
  if (state) record.perspectiveState = state;
  return record;
}

/** A session index entry, whichever key it was written with. */
export function normalizeSessionMeta(raw: SessionMeta): SessionMeta {
  return withPerspectiveState(raw);
}

/** A history line, whichever key it was written with. */
export function normalizeChatMessage(raw: ChatMessage): ChatMessage {
  return withPerspectiveState(raw);
}
