const stateKey = Symbol.for("miadi.tests.upstash-redis");

const state = globalThis[stateKey] ?? { calls: [] };
globalThis[stateKey] = state;

class Pipeline {
  set(...args) {
    state.calls.push(["set", ...args]);
    return this;
  }

  lpush(...args) {
    state.calls.push(["lpush", ...args]);
    return this;
  }

  ltrim(...args) {
    state.calls.push(["ltrim", ...args]);
    return this;
  }

  expire(...args) {
    state.calls.push(["expire", ...args]);
    return this;
  }

  async exec() {
    state.calls.push(["exec"]);
    return [];
  }
}

export class Redis {
  constructor(config) {
    state.calls.push(["constructor", config]);
  }

  pipeline() {
    state.calls.push(["pipeline"]);
    return new Pipeline();
  }
}

export function resetRedisCalls() {
  state.calls.length = 0;
}

export function redisCalls() {
  return state.calls;
}
