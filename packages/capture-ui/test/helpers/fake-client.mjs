/**
 * A capture client stand-in: the same normalized answers a real
 * `CaptureApiClient` returns, no network anywhere near it.
 *
 * Three rules shaped it:
 *   - every call lands in one ordered `calls` log, so a test can assert what
 *     was asked of the service — and, for `register`, the exact record that
 *     traveled (the id law is asserted on that record);
 *   - every answer is scriptable per-method (`answers.start = {...}` or a
 *     function), so refusal and failure paths are as reachable as success;
 *   - an answer can be a pending promise (`deferred()`), so in-flight UI
 *     states (disabled buttons, re-entrancy refusal) can be observed
 *     mid-action instead of inferred.
 */

/** A promise with its `resolve`/`reject` in hand. */
export function deferred() {
  let resolve
  let reject
  const promise = new Promise((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

export function makeFakeClient(answers = {}) {
  const calls = []

  async function answer(method, fallback, arg) {
    calls.push(arg === undefined ? { method } : { method, arg })
    const scripted = answers[method]
    if (typeof scripted === 'function') return scripted(arg)
    if (scripted !== undefined) return scripted
    return fallback
  }

  return {
    calls,
    answers,
    status: () =>
      answer('status', { state: 'idle', filename: null, startedAt: null, segments: 0 }),
    start: () =>
      answer('start', { ok: true, filename: 'take-001.m4a', startedAt: '2026-08-11T10:00:00.000Z' }),
    pause: () => answer('pause', { ok: true }),
    resume: () => answer('resume', { ok: true }),
    stop: () => answer('stop', { ok: true, filename: 'take-001.m4a', durationSeconds: 12 }),
    list: () => answer('list', { takes: [], ignoredCount: 0 }),
    register: (record) => answer('register', { ok: true, id: record?.id ?? 'capture:take-001.m4a' }, record),
  }
}

/** The methods called, in order — `['start', 'stop', ...]`. */
export function methodsOf(client) {
  return client.calls.map((entry) => entry.method)
}
