# package `@miadi/plan-ui`

## Relations: issues, repos, episodes, grounding

`README.md` is published with the package and describes behaviour only. Pointers live here (convention: jgwill/Miadi#685).

- jgwill/Miadi#1512 opened it. Spec: `rispecs/plan-room/` (03 the packages, 04 the records and the plugin, 05 the quality that is asked).
- The agent it shows, Miette, runs in the kit's plugin `miette-plan-insight` 0.2.0 (jgwill/miadi-orchestration-kit#417). The page and her seat meet in files only: `miette_reading.json`, `miette_answers.jsonl`, `miette_acts.jsonl`.
- Data, checks and records are `@miadi/plan-insight` (`./reading` in a browser, `./rooms` and `./answer` on a server). A rule about what may be sent belongs there, because the page can be bypassed.
- Consumer: `app/plans`, with `components/plans/host.tsx` as its host and `lib/plan-room-server.ts` behind the doors.
- Every change meets the Miadi UI signature and its gate: `skills/miadi-ui-signature/SKILL.md`. Three critic passes made the page what it is; name package files to the gate with `--files`.
- The approval dialog belongs to a person. No export of this package presses it without a person's press, and `ask` refuses while it is open.
- Publish with `pnpm publish` from the package folder, `@miadi/plan-insight` first.
- Episode 75 (miadi-chronicle://75) holds the goal this serves and the survey it stands on.
