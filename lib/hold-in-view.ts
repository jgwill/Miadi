/** Keeps `element` in view while what stands above it fills, until the page rests or the person moves. Returns its undo. */
export function holdInView(element: HTMLElement): () => void {
  const watch = new ResizeObserver(() => element.scrollIntoView())
  const stop = () => watch.disconnect()
  const moves = ["wheel", "touchmove", "keydown", "pointerdown"] as const
  watch.observe(document.body)
  moves.forEach((m) => window.addEventListener(m, stop, { once: true, passive: true }))
  const rest = setTimeout(stop, 8000)
  return () => { stop(); clearTimeout(rest); moves.forEach((m) => window.removeEventListener(m, stop)) }
}
