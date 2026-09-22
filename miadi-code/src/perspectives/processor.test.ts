/**
 * Three-Perspective Classifier Tests
 *
 * story_engine carried a hardcoded 0.75 — the only perspective with no detection
 * logic, and a constant above both other baselines (engineer 0.7, ceremony
 * 0.6). It therefore won every prompt that tripped no keyword, so the lead
 * perspective was effectively always Miette and every answer tilted narrative.
 * Once the lead was wired into the system prompt, that tilt reached the model.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert';
import { processThreePerspectives, createUserPromptEvent } from './processor.js';

const leadFor = (prompt: string) => processThreePerspectives(createUserPromptEvent(prompt)).leadPerspective;

describe('lead perspective selection', () => {
  // The regression: an unmarked prompt in a terminal coding agent is build
  // work, not story work.
  test('an unmarked prompt leads with the builder, not the weaver', () => {
    for (const prompt of ['hey', 'good what is new ??', 'write the spec', 'refactor the runner']) {
      assert.strictEqual(leadFor(prompt), 'engineer', `"${prompt}" must not default to story_engine`);
    }
  });

  test('technical indicators keep the builder leading', () => {
    assert.strictEqual(leadFor('fix the API error in this function'), 'engineer');
  });

  test('relational indicators hand the lead to ceremony', () => {
    assert.strictEqual(leadFor('thank you, please help'), 'ceremony');
    assert.strictEqual(leadFor('can we do this together'), 'ceremony');
  });

  // The weaver must still be able to win — the fix is that she has to be asked.
  test('narrative indicators hand the lead to the weaver', () => {
    for (const prompt of [
      'why does this episode matter?',
      'tell me the story arc of this branch',
      'what does this chapter mean',
      'how should this feel to read',
    ]) {
      assert.strictEqual(leadFor(prompt), 'story_engine', `"${prompt}" should lead narrative`);
    }
  });

  test('the story baseline sits below the engineer baseline', () => {
    const state = processThreePerspectives(createUserPromptEvent('hey'));
    assert.ok(
      state.storyEngine.confidence < state.engineer.confidence,
      'an unmarked prompt must not let story outrank engineer',
    );
  });

  test('story confidence actually varies instead of being a constant', () => {
    const bare = processThreePerspectives(createUserPromptEvent('hey')).storyEngine.confidence;
    const narrative = processThreePerspectives(createUserPromptEvent('what is the story here')).storyEngine.confidence;
    assert.notStrictEqual(bare, narrative, 'story confidence was a hardcoded constant');
    assert.ok(narrative > bare);
  });

  test('all three perspectives are always present whoever leads', () => {
    const state = processThreePerspectives(createUserPromptEvent('hey'));
    assert.ok(state.engineer && state.ceremony && state.storyEngine);
    assert.ok(state.coherenceScore > 0);
  });
});
