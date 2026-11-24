# Run notes: what this folder holds, what started the work, and what each run did

Written 2026-11-23, 20:32 EST, by Mia (Claude Fable 5.2, gaia, session `f4fefb9c-18f1-4d3f-82f4-c1864e9562f6`, tmux `t8-connector-for-episode-participants-2611231942`). Guillaume asked that this folder be the hub of the work and be left "in a stable state where resolution had just happened". These notes say where it stands against that.

## What the folder holds

| file | what |
|---|---|
| `input-prompt.md` | Guillaume's email to the factory, 2026-11-23 19:39 EST (mailbox uid 199), verbatim, with Sugi's email it answers |
| `brief-from-mail-seat.md` | the brief the factory mail seat gave this session, copied unchanged from its temporary folder |
| `pde-9e89bb00-….md`, `.json` | the decomposition of the email |
| `settlements/` | each settle pass, in order |
| `2611232028--10db3753-…/` | the follow-up: Guillaume's steer typed into this session, verbatim in its `input-prompt.md`, its decomposition and its settlements |
| `run-notes.md` | this file |
| `next-steps.md` | what comes next, in order, with who does each |
| `for-gerico-issue-kinds.md` | the proposal on issue kinds and templates, written to be sent to Gérico and Sugi |

## What started this session

Guillaume asked whether the connector, and so Gérico, could have started it. It did not. The chain, each link with its evidence:

| time (EST, 2026-11-23) | what happened | evidence |
|---|---|---|
| 14:30 | Gérico publishes his comment through the connector | `observation:2626dde3-7ade-4e9e-84cb-e4834424d23c`, `created_at` 19:30:54 UTC |
| 14:34 | Sugi's email arrives (uid 195) | `mail.received` fact at 19:34:35 UTC in `/srv/miadi/events/ledger/ledger.jsonl` |
| 14:37 | the factory mail seat answers Sugi | the chronicle, `_staging_for_new_episodes/mail-presence-261120/feedback.md`, section uid 195, commit `099ab7d2` |
| 19:39 | Guillaume's email arrives (uid 199) | `mail.received` fact at 00:39:40 UTC. In the mail seat's transcript, the watcher's line `MAIL 199 \| … \| Re: Banque d'épisodes …` |
| 19:44:58 | the mail seat runs `mct new T8 t8-connector-for-episode-participants-2611231942 --cwd … --launch "miadia2 --model claude-fable-5-2" --remote --prompt-file …/brief-t8-connector-participants.md -d` | the mail seat's transcript (session c06e9b53), a Bash call at 00:44:58 UTC |
| 19:44:59 | the tmux session exists, and Claude starts in it at 19:45:08 | `tmux display-message` (created 19:44:59), `ps` of this session's parent processes |
| 19:46 | the mail seat records that it opened this session for uid 199 | the chronicle, commit `f06d7286` |

What rules the connector out: since 2026-11-23 00:00 UTC the connector's ledger holds one record by Gérico, the observation. It holds no `run_request`, no `work_proposal` and no `session_steer_request` by him, and those are the only records through which the connector can lead to a session, each after a person's approval. His four records ever are two consent requests and a source intent on 2026-11-07, and this observation.

So: Sugi's email led to the factory's answer. Guillaume's own email, six hours later, led the mail seat to open this session. The word "connector" in the session's name is its subject.

## The runs

### 1. The email decomposed, 19:48 EST

```bash
miaco decompose run -P input-prompt-261123.md -e claude -m opus \
  -w /a/ws/miadisabelle/mightyeagle-connector-participants-261123 --settle
```

Exit 0, miaco 0.21.0, engine session `f7ae2821-6aec-4ece-87be-824c76181f4c`. One primary intent, 13 secondary intents, 19 actions, 9 ambiguities. `--settle` was added to the mail seat's command because `pde-vessel-ceremony` asks for it. `--yolo` was not used.

The settle pass in the same run (`settlements/261123195100.json`): settled 11 of 28 from evidence, 2 for the author, 15 open. It found the arrival wall in `app/page.tsx` by itself, and read `gh label list` to see that no label separates an improvement from a feature.

### 2. Settled again after the work was committed, 20:16 EST

`miaco decompose settle --pde 9e89bb00-…` after commit `aaaa32ed` (`settlements/261123201654.json`): settled 22, for the author 2, open 4.

### 3. Guillaume's steer decomposed as a follow-up, 20:28 EST

```bash
miaco decompose run -P <the steer> -e claude -m opus -w <this worktree> \
  --parent-path .pde/2611231948--9e89bb00-… --child-kind follow-up \
  --add-dir /srv/miadi/episodes/miadi-chronicle/_staging_for_new_episodes/mail-presence-261120 --settle
```

Exit 0. Its primary intent reads: close the PDE loop of 9e89bb00 as the hub of this work. Settled 16 of 25 from evidence, 0 for the author, 9 open (`2611232028--10db3753-…/settlements/261123203137.json`).

- It settled, from the mail seat's files, that "the factory production main branch" is jgwill/Miadi `main` and that the templates are to be active files in `.github/ISSUE_TEMPLATE/`. This session had read his words the same way.
- It settled that Gérico asked nothing about the reference user interface. The pairing with Episode 92 comes from the factory's own note E1.
- **It settled one thing that had already turned out otherwise.** It read the mission's brief as deciding that the mission lands this work upstream and this session does not. This session had landed it three minutes earlier (`8226217a`, then `37cf3b78`), on Guillaume's direct word to it, and the brief allows for that ("Find what of its work is already in jgwill/Miadi main … Bring the rest"). The pass reads this worktree, and the upstream commits were made in another one.

### 4. The closing settles, 20:35 and 20:37 EST

Run after commit `57649f72`, which holds these notes. Each pass was also given the mail seat's folder in the chronicle and the worktree used for jgwill/Miadi (`--add-dir`).

| decomposition | run | result | where it stands |
|---|---|---|---|
| the email, `9e89bb00` | `settlements/261123203546.json` | settled 4 of 6 from evidence, 1 for the author, 1 open | settled 26, for the author 1, open 1 |
| the steer, `10db3753` | `2611232028--10db3753-…/settlements/261123203745.json` | settled 4 of 9 from evidence, 0 for the author, 5 open | settled 20, for the author 0, open 5 |

- The root's one open action is "Present scenarios, proposed tools, platform updates and the issue mapping to Guillaume". The email of this evening to him is that presentation.
- The follow-up's pass corrected what run 3 had settled about the upstream: it found `37cf3b78` and `9600cdcd` on jgwill/Miadi `main` and marked the landing done by this session.
- Its five open actions were done, or are done by the files named here: the check of `/usr/local/src/mightyeagle` (below), the root's closing settle (the row above), the upstream named in `STATUS.md` and on miadisabelle/mightyeagle#34 (a comment of 20:34), the proposal for Gérico (`for-gerico-issue-kinds.md`, handed to the mail seat through `DONE-261123.md`), and the email to Guillaume (`mail-to-guillaume-261123.md`, with its Message-ID).

### 5. The last pass, 20:41 and 20:42 EST

Run after the email to Guillaume was sent (20:38:59 EST) and its copy was put in this folder.

| decomposition | run | where it stands |
|---|---|---|
| the email, `9e89bb00` | `settlements/261123204108.json` | settled 27, for the author 1, open 0 |
| the steer, `10db3753` | `2611232028--10db3753-…/settlements/261123204236.json` | settled 25, for the author 0, open 0 |

**The folder is resolved as far as evidence goes, on 2026-11-23 at 20:42 EST.** Nothing is open. One question waits for Guillaume, and it is the last section of this file.

## What Guillaume asked this session to check

"just watch out if you're running on William's machine … make sure that you work with, you know, something recent and the right episodes."

Measured on 2026-11-23 at 20:22 EST, reading only (`git --no-optional-locks`):

| what | answer |
|---|---|
| The host | gaia, user mia |
| `/usr/local/src/mightyeagle` on gaia | branch `song-bird`, last commit `259feff2` of 2026-10-02, 4 uncommitted entries. The brief's line about it is accurate. Guillaume's point also holds: the path in his email is Gérico's checkout on eury, which the mail seat found at `e396facb` |
| What this session read and wrote | its own worktree, `/a/ws/miadisabelle/mightyeagle-connector-participants-261123`, created at `e396facb`, the fork's `main` of 2026-11-23. Nothing was read from or written to `/usr/local/src/mightyeagle` |
| The connector that was read | `packages/connector` at 0.1.40, the version the live connector answers in `get_capabilities` |
| The chronicle that was read | `/srv/miadi/episodes/miadi-chronicle` on gaia, last commit of 2026-11-23 20:20 EST |
| The episode | Episode 92, folder `2026-06-24-episode-092-relational-accountability-in-practice`, the one Gérico's comment names |
| The production checkout `/a/src/Miadi-18` | on `main` with 267 uncommitted entries. Not touched. The work reached jgwill/Miadi `main` from a separate worktree, `/a/ws/jgwill/Miadi/episode-participants-spec-261123` |

## What the loop does and does not close

Guillaume: "It's not just running a PDE, it's also closing this form of loop so that the whole folder actually represents and has all ambiguities resolved".

What the tooling does today:

- `--settle` and `miaco decompose settle` turn each ambiguity into an assumption with its evidence, or into one question for the author, and complete the actions that files and commits show done.
- Each pass is kept, so the sequence of settlements shows what was resolved and when.

What it does not do, each seen in this folder:

1. **No pass resolves everything, and none says the loop is closed.** A folder ends with open items and nothing that states "resolved as far as evidence goes, on this date, waiting only for these questions". These notes do that by hand.
2. **"Open" counts ambiguities and actions together.** Four open items after run 2 were four actions for other seats, not four things unknown.
3. **An author's question has no way to reach the author.** The Muse question sat in a markdown file until a seat copied it into DONE, an issue and an email.
4. **A pass sees one worktree.** Work done for the same decomposition in another worktree or repository is invisible to it unless a file here names it (run 3).
5. **The prompt is not kept as a file by the run.** `input-prompt.md` was moved here by hand both times.
6. **The brief that started the session lived in a temporary folder.** It is copied here now.
7. **The platform does not show this folder.** `/pde/9e89bb00-e03e-4e85-98d8-fe47284b00ce` on port 3335 answers "Not Found" without a sign-in. The folder is on jgwill/Miadi `main` since `8226217a`. Whether the page shows it once the production checkout is brought to that commit was not tested.

## What stays for the author

One question, unchanged by the steer: in "l'espace qui a été créé dans Muse", is Muse the product Gérico built the Space in, and what are the Space's two addresses?

The root's second question, whether the factory replies in the thread and to whom, is answered by what happened: the mail seat answered Guillaume at 19:46 and wrote to Gérico and Sugi at 20:20 with Guillaume in copy, and Guillaume asked this session to write to him separately.
