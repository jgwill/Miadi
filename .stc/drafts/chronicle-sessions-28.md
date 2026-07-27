# DRAFT — for a human to send. Two surfaces.

## A · Comment on miadisabelle/chronicle-sessions#28

**Classification: observation.** Another auto-filed session record, same Termux family as #27 — sessions 96c619d9 (08:35) and 9040ec5c (08:40), both CWD `/data/data/com.termux/files/home`. #28's "First Prompt" is the PDE system prompt, i.e. `miaco decompose` running its decomposition engine. Neither issue states a desired outcome, because neither is a request — they are records.

Already covered: lane `w23 mia-co-decompose-composition` is actively working this. Still waiting on you from #27: whether `feat/transcription-decomposer-82` merges — `w21` shipped `mia-co 0.13.0` to npm and is stopped on exactly that.

## B · The finding worth acting on — new scoped issue in jgwill/Miadi

**Title:** Auto-filed session records steer @stcissue — the seat is triaging its own bookkeeping

`miadisabelle/chronicle-sessions` files one issue per agent session. Twenty-plus exist, roughly two a day, and two arrived six minutes apart today (#27 12:35Z, #28 12:40Z). Every one of them reaches the STC steering layer and consumes a full triage cycle in the `stcbot` pane.

They cannot be triaged usefully, and that is not a defect in them: a session record has no desired outcome by construction. The seat is being asked "is this not yet what we want?" about a filing cabinet.

Cause is one line: `.github-hooks/issues:97` routes **every** issue event to `stcissue` unconditionally, regardless of which handle — if any — was written. It is why `stcissue` holds 60 of 70 dispatches while the other four seats look idle.

**Three options, in increasing order of how much they decide:**

1. **Narrowest** — skip the unconditional route when the issue body matches the session-record shape (`## Session` + `- **ID**:` + `## First Prompt`). Purely mechanical; changes no policy.
2. **Middle** — skip the unconditional route for whole repositories on an opt-out list, `miadisabelle/chronicle-sessions` first. One config key.
3. **Widest** — stop routing unmentioned issue events to `stcissue` at all, and let the detector's handle-and-assignee scan be the only trigger. This is the honest shape, and it is a real policy change: some issues currently reaching a seat would stop.

Recommend 1 now and 3 as the considered change, because 1 buys quiet without deciding anything.

Related: `stc:triage:miadisabelle-chronicle-sessions:stcissue:27`, `…:28`.
