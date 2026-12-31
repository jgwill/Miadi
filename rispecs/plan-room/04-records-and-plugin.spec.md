# 04 · The records, and the plugin's side

> Built in jgwill/miadi-orchestration-kit, `claude/miette-plan-insight/` (jgwill/miadi-orchestration-kit#417). `hermes-agent/miette-plan-insight` runs the same scripts, so both agents get it.

## The seat's folder

`~/.local/state/miadi-miette-plan-insight/<planning session>/`, as today, with two additions:

| file or field | written by | holds |
|---|---|---|
| `seat.json` → `plans_dir` | the plugin, when it opens the seat and when it files | the absolute path of the `plans/` folder for this session (F6) |
| `insight-<stamp>.json` | the plugin, when it files | `reading` from `plan-insight-register --dry-run --json`: title, recommendation, reason, changes, `of_sha256`. Also copied to `plans/miette_reading.json` |

The Markdown stays the reading (K1). The JSON serves readers that have no parser. When the installed command gives no `reading`, no JSON is written and filing succeeds as before.

## A reading that cannot be read is caught at filing

After `file` keeps a reading, it says what was read in it: "read: revise, 5 changes (V1, V2, V3, V4, V5)". When it finds no recommendation, or `revise` with no change, it says so and names the shape to use. Miette corrects it in the same turn, before a person meets it.

The skill gives one shape for new readings: a line `**Recommendation: revise.** <reason>`, then `## Recommendation` holding one `### V1. <title>` heading per change. The older shapes stay readable.

## The answer line

`plans/miette_answers.jsonl` in `plans_dir`, one JSON object per line, appended by the host after the answer was pressed.

| field | value |
|---|---|
| `v` | `1` |
| `at` | ISO time |
| `by` | `{ name, person_id }`, or `null` when the request carried a writer token and no person |
| `plan`, `reading` | the file names of the versions answered. `reading` is `null` when none was filed |
| `act` | `change`, `approve_each` or `approve_all` |
| `changes` | `[{ code, choice: "take" | "leave" | null, note }]`, one per change of that reading, in her order |
| `words` | the person's own words, as written |
| `text` | the line that was sent, or `null` for an approval |
| `modality` | `text` |

The line says what was asked (`code`), what was answered (`choice`, `note`), by whom, when and by what means, so that the loop of jgwill/binscripts#153 can use the same file (H1).

The agent already has the answer when the line is written, so a disk that refuses the line does not make it unsent. The page says that it was not kept.

## The request

`POST /api/plans/<id>/answer` with `{ expect, option, reading, changes, words, text }`. `reading` is the version the person saw. The host reads the room, refuses with `changed` when the reading or the fingerprint differs (K3), composes the text from `changes` and `words`, refuses with `changed` when it is not `text` (K2), then calls `answerDialog`. The gate is the one of `/api/tide/steer`, settled before the body is read.

## What wakes Miette

`listen` also watches `miette_answers.jsonl`. A line newer than `heard_answer` in `seat.json` ends the wait:

```
MIETTE WAKE · Guillaume answered the plan of <planning session>
asked for: V1, V2, V3, V5
left out: V4 ("not now")
undecided: none
their words: …
```

- Her turn on it: she re-arms and says one line. She files nothing until the next version.
- Her turn on the next version: she says, for each change the person took, whether the new plan holds it. She does not ask again for a change they left out, unless the new plan gives a reason, which she names.
- After an approval she re-arms nothing: the plan is decided.

An answer given in the terminal leaves no line. She then learns of it from the next version, as today.

## The page's address

`miette-plan-insight` prints where the plan can be answered when it opens a seat, and Miette gives the same address in her report: `<MIADI_PUBLIC_URL>/plans/<planning session>`. With the variable unset, nothing is printed. The address is printed only once `/plans` is served there.
