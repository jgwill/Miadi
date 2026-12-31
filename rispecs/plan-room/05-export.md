# 05 · The work, in order

For the agent that holds branch `mia/plan-readings`. The code of F13 is the start: most steps move a file.

## Miadi (jgwill/Miadi#1512)

| step | from | to | proved by |
|---|---|---|---|
| **A1** | `lib/plan-room.ts`, its test | `packages/plan-insight/src/reading.ts`, entry `./reading` | the nine tests pass there. A test bundles the entry for a browser, or walks its imports, and finds no `node:` module |
| **A2** | `answerDialog`, `dialogFingerprint`, `AnswerRefused` in `lib/plan-room-server.ts` | `src/answer.ts`, entry `./answer` | tests with a scripted screen: each refusal code, one Enter on success, none on refusal |
| **A3** | the folder readers of the same file | `src/rooms.ts`, entry `./rooms`. The app keeps a short file that supplies `live` | tests on a temporary folder: a path that leaves the folder, a missing file, `plans_dir` present and absent |
| **A4** | `reading.path` naming `plans/miette_perspective.md` | the version's own `insight-<stamp>.md` | a test that files a second reading and finds the first answer's path unchanged |
| **A5** | the answer body `{ expect, option, text }` and `SentAnswer` | the request and the line of part 04 | route tests: another reading, another text and another plan each answer 409 and type nothing |
| **A6** | `components/plans/*` | `packages/plan-ui/src/`, with the transport and the renderers of part 03 | no import of `@/` or `next/` in the package. A test renders `ReadingCard` and `ChangeList` with no transport |
| **A7** | `app/plans/*` | the same pages, over `@miadi/plan-ui`, with Miadi's Markdown, links and `OpenInTide` | type-check, build, the site-map test |
| **A8** | | | a plan in a throwaway session answered from the page at 1280 and at 400 px. Then the critic and the UI gate, naming the package's files with `--files` |
| **A9** | | `@miadi/plan-insight` 0.4.0, then `@miadi/plan-ui` 0.1.0 on npm (`pnpm publish`), then :3335 | `verify-published-deps.mjs`, both installed in an empty project, `/plans` answering on :3335 |
| **A10** | | the package index of `packages/AGENTS.md`, both READMEs, `.miadi/capabilities.jsonl` with this folder as specification, `STATUS.md` | `mw-repomap capabilities show` |

A1 to A3 come before A6, because the components import the first. A4 and A5 can be made in the files where they stand and moved with them.

A plan that waits in a real session belongs to the person who asked for it. No step types into one. A8 uses a throwaway session.

## The kit (jgwill/miadi-orchestration-kit#417)

| step | what | proved by |
|---|---|---|
| **B1** | `plans_dir` in `seat.json` | the script tests, for a Claude and a Hermes id |
| **B2** | `file` reports what was read, writes the JSON when the command gives it | a stand-in command with and without `reading` |
| **B3** | `listen` wakes on an answer line | a test that appends a line, and one that finds an old line and keeps waiting |
| **B4** | the skill: the shape of a reading, the turn on an answer, the next version | a real plan answered from the page and its next reading |
| **B5** | the page's address in the seat notice and in her report | the script tests |
| **B6** | `miadi-chronicle-server` pins `@miadi/plan-insight@0.4.0`, the plugin's version, README and capability rows | the package installed on gaia prints `reading` |

B1, B3 and B4 need nothing from the packages. B2 is safe before 0.4.0 reaches a host. B5 waits for A9 and B6 follows it.

## Not in this work

Asterion's own page, the mission room's use of the parts, fields on the wheel's record (H2) and any change in jgwill/binscripts (H1). Each starts from `SPEC.md`, *Who uses which parts*.
