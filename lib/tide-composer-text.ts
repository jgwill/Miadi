/* The composer's unsent text belongs to the pane it was typed for (jgwill/Miadi#1123).
 *
 * The inspector is one component for every pane: opening another pane gives it a new target,
 * and the text in its message box used to stay, so Send wrote words typed for one session into
 * another. The text is kept per pane instead, and comes back when its pane is opened again.
 *
 * React-free, so the rule is asserted directly (tests/tide-composer-text.test.mjs).
 */

/** The unsent text of each pane, by the pane's key (`tmux:268`, `herdr:w1:p2`). */
export type ComposerTexts = Map<string, string>

/** The key of a pane's composer text: the multiplexer and the pane's id. */
export function composerKey(multiplexer: "tmux" | "herdr", pane: string): string {
  return `${multiplexer}:${pane}`
}

/**
 * Leaving pane `from` with `text` in the box for pane `to`: `from` keeps its text, and the
 * box shows what `to` had, or nothing. The same pane keeps the text it has.
 */
export function switchComposer(texts: ComposerTexts, from: string | null, to: string, text: string): string {
  if (from === to) return text
  if (from !== null) {
    if (text.trim()) texts.set(from, text)
    else texts.delete(from)
  }
  return texts.get(to) ?? ""
}
