/**
 * `/chronicle/598/chapter-02` and `/chronicle/598/2`, the web form of
 * `miadi-chronicle://598/chapter-02` (DSL SPEC §15.2, jgwill/Miadi#1347).
 *
 * Each is served as the episode's room with `?segment=`, and keeps its own address:
 * the room puts the chapter being read in the browser's bar, so a refresh asks for
 * that address and must find the same page, not a redirect. The names are the
 * grammar of `@miadi/inquiry-weave` (`EPISODE_SEGMENT`, `CHAPTER_NUMBER`), and
 * `tests/chapter-address.test.mjs` holds the two together. Any other second name
 * is no page.
 */

export const NAMED_SEGMENT = "(?:chapter|interlude|part)-\\d{1,4}(?:-[A-Za-z0-9_~-]+)?"
export const CHAPTER_NUMBER = "\\d{1,2}"

export function chapterRewrites() {
  return [
    { source: `/chronicle/:episode/:segment(${NAMED_SEGMENT})`, destination: "/chronicle/:episode?segment=:segment" },
    { source: `/chronicle/:episode/:number(${CHAPTER_NUMBER})`, destination: "/chronicle/:episode?segment=chapter-:number" },
  ]
}
