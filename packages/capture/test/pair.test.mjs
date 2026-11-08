// Ported from miadisabelle/gmtermux tests/capture-pair-controller.test.js (b9a8a4a), unchanged but for the import.
import assert from 'node:assert/strict'
import test from 'node:test'
import { CapturePairController } from '../dist/pair.js'

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function completeAdapters(soundStop) {
  return {
    sound: {
      start: async () => ({ started: true }),
      stop: soundStop,
      isComplete: (take) => Boolean(take?.voice && take?.mid && take?.attachment?.success),
      members: (take) => ({ voice: take?.voice || '', songbirdMidi: take?.mid || '' }),
    },
    movement: {
      start: async () => ({ started: true }),
      stop: async () => ({ attached: true, movement: { filename: 'move.jsonl', summary: 'move.summary.json' } }),
      isComplete: (result) => result?.attached === true,
      members: (result) => ({
        movement: result?.movement?.filename || '',
        movementSummary: result?.movement?.summary || '',
      }),
    },
  };
}

test('paired stop waits for Songbird processing after Movement has finished', async () => {
  const sound = deferred();
  const states = [];
  const adapters = completeAdapters(() => sound.promise);
  const controller = new CapturePairController({
    ...adapters,
    now: (() => { let value = Date.parse('2026-08-27T10:00:00Z'); return () => (value += 1000); })(),
    createId: () => 'bundle-test',
    onChange: (state) => states.push(state.state),
  });

  const started = await controller.start();
  assert.equal(started.state, 'recording');
  assert.deepEqual(started.channels, {
    sound: { started: true, complete: false },
    movement: { started: true, complete: false },
  });

  let stopSettled = false;
  const stopping = controller.stop().then((result) => { stopSettled = true; return result; });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(controller.getState().state, 'processing');
  assert.equal(stopSettled, false, 'Movement completion must not end the paired session early');

  sound.resolve({
    voice: 'voice.m4a',
    mid: 'voice.mid',
    attachment: { success: true },
  });
  const completed = await stopping;
  assert.equal(completed.state, 'complete');
  assert.deepEqual(completed.members, {
    voice: 'voice.m4a',
    songbirdMidi: 'voice.mid',
    movement: 'move.jsonl',
    movementSummary: 'move.summary.json',
  });
  assert.deepEqual(states, ['starting', 'recording', 'stopping', 'processing', 'complete']);
});

test('a failed sibling is reported partial while successful bytes remain', async () => {
  const controller = new CapturePairController({
    sound: {
      start: async () => { throw new Error('microphone denied'); },
      stop: async () => assert.fail('sound never started'),
      isComplete: () => false,
      members: () => ({}),
    },
    movement: completeAdapters(async () => null).movement,
    createId: () => 'bundle-partial',
  });

  const started = await controller.start();
  assert.equal(started.state, 'recording');
  assert.equal(started.channels.sound.started, false);
  assert.match(started.errors[0].message, /microphone denied/);

  const stopped = await controller.stop();
  assert.equal(stopped.state, 'partial');
  assert.equal(stopped.channels.movement.complete, true);
  assert.equal(stopped.members.movement, 'move.jsonl');
});

test('the controller refuses overlapping paired sessions', async () => {
  const adapters = completeAdapters(async () => ({
    voice: 'voice.m4a', mid: 'voice.mid', attachment: { success: true },
  }));
  const controller = new CapturePairController({ ...adapters, createId: () => 'bundle-one' });
  await controller.start();
  await assert.rejects(() => controller.start(), /already active/);
  await controller.stop();
  await assert.rejects(() => controller.stop(), /No paired capture/);
});

// ── what the package adds ─────────────────────────────────────────────────

test('the pair subpath imports nothing, so a browser loads it', async () => {
  const { readFile } = await import('node:fs/promises')
  const code = await readFile(new URL('../dist/pair.js', import.meta.url), 'utf8')
  assert.doesNotMatch(code, /^\s*import\s/m)
  assert.doesNotMatch(code, /\bnode:/)
})

test('an adapter that throws while its result is read costs its channel, not the pair, and the pair can start again', async () => {
  const controller = new CapturePairController({
    sound: { start: async () => ({}), stop: async () => ({ voice: 'v.m4a' }), members: () => { throw new Error('members broke') } },
    movement: { start: async () => ({}), stop: async () => ({ attached: true }), isComplete: (r) => r.attached === true, members: () => ({ movement: 'm.jsonl' }) },
    createId: () => 'bundle-throw',
  })
  await controller.start()
  const stopped = await controller.stop()
  assert.equal(stopped.state, 'partial')
  assert.equal(stopped.channels.sound.complete, false)
  assert.equal(stopped.channels.movement.complete, true)
  assert.deepEqual(stopped.errors, [{ channel: 'sound', stage: 'process', message: 'members broke' }])
  assert.equal(controller.isActive(), false)
  assert.equal((await controller.start()).state, 'recording', 'nothing was left busy')
})

test('a createId that throws leaves the controller free to start again', async () => {
  let calls = 0
  const controller = new CapturePairController({
    sound: { start: async () => ({}), stop: async () => ({}) },
    movement: { start: async () => ({}), stop: async () => ({}) },
    createId: () => { if (calls++ === 0) throw new Error('no id'); return 'second' },
  })
  await assert.rejects(controller.start(), /no id/)
  assert.equal((await controller.start()).id, 'second')
})
