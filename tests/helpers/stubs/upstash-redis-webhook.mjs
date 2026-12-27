/** `@upstash/redis` for the GitHub door's test: it keeps nothing, and refuses every call when the test says so. */
const state = (globalThis[Symbol.for("miadi.tests.webhook-redis")] ??= { down: false, calls: 0 })

export class Redis {
  constructor() {
    return new Proxy(this, {
      get: (_target, name) => {
        if (name === "pipeline") return () => new Redis()
        if (typeof name !== "string" || name === "then") return undefined
        return async () => {
          state.calls += 1
          if (state.down) throw new Error("Redis does not answer")
          return "OK"
        }
      },
    })
  }
}
