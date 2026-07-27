# Days

One feature branch per day. One file here per branch, written when the day closes.

**Why:** work moved fast enough on 2026-07-25/26 that a branch was created mid-flight, and it turned out to be the right instinct — a day's work has a shape, and a branch holds it. What was missing was the closing act: tomorrow's session arrives with no memory of today, and re-derives what today already learned.

**The practice:**

1. **Open** — branch `feat/<what-the-day-is-about>-<yymmdd>`.
2. **Work** — commit per cluster of meaning, not per file touched.
3. **Close** — write `docs/days/<yyyy-mm-dd>.md` from the shape below, commit it on the branch, push.
4. **Reopen** — the next session reads the newest file here first. That is the whole handoff.

**The shape** — keep it to one screen. A long one will not be read, which defeats it.

- **What this branch carries** — the commits, one line each, by cluster.
- **What is verified** — claims with the command that proved them. Anything unverified is labelled or dropped.
- **What is open** — including anything waiting on a human, named as waiting rather than as failing.
- **Where tomorrow starts** — one sentence, one path.

**To restart fresh tomorrow**, paste this:

> Read the newest file in `/a/src/Miadi-18/docs/days/` — that is yesterday's close. Then `git log --oneline main..HEAD` and `git status -sb` on the branch it names, and tell me where we start. Do not re-derive what the file already establishes; verify only what you are about to change.

Same prompt works after `/compact`.
