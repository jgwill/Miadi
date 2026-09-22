/**
 * Agent Identity Tests
 *
 * miadi-code sent the raw user prompt to the engine and nothing else — no
 * system prompt at any call site. The three-perspective classification was
 * computed one statement before the engine call and never shown to the model,
 * so the agent answered as whatever the underlying tool is by default.
 */

import { test, describe } from 'node:test';
import assert from 'node:assert';
import {
  baseIdentity,
  buildSystemPrompt,
  leadPerspectiveNote,
  engineAcceptsSystemPrompt,
  foldIdentityIntoPrompt,
  IDENTITY_HEADER,
  reachabilityBlock,
} from './identity.js';
import type { ThreePerspectiveState, PerspectiveType } from './types.js';

function stateWithLead(lead: PerspectiveType): ThreePerspectiveState {
  const perspective = { perspectiveType: lead, intent: 'x', confidence: 1, context: {}, glyph: '' };
  return {
    engineer: { ...perspective, perspectiveType: 'engineer' },
    ceremony: { ...perspective, perspectiveType: 'ceremony' },
    storyEngine: { ...perspective, perspectiveType: 'story_engine' },
    leadPerspective: lead,
  } as unknown as ThreePerspectiveState;
}

describe('baseIdentity', () => {
  test('names miadi-code, not the underlying tool', () => {
    const text = baseIdentity();
    assert.ok(text.startsWith(IDENTITY_HEADER));
    assert.match(text, /miadi-code/);
  });

  // The complaint that produced this module: the agent introduced itself as the
  // host tool because nothing ever told it not to.
  test('forbids introducing itself as the underlying tool', () => {
    assert.match(baseIdentity(), /do not introduce yourself as the underlying tool/i);
  });

  test('carries all three voices, not just the lead', () => {
    const text = baseIdentity();
    for (const name of ['Mia', 'Ava', 'Miette']) {
      assert.match(text, new RegExp(name), `${name} must be present`);
    }
  });

  test('states the creative orientation and bans the forbidden phrasing', () => {
    const text = baseIdentity();
    assert.match(text, /creative orientation/i);
    assert.match(text, /bridge the gap/i, 'the ban itself must be stated');
    assert.match(text, /Never write "bridge the gap"/);
  });

  // Appended to the host's own prompt, so it must stay an identity rather than
  // a second, competing set of coding instructions.
  test('is short enough to append without drowning the host prompt', () => {
    assert.ok(baseIdentity().length < 2000, 'identity must stay compact');
  });
});

describe('leadPerspectiveNote', () => {
  test('names the leading voice', () => {
    assert.match(leadPerspectiveNote(stateWithLead('engineer')), /Mia/);
    assert.match(leadPerspectiveNote(stateWithLead('ceremony')), /Ava/);
    assert.match(leadPerspectiveNote(stateWithLead('story_engine')), /Miette/);
  });

  test('keeps the other two in play rather than switching persona', () => {
    assert.match(leadPerspectiveNote(stateWithLead('engineer')), /without dropping the other two/);
  });

  test('returns empty for an unrecognised lead instead of emitting undefined', () => {
    const broken = { leadPerspective: 'nonsense' } as unknown as ThreePerspectiveState;
    assert.strictEqual(leadPerspectiveNote(broken), '');
  });
});

describe('buildSystemPrompt', () => {
  test('works with no classification at all', () => {
    const text = buildSystemPrompt();
    assert.ok(text.startsWith(IDENTITY_HEADER));
    assert.ok(!text.includes('undefined'));
  });

  test('appends the lead note when a classification is present', () => {
    const withLead = buildSystemPrompt(stateWithLead('story_engine'));
    assert.ok(withLead.length > baseIdentity().length);
    assert.match(withLead, /This prompt leads with/);
  });
});

describe('engineAcceptsSystemPrompt', () => {
  // Only Claude Code has --append-system-prompt; the others need folding.
  test('claude alone takes a real system prompt', () => {
    assert.strictEqual(engineAcceptsSystemPrompt('claude'), true);
    assert.strictEqual(engineAcceptsSystemPrompt('gemini'), false);
    assert.strictEqual(engineAcceptsSystemPrompt('copilot'), false);
    assert.strictEqual(engineAcceptsSystemPrompt('ollama'), false);
  });
});

describe('foldIdentityIntoPrompt', () => {
  test('delimits framing from the human words', () => {
    const folded = foldIdentityIntoPrompt('IDENTITY', 'do the thing');
    assert.match(folded, /<miadi-code-identity>\nIDENTITY\n<\/miadi-code-identity>/);
    assert.ok(folded.endsWith('do the thing'));
  });

  test('preserves the user prompt exactly', () => {
    const prompt = 'refactor @src/foo.ts\n\nkeep the tests green';
    assert.ok(foldIdentityIntoPrompt('X', prompt).includes(prompt));
  });
});

describe('reachabilityBlock', () => {
  const report = {
    surfaces: [
      { id: 'miadi-backend', label: 'Miadi backend', kind: 'http', envKeys: ['X'], optional: false, status: 'ok', value: 'http://localhost:3335' },
      { id: 'ollama', label: 'Ollama', kind: 'http', envKeys: ['Y'], optional: true, status: 'unreachable', value: 'http://localhost:11434' },
    ],
    engines: [],
    companions: [
      { id: 'miaco', label: 'miaco', path: '/bin/miaco', resolved: true, envKey: 'E', note: 'n' },
      { id: 'gone', label: 'gone', path: 'gone', resolved: false, envKey: 'E', note: 'n' },
    ],
  } as never;

  test('states reachable and down distinctly', () => {
    const block = reachabilityBlock(report);
    assert.match(block, /Miadi backend: reachable/);
    assert.match(block, /Ollama: DOWN/);
  });

  test('lists only companions that actually resolved', () => {
    const block = reachabilityBlock(report);
    assert.match(block, /companion binaries available: miaco/);
    assert.ok(!/available:.*gone/.test(block));
  });

  // The wheel's /api/edges returns edges with no type field, so lineage
  // direction is unreadable there — the agent must be told before it tries.
  test('routes relation reads to inquiry-weave, not /api/edges', () => {
    const block = reachabilityBlock(report);
    assert.match(block, /inquiry-weave/);
    assert.match(block, /no type field/);
  });

  test('forbids re-deriving reachability by groping the filesystem', () => {
    assert.match(reachabilityBlock(report), /Do not re-derive/);
  });
});

describe('buildSystemPrompt with boot context', () => {
  test('folds self-knowledge and reachability in when supplied', () => {
    const text = buildSystemPrompt(undefined, {
      self: 'SELF-BLOCK-MARKER',
      platform: { surfaces: [], engines: [], companions: [] } as never,
    });
    assert.match(text, /SELF-BLOCK-MARKER/);
    assert.match(text, /What you can reach right now/);
  });

  test('stays identical to the bare identity when no context is given', () => {
    assert.strictEqual(buildSystemPrompt(), baseIdentity());
  });
});
