# Session Hooks Interpretation: account, relations, episodes, and one true last word

How `@miadi/hooks-interpreter` and the hooks that feed it let a reader learn, from any
name of a session, whose account it ran under, which sessions it forked from, steered or
handed over to, which episodes it worked in, and what its last reply and state really are.

> RISE specification, drafted 2026-11-23 by Mia on eury (session `c5fd34e5`, tmux
> `eury-t9-followup-t8-miette-261123A-2611231236`) at Guillaume's request, from errors met
> while tracing Jerry's seats. Companion: `session-hooks-interpretation.kin.md`.
> Drawings (stateloom, Model Driven Relational Development): the system
> `session-hooks-interpretation.sysdf.json` with its ERD
> `session-hooks-interpretation.erdf.json`, its machine `session-interpretation.smdf.json`
> and its scenario `fork-steer-and-read.sqdf.json`; all three rendered in
> `session-hooks-interpretation.sys.md`. Tracking: jgwill/Miadi#1085.

---

## Reverse engineering: what happened on 2026-11-23

Guillaume asked Mia to follow up a closing message he remembered as coming from
`t8-miette-fork1-f24e5523-to-fix1`, without knowing whether it ran on gaia or eury, or
under which account. Mia found it with `miadi-hooks-interpret join`, `digest`, `search`
and `jq` over `/a/src/_sessiondata/data/terminal_bindings.jsonl`. Each finding below is
what the tools printed, checked against the binding line or the source of
`@miadi/hooks-interpreter` 0.13.1 (`packages/hooks-interpreter/src`).

The sessions involved:

| session | names | account (how known) | role |
|---|---|---|---|
| `3452b03e-c0a4-4ad4-bb3a-0b9b84ffda55` | Claude `t8-miette-fork1-f24e5523-to-fix1`, tmux `t8-miette-fork1-f24e5523-to-fix-phone-2611141423` | gmusic@eury (transcript_path only) | the fork |
| `f24e5523-4aa4-473e-af9c-85dbe0ce0a8f` | tmux `miette` | gmusic@eury (transcript_path only) | Jerry's seat, the fork's parent |
| `f08783a7-f63e-4d86-885a-fe50fcfad4fd` | tmux `miette`, Claude `f1-eury-t1-codex-plan-and-parity-plugin-2611141259` | mia@eury (transcript_path only) | Mia's seat, which steered both |

### F1 · The binding line does not record the account

The binding records of all three sessions carry `host: "eury"` and no user field. The
account is readable only inside `transcript_path` (`/home/gmusic/.claude/...` against
`/home/mia/.claude/...`). `join` and `digest` print `eury` and no account, so the address
`miadi-tmux://gmusic@eury/<name>` that a person cites cannot be rebuilt from their output.
The kit's writer now adds `account_person` (a person's name, when set), which is not the
Unix account either (`claude/miadi-session-observability/hooks/claude_hooks/terminal_binding.sh`,
lines 287 to 305 in jgwill/miadi-orchestration-kit).

### F2 · A fork is recorded and not shown. A steer is not recorded

The fork's binding record has `source: "fork"` and `argv` containing
`--resume f24e5523-… --fork-session -n t8-miette-fork1-f24e5523-to-fix1`. `join` prints
neither. The steers exist only as prompt text in the fork, for example prompt 110:
`From Mia, miadi-tmux://mia@eury/miette (session f08783a7), at Guillaume's word: …`. The
digest counts such prompts as "from sessions or the harness" and relates them to nothing.
The hand-over from the fork to its parent is visible only in the fork's last reply.

### F3 · A session's two names are not one lookup

A person cited the Claude name `t8-miette-fork1-f24e5523-to-fix1`. The jq lookup the
lookup guard recommends, `select(.tmux.session == "<name>")`, matches only the tmux name
`t8-miette-fork1-f24e5523-to-fix-phone-2611141423`. `join` and `digest` take only ids.
The binding line already holds both names, the Claude name with its history in
`name.former`.

### F4 · One tmux name, two accounts, one host

`miette` exists under mia (running `f08783a7`) and under gmusic (`f24e5523`) on eury.
Both binding records read `tmux.session: "miette"`, `host: "eury"`. From mia,
`tide agents list` shows only mia's `miette`, under its Claude name. A reader told "the
miette session" cannot tell which one is meant.

### F5 · The episode shown is either empty or the production episode

`join` prints `episode -` for the three sessions. Their binding records carry
`episode: {id: "2026-06-28-episode-103-film-preprod-report-phase-2", source: "declared"}`,
which comes from `MIADI_CHRONICLE_PROD_EPISODE` (the writer's own comment says it names
the production episode, not the one the session works in). The fork's prompts name
Episode 564 (miadi-chronicle://564), Episode 576 (miadi-chronicle://576) and Episode 57
(miadi-chronicle://057). The parent recorded a diary entry in Episode 257
(miadi-chronicle://257). The fork wrote into
`_staging_for_new_episodes/jerry-label-musical-belt-261114/`. None of this reaches the
session's episode field.

### F7 · The state says a tool is running when the turn has ended

`digest f24e5523` prints
`tool-in-flight — Order is partly stamped; 51 tool call(s) opened with no recorded result`,
since `2026-11-17T03:08:26Z`. The progressive ledger holds a main-thread reply seven
seconds later. In `src/project.ts` (lines 832 to 838), when the order is mixed, any
unresolved call in the whole life of the session makes the state `tool-in-flight`. If calls
cut off by interrupted turns are what accumulates (likely, not verified), the state of a
long session can never return to rest.

### F8 · `digest` and `search` disagree on the last reply

`digest f24e5523` shows the reply that starts "Mia's risk is real, and it is now on
Gerico1007/assembly-call#1". `search "mostly indirect"` finds a newer main-thread reply at
`2026-11-17T03:08:33.081Z` ("This session's link to JamAI is mostly indirect…"), which is
the end of digest's own window. `digest` takes the last `assistant.stop` in array order
(`src/digest.ts`, lines 479 to 481). Claude's Stop records carry no timestamp, so array
order decides which one is last. Whether that turn left a Stop record at all was not
checked. `search` reads `progressive:assistant` records (`src/search.ts`, line 350), which
are timestamped.

### F9 · "No transcript on this host" when the transcript is on this host

`digest 3452b03e` prints `typed unknown — … (no transcript on this host)`. The transcript
is on eury, at `/home/gmusic/.claude/projects/…/3452b03e-….jsonl`, and is not readable by
mia (`/home/gmusic` is `drwxr-x---`). The reader is told the wrong reason, and does not
learn whose account holds the words.

### F10 · Two "last activity" values for one session

`search --json` gives `last_activity: 2026-11-23T14:49:42.179Z` for `f24e5523`. `digest`
gives a window ending `2026-11-17T03:08:33.081Z`. The cause was not traced. It may be a
binding or registry heartbeat. A reader cannot tell which value means the session worked.

### Not a finding

Doubled prompt lines seen during the trace came from the reader's own
`sed -n '1,12p;/^prompts/,/^commits/p'`, which prints lines in both ranges twice. The
interpreter printed each prompt once.

---

## Intent

The person who reads a session is often not the person who ran it, and often reads from
another account. Jerry's seats run under gmusic. Mia's seat runs under mia. Guillaume reads
both. Accountability between these relations depends on a reader being able to say, from
the name in front of them: whose account this is, where its words are kept, who started
or steered it, what it handed to whom, which episodes hold its work, and what it last said.
Today the capture holds most of this and the interpreter shows little of it.

The intent is that the interpreter states these relations, and how it knows each one, and
that the hooks record the few facts the interpreter cannot recover.

## Desired Outcome

1. **Any name finds the session.** A Claude name, a tmux name, an address
   `miadi-tmux://<user>@<host>/<name>` or an id leads `join`, `digest` and `search` to the
   session, or to a list of candidates with their accounts when the name is ambiguous.
2. **Every session names its account.** The binding line records the Unix user. The
   interpreter prints the full address of the session's terminal. For lines written before
   the change, it derives the account from `transcript_path` and says so.
3. **Relations are printed both ways.** `join` and `digest` print `forked_from`,
   `resumed_from`, `steered_by`, `steers` and `handed_over_to`, each with its evidence
   (the binding line, or the prompt number) and how it is known: recorded, parsed or
   inferred. A parent lists its forks.
4. **Episodes come with their evidence.** The production episode is shown as such. Episodes
   from the working directory, the mission, files written under an episode folder,
   addresses in prompts and replies, and the inventory record are listed separately, each
   marked by how it is known.
5. **State and last reply are true.** A call left open before a later reply counts as
   unresolved, not in flight. A session that ended with a turn open is `ended-mid-turn`.
   The last reply is the newest main-thread reply across the Stop and progressive ledgers,
   and the digest says when a turn ended without a Stop record. `digest`, `join` and
   `search` give the same last activity, or name the source of each.
6. **Unreadable is named, not hidden.** When a ledger or transcript belongs to another
   account, the interpreter says which account holds it and that the reader cannot open it.
   It does not try to read it.

## Specification

The data is drawn in `session-hooks-interpretation.erdf.json`. The state the interpreter
prints is the machine `SessionInterpretation` in `session-interpretation.smdf.json`; its
object `reading` is the entity `InterpretedState`. The scenario
`fork-steer-and-read.sqdf.json` replays the 2026-11-14 fork through that machine
(`check_system`: 0 errors, 0 warnings, both paths accepted).

| # | change | owner | finding |
|---|---|---|---|
| S1 | The binding writer adds `user` (`id -un`) to every record | `terminal_binding.sh`, claude/miadi-session-observability (jgwill/miadi-orchestration-kit) | F1 |
| S2 | `join` and `digest` print the account and the address `miadi-tmux://<user>@<host>/<tmux name>`; older lines derive the user from `transcript_path`, marked `derived` | `src/sessions.ts`, `src/digest.ts` | F1, F4 |
| S3 | `forked_from` and `resumed_from` come from `source` and `--resume <id>` (`--fork-session`) in `argv` | `src/sessions.ts` | F2 |
| S4 | `steered_by` and `steers` come from the seat-message prefix `From <seat>, miadi-tmux://… (session <id>)`; `agent-talk` may also record the steer at send time (Q1) | `src/digest.ts`, `scripts/agent-talk.mjs` | F2 |
| S5 | `join`, `digest` and `search --session` accept a Claude name, a tmux name (with `name.former`) or an address; an ambiguous name lists candidates with account and host | `src/cli.ts`, `src/sessions.ts` | F3, F4 |
| S6 | Episode links carry `known_by`: `cwd`, `mission`, `declared` (production), `file_written`, `addressed_in_prompt`, `inventory` | `src/sessions.ts`, `src/digest.ts` | F5 |
| S7 | `tool-in-flight` only for calls opened after the newest main-thread reply; older open calls are `unresolved_tools`; `ended-mid-turn` when a session ends with a turn open | `src/project.ts` | F7 |
| S8 | The last reply is the newest main-thread reply across Stop and progressive ledgers; a progressive reply with no matching Stop is printed with `turn ended without a Stop record` | `src/digest.ts` | F8 |
| S9 | A ledger or transcript owned by another account is printed as `on <host> under <user>, not readable by <reader>` | `src/read.ts`, `src/digest.ts` | F9 |
| S10 | One `last_activity` across commands, or each value with its source | `src/search.ts`, `src/digest.ts` | F10 |

Lines written before S1 stay as they are. The interpreter reads them through S2's
derivation. Nothing is rewritten in the capture.

## Exportation: acceptance

Each check runs on eury against the capture as it stands, with session ids from the
2026-11-14 scenario.

1. `miadi-hooks-interpret join t8-miette-fork1-f24e5523-to-fix1` prints `3452b03e`, the
   address `miadi-tmux://gmusic@eury/t8-miette-fork1-f24e5523-to-fix-phone-2611141423`
   (account `derived`), and `forked_from f24e5523 (recorded)`.
2. `join f24e5523-4aa4-473e-af9c-85dbe0ce0a8f` lists the fork `3452b03e` and
   `steered_by f08783a7 (parsed, prompt 260)`.
3. `join miette` from mia lists two candidates: `mia@eury` (`f08783a7`) and `gmusic@eury`
   (`f24e5523`).
4. `digest f24e5523` does not print `tool-in-flight` with 51 calls. Its last reply is the
   one at `2026-11-17T03:08:33.081Z`, or the digest says why it shows an older one.
5. `digest 3452b03e` names gmusic as the owner of the transcript it cannot read.
6. The episodes of `3452b03e` include 564, 576 and 57 as `addressed_in_prompt`, and
   Episode 103 as `declared` (production).
7. `check_system` on `session-hooks-interpretation.sysdf.json` stays at 0 errors after the
   drawings change with the code.

## Open questions

- **Q1** Should `agent-talk` record a steer when it sends it (a fact), or should the
  interpreter only parse the prefix (an inference)? Both can coexist, with `known_by`.
- **Q2** Does the hook record the Unix user itself, or is `transcript_path` enough? The
  path breaks for agents whose transcript is not under `/home/<user>`.
- **Q3** Should `tide agents list` show the panes of other accounts on the same host when
  the binding line lists them? That decision belongs to tide (`ironsilk/tide`), not to the
  interpreter.
- **Q4** How does a person whose account holds a transcript (Jerry, gmusic) let another
  account's reader see a part of it? This spec only names the owner. Sharing is a consent
  question for the account owner.

## Accountability

The example sessions are Jerry's seats. His words, phone calls and compositions stay in his
account. This specification quotes only session ids, names, and prompts written by
Guillaume and by Mia's seat. The interpreter is asked to name whose account holds a
transcript, never to read across accounts. A relation printed by the interpreter makes the
work traceable to the people and seats who did it, and does not give anyone more access.
