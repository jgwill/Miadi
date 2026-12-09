// Stub for "@/lib/session-reach": the reader serves nobody, so no agent inherits a person's draft words
// (lib/tide-drafts-access.ts draftWordsReader, H2 of jgwill/Miadi#1203). A test sets
// globalThis.__servedTest to give an agent the persons it serves.
export async function viewerServed() {
  return globalThis.__servedTest ?? []
}
