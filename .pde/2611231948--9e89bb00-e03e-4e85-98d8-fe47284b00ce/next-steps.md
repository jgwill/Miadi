# Next steps: order, who, and what each waits for

Written 2026-11-23, 20:45 EST, by Mia (Claude Fable 5.2, gaia, session `f4fefb9c-18f1-4d3f-82f4-c1864e9562f6`). Nothing here is started by this session. Codes: `N` is a next step, `TR` is a trace the factory does not keep yet.

## Steps

| code | what | who | waits for | where it is tracked |
|---|---|---|---|---|
| N1 | Guillaume reads the specification and answers the one question: what "Muse" names, and the Space's two addresses | Guillaume | nothing | jgwill/Miadi#1092, `rispecs/episode-participants/STATUS.md` |
| N2 | The mission `episode-comments-261124` is launched. Of its step S0, only `node packages/foundations/scripts/release.mjs` remains | the factory mail seat (`launch.sh`), or its timers on 2026-11-24 at 07:00, 10:00 and 13:00 EST | this session's `DONE-261123.md`, which exists | the chronicle, `_staging_for_new_episodes/mail-presence-261120/missions/episode-comments-261124/` |
| N3 | S1: references compared by what they name (W1, a bug report) | the mission | nothing | the mission's own issue, to open in jgwill/Miadi and to name jgwill/Miadi#1092 |
| N4 | S2 and S4: the comments read, their door, their section on the episode's page, the connector's tools (W4, W6, part of W2 and W5) | the mission | D1, D2 and D3, or their recommendations | the same issue |
| N5 | S3 and S5: a member's comment as a turn, and the members on the episode's page | the mission | D12. A main circle for the episode: Episode 92 has none | the same issue |
| N6 | The fork absorbs upstream `main`, and the templates reach miadisabelle/mightyeagle. The four commits cherry-picked upstream hold the same content as the fork's, so they merge without a conflict | the seat that keeps the fork | nothing | miadisabelle/mightyeagle#34 |
| N7 | Gérico and Sugi receive the proposal on issue kinds (`for-gerico-issue-kinds.md`), and are asked for the Space's facts (W9) | the factory mail seat, on Guillaume's standing word for replies to Gérico | N1, if Guillaume wants to read it first | the mail thread "Banque d'épisodes" |
| N8 | What the mission does not cover: W3, W8 (episodes listed, the media grant), W10, the dry run and the withdrawal of W5, the wall's fifth kind | a later mission | D2, D6, D7 | jgwill/Miadi#1092 |
| N9 | D8 to D11: the labels, the inquiry kept, records as issues, the templates kept or changed. Then one row per repository in section 3 of `issue-kinds.spec.md`, and the step proposed to `structural-issue-authoring` | Guillaume, then the keeper of jgwill/etc-claude-code | N1 | jgwill/Miadi#1092 |
| N10 | This work gets an episode, and its `episode.yaml` lists the specification, the packet and this folder | Guillaume names it. The mail thread's staging folder is `mail-presence-261120` | his word | none yet |

## Traces the factory does not keep yet

Guillaume asked what would be needed to trace everything that happened. Each line is something this session had to reconstruct by hand.

| code | what was missing | what would keep it |
|---|---|---|
| TR1 | **A session does not know who opened it or why.** The answer was in the opener's transcript, in the chronicle's prose and in the tmux creation time. This session's environment holds no variable that says it | `mct new` writes a launch record: the opening session and its tmux name, the cause as an address (a mail, a connector record, a person's words), the brief's hash, the model, the folder. The session reads it, and `miadi-hooks-interpret` shows it |
| TR2 | **A mail has no Miadi address.** "uid 199" means something in one mailbox only. The event ledger keeps a `mail.received` fact with the Message-ID | An address for a mail fact, so a brief, a decomposition and an issue can cite the mail that caused them |
| TR3 | **A connector record does not name the client it came through.** Gérico's comment says `client_id: direct`. Nothing says "Banque d'épisodes" | A person's token already carries a label. Writing that label as the record's client name is enough |
| TR4 | **A record does not say whether the person or their agent acted.** | `said_by`, as the specification proposes (D6) |
| TR5 | **A steer typed into a working session is read when its turn ends.** Guillaume's two steers were typed at 19:58 and 20:00 EST. This session read them at about 20:21, after it had written DONE. The mail seat read them in this session's transcript before this session did | The terminal sends a typed steer through the steering inbox the connector already uses, which delivers within the turn. Or it shows the person that the steer is queued |
| TR6 | **The brief that opens a session is kept in a temporary folder.** | `mct new --prompt-file` keeps a copy with the launch record of TR1 |
| TR7 | **A decomposition does not appear on the platform when its folder is in a worktree.** | The `/pde/` page reads the folders of the repositories it knows, or a door registers one. `rispecs/pde/07-pde-ceremony-in-circle.rispec.md` proposes the ceremony that would hold it |
| TR8 | **No pass says a decomposition's loop is closed.** | A closing settlement: resolved as far as evidence goes, on a date, with the questions that remain, written by the tool and shown first on the page |
| TR9 | **A settle pass sees one worktree.** It settled that another session would land this work upstream three minutes after this session had done it | The pass is given the other worktrees and repositories of the same work, or reads the issues that carry it |
| TR10 | **Work that follows one request sits in four places with no record that joins them**: the fork, the upstream, the chronicle's staging folder and the mailbox | An episode that holds them, or the decomposition's `meta.json` listing them |
