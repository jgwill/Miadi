// Stub for "@/lib/wheel" in suites that resolve people by token: nodes.get
// answers from globalThis.__testWheelNodes, keyed by node id. Nothing else of
// the wheel client is offered, so a suite that needs more fails loudly.
export function wheel() {
  return {
    nodes: {
      async get(id) {
        return globalThis.__testWheelNodes?.[id] ?? null
      },
    },
  }
}
