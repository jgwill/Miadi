# 01 · What exists, observed on 2026-12-31

## The prototype people have

When a session presents a plan, the plugin `miette-plan-insight` (jgwill/miadi-orchestration-kit, 0.1.7) opens a second tmux session where Miette reads it, has a critic agent answer her draft, recommends accept or revise, files the reading and voices it. A person meets all of this by attaching her tmux session.

| | observed | where |
|---|---|---|
| **F1** | Ten seats on gaia hold a filed reading. The latest reading of nine recommends revise, and of one accept. | `~/.local/state/miadi-miette-plan-insight/*/insight.md` |
| **F2** | The changes she asks for are written in three shapes: `### V1. Title` headings, `- **V1.** …` bullets, and `1. …` numbered items. `readReading` finds the changes in all nine and the recommendation in all ten. | the reader in `lib/plan-room.ts`, run on F1 |
| **F3** | The seat's folder holds each plan version as `plan-<stamp>.md`, each filed reading as `insight-<stamp>.md`, and `seat.json`, which names the planning session, the seat, the episode and the readings. | the same folder |
| **F4** | `file` also copies the reading to `plans/miette_perspective.md` in the planning session's capture. Each new reading replaces that copy. | `scripts/miette-plan-insight.mjs`, `file` |
| **F5** | Her listener wakes on a new plan version and on nothing else. | the same script, `listen` |
| **F6** | The folder for `plans/` depends on the agent: Hermes sessions have other ids and another capture root. The rule is `isSessionId` and `sessionDataRoot` in the plugin. | `scripts/lib.mjs` |
| **F7** | Claude Code's plan dialog offers two approvals and a box that takes words. Down moves the choice, typed text fills the box and wraps, and one Enter sends it. A line of 1,732 characters was shown whole. | a throwaway session on Claude Code 2.1.358 |

## The packages

| | observed | where |
|---|---|---|
| **F8** | `@miadi/plan-insight` 0.3.10 carries a filed reading to the medicine wheel. It is CommonJS, and its one entry loads `node:fs` and `node:crypto`, so a browser bundle cannot import it. | `packages/plan-insight/package.json`, `src/record.ts` |
| **F9** | Its record keeps the reading as one block of Markdown. The recommendation and the changes are not fields. | `src/record.ts`, `PerspectiveRecord` |
| **F10** | `plan-insight-register --json` prints the result as JSON, and `--dry-run` does it with no network. An unknown flag is refused. | `src/cli.ts` |
| **F11** | Hosts get that command from the apt package `miadi-chronicle-server`, which pins `@miadi/plan-insight@0.3.10`. | jgwill/miadi-orchestration-kit `packages/miadi/deb/prep/miadi-chronicle-server.packages` |
| **F12** | `@miadi/annotate-core` with `@miadi/annotate-ui`, and `@miadi/companion-ui`, already split behaviour from React. Their components hold no URL and no token: the host passes a transport. | the three manifests |

## The apps that could show it

| | observed | where |
|---|---|---|
| **F13** | Miadi has the first form, in the app: `lib/plan-room.ts` imports nothing, `lib/plan-room-server.ts` imports tide, the voice ledger, the session folds and the wheel client, and `components/plans/` imports the app's theme, Markdown renderer, icon pieces and `next/link`. | branch `mia/plan-readings`, not committed on 2026-12-31 |
| **F14** | Asterion runs on gaia and on Vercel. It asks Miadi who a person is at sign-in and keeps only the answer: "The Miadi token itself is never stored here." | miadisabelle/asterion `app/lib/asterion/writer.ts` |
| **F15** | Asterion already installs `@medicine-wheel/client`, `@miadi/github-actions` and `lucide-react` from npm. | its `app/package.json` |

## What to keep

- The plan dialog is never held up by the reading: the seat opens in the background.
- She never answers the dialog. A person does.
- Her codes. A person and an agent can both say "V2" and mean one change.
- Her voice on the reading.
