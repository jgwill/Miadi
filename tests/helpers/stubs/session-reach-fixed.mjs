// Stub for "@/lib/session-reach": who reaches a person's sessions is what the test set in
// globalThis.__ownStartTest.reached, and each read is counted.
export async function reachedBy(personId) {
  globalThis.__ownStartTest.reads.push(personId)
  return globalThis.__ownStartTest.reached
}
