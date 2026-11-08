/**
 * Records written before jgwill/Miadi#676 carry the universe keys. Readers
 * must accept them and hand back the perspective names only.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert';
import {
  normalizeChatMessage,
  normalizePerspectiveState,
  normalizeSessionMeta,
  toPerspectiveType,
} from './compat.js';
import type { ChatMessage, SessionMeta } from '../types.js';

const legacyState = {
  engineer: { universe: 'engineer', intent: 'code_request', confidence: 0.9 },
  ceremony: { universe: 'ceremony', intent: 'co_creation', confidence: 0.6 },
  storyEngine: { universe: 'story_engine', intent: 'beat', confidence: 0.65 },
  leadUniverse: 'engineer',
  coherenceScore: 0.8,
  timestamp: '2026-09-01T00:00:00.000Z',
};

describe('perspective readers accept the universe keys', () => {
  test('stored spellings map to the bare values', () => {
    assert.strictEqual(toPerspectiveType('engineer-world'), 'engineer');
    assert.strictEqual(toPerspectiveType('ceremony-world'), 'ceremony');
    assert.strictEqual(toPerspectiveType('story-engine-world'), 'story_engine');
    assert.strictEqual(toPerspectiveType('STORY_ENGINE'), 'story_engine');
    assert.strictEqual(toPerspectiveType('story_engine'), 'story_engine');
    assert.strictEqual(toPerspectiveType('nonsense'), undefined);
  });

  test('a legacy state reads as a perspective state', () => {
    const state = normalizePerspectiveState(legacyState)!;
    assert.strictEqual(state.leadPerspective, 'engineer');
    assert.strictEqual(state.storyEngine.perspectiveType, 'story_engine');
    assert.ok(!('leadUniverse' in state));
    assert.ok(!('universe' in state.engineer));
  });

  test('a legacy session index entry reads with perspectiveState', () => {
    const meta = normalizeSessionMeta({
      id: 's1', startedAt: '', model: 'm', engine: 'claude', projectRoot: '/p',
      universeState: legacyState,
    } as unknown as SessionMeta);
    assert.strictEqual(meta.perspectiveState?.leadPerspective, 'engineer');
    assert.ok(!('universeState' in meta));
  });

  test('a legacy history line reads with perspectiveState', () => {
    const message = normalizeChatMessage({
      role: 'assistant', content: 'x', timestamp: '', sessionId: 's1',
      universeState: { ...legacyState, leadUniverse: 'ceremony' },
    } as unknown as ChatMessage);
    assert.strictEqual(message.perspectiveState?.leadPerspective, 'ceremony');
  });

  test('a record already written with the new keys passes through', () => {
    const state = normalizePerspectiveState({ ...legacyState, leadUniverse: undefined, leadPerspective: 'story_engine' })!;
    assert.strictEqual(state.leadPerspective, 'story_engine');
  });
});
