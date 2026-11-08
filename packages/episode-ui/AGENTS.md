# package `@miadi/episode-ui`

## Relations — issues, repos, episodes, grounding

### Where the code lives (from 0.7.0)
- jgwill/medicine-wheel#166: the source moved to jgwill/medicine-wheel `src/episode-ui` and is published as
  `@medicine-wheel/episode-ui` in the suite (0.25.0). This package re-exports it with the same entry
  points. Change the code there. The tests here stay as conformance tests of the re-export.
  Rule and academic grounding: `skills/medicine-wheel-upstream-delivery` ("The direction").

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
- The folders (`src/file-tree.ts`, `listing`, `Collapse all`): the vessel lists files with paths and
  no folders, so the tree is built here from the paths and `@miadi/episode-vessel` did not change.
  Every host that mounts the workspace — Miadi, gmtermux's `dist/browser/episode-files.js`, eury's
  `RoomFiles` — gets it on upgrading to 0.6.0. A row now says the file's name (the path is its
  `title` and `data-path`), so a host test that read `.episode-files-path` for a whole path reads
  `.episode-files-open[data-path]` instead, or mounts with `listing: "flat"`. `medicine-wheel`'s
  `components/episode-files-panel.tsx` is a separate, read-only panel and keeps its own grouping
  (`lib/episode-file-tree.ts`) until it takes this package.
