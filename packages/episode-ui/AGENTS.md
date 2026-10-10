# package `@miadi/episode-ui`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- jgwill/Miadi#651 (the episode files workspace, lifted with `@miadi/episode-vessel`) and
  jgwill/Miadi#653.
- Hosts: the Miadi web app (`app/chronicle`, React) and miadisabelle/gmtermux (the no-bundler
  build, `dist/browser/episode-files.js`).
- The no-authority contract is asserted in `test/contract.test.mjs`.
- jgwill/Miadi#687 — `open` / `onSelectionChange`: the Miadi room writes the open file and its
  mode to `?file=&mode=`. `test/selection.test.mjs` drives it in Chrome.
- jgwill/Miadi#767 — `./chronicle-theme` (from Miadi `app/chronicle/lib/theme.ts`), `reveal: false`
  on `open`, the address helpers and `useEpisodeFilesAddress` (from Miadi
  `app/chronicle/components/EpisodeFiles.tsx` and jgwill/eury `components/RoomFiles.tsx`), and
  `EpisodeMasthead` / `LineageList` / `SourceIssueList` (drawn by hand in Miadi `EpisodeRoom.tsx`,
  gmtermux `web/pixel/views/episode-recorder.js` and eury `app/episodes/[episode]/page.tsx`).
