// Stands in for @miadi/tide in the transcript route test (jgwill/Miadi#1031): records each call
// and answers globalThis.__transcriptTest.answer.
export async function transcript(pane, limit, opts) {
  globalThis.__transcriptTest.calls.push({ pane, limit, opts })
  return globalThis.__transcriptTest.answer
}
