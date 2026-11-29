// Stands in for @miadi/tide in the transcript route test (jgwill/Miadi#1031): records each call
// and answers globalThis.__transcriptTest.answer.
export async function transcript(pane, limit, opts) {
  globalThis.__transcriptTest.calls.push({ pane, limit, opts })
  return globalThis.__transcriptTest.answer
}

// The text door of a pane with no agent reads the drafts its session holds (jgwill/Miadi#1120).
export async function peek() {
  return { resolved: { session_name: globalThis.__transcriptTest.session ?? "s" } }
}

export async function listDrafts() {
  return globalThis.__transcriptTest.drafts ?? []
}
