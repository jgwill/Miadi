// Stub for "@/lib/cockpit-viewer" in tests/start-accounts-route.test.mjs: two persons on the wheel,
// and Guillaume holding full trust toward Mia, whose account the service runs in. Each reading is recorded.
const FACTORY = { host: "test", user: "factory" }
const node = (id, name, user) => ({ id, type: "human", name, metadata: { kind: "person", role: "participant", status: "active", local_accounts: [{ host: "test", user }] } })
const MIA = node("node:human:2:mia", "Mia", "factory")
const GUILLAUME = node("node:human:1:guillaume", "Guillaume", "guillaume")
const VISITOR = { ...node("node:human:9:visitor", "A visitor", "x"), metadata: { kind: "person", role: "participant", status: "active" } }
export function listingSourcesFor(identity, options = {}) {
  const t = globalThis.__startAccountsTest
  const viewer = identity ? { ...identity.person, ...(identity.person.id === GUILLAUME.id ? { local_accounts: GUILLAUME.metadata.local_accounts } : {}) } : null
  if (viewer) t.asked.push({ person: viewer.id, fresh: options.fresh === true })
  const trusts = viewer?.id === GUILLAUME.id
  return {
    viewer,
    nodes: async () => {
      if (t.fail) throw new Error("the wheel did not answer")
      return [MIA, GUILLAUME, VISITOR]
    },
    relations: async () => ({
      owners: () => (trusts ? [MIA.id] : []),
      scoped: () => false,
      grantFor: (owner) => (trusts && owner === MIA.id ? { kind: "session_full", scope: "all" } : null),
    }),
    factory: FACTORY,
    reader: { reach: () => ({ reachable: true }), read: async () => ({ reachable: false, reason: "not read here" }) },
  }
}
