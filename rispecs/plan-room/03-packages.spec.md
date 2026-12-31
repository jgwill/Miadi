# 03 · The packages

> Data: [`plan-room.erdf.json`](./plan-room.erdf.json). Rules K1 to K9: [`SPEC.md`](./SPEC.md).

## `@miadi/plan-insight` 0.4.0

Three entries are added. The present entry, its exports and its command keep working as they are.

### `./reading`

Loads in a browser: no Node module, and nothing from the package's main entry (F8).

- `readReading(markdown)` → `{ title, recommendation: "accept" | "revise" | null, reason, changes: [{ code, title, body }], withdrawn, acts: [{ code, title, body }] }`. It reads the three shapes of F2. A risk she lists is never returned as a change. `acts` are what she offers to do herself, `M1`…, under `## What I can do`.
- `planTitle(markdown)`, `planPlaces(markdown)`, `placesOf(change, places)`: the plan's own codes, and which of them a change names.
- `parsePlanDialog(screen)` → the options with their kind (`change`, `approve_each`, `approve_all`), the selected one, the words already typed, the plan file. `null` when no dialog is open.
- `composeAnswer(answer, reading)` → the answer as one line. It names the taken changes, the ones left out, each note, the undecided ones (K4) and the person's words, and cites the reading by path.
- `boxHolds(typed, sent)`: whether the dialog shows the words that were typed.
- `actText(act, words)`: the request the person reads before she is asked. `readActs(jsonl)`: the requests with what became of each, folded from the lines of `miette_acts.jsonl`.
- Every type of the data drawing: `RoomLine`, `PlanRoom`, `PlanReading`, `PlanDialog`, `AnswerRequest`, `SentAnswer`, `ActRequest`, `ActAsk`, `AskedAct`.

### `./rooms`

`openPlanRooms({ seatsRoot, captureRoot, live })` → `{ list(), read(id), panes(id), answer(id, input, deps), ask(id, input) }`.

- `answer` checks the request against the room, presses it with `./answer` and keeps the line. `ask` keeps a request for her and says whether her listener runs. It refuses an act her reading does not offer, a text that is not the one the person read, and an answer to carry while a plan dialog is open (K7).

- `live` is what the host knows and the folder does not: `panes()`, `screen(pane)`, `sessionIdOf(name, at)`, `voiceOf(seat, since)`. Without `live`, rooms are read with no pane, no dialog and no voice.
- An id is one path segment. A file that `seat.json` names is read only from the seat's own folder.
- A tmux name is used again by the next session. It belongs to the room that holds the latest plan presented under it, and an older room reaches no pane. `at` in `sessionIdOf` is when the plan or the reading was made, so a closed seat resolves to the session that ran then.
- `planner.doing` and `seat.doing` say what the agent does, read from its own screen: `works`, `asks` (it stopped on a question that is not the plan's), or `null` when the screen shows neither. `RoomLine.planner_doing` says it in the list. `plan.files` names the file of each version, so an answer can say which version it answered.
- `plans/` is found from `seat.json`'s `plans_dir` (part 04), so the rule of F6 stays in the plugin. It is used only when it lies under the capture root or in the seat's own folder. When the field is absent, the rule for Claude Code sessions applies.
- `read` gives the reading with `file` and `path` naming its own version, `insight-<stamp>.md` in the seat's folder. The answer cites that path. The copy in `plans/` is replaced by the next reading (F4), and the agent may open it after that.

### `./answer`

- `dialogFingerprint(dialog, plan)`: what the person was shown, as a short digest.
- `answerDialog({ pane, plan, expect, option, text }, deps)`, with `deps` = `{ screen, key, type, wait }`. It reads the screen, compares the fingerprint (K3), refuses when words are already typed, moves to the option, types, reads the words back, and presses Enter once (K5). It returns `{ kind, closed }`.
- `AnswerRefused` carries a sentence for the person, a status and a code: `no_dialog`, `changed`, `typed`, `no_choice`, `words`, `not_moved`, `not_shown`.

### The command

The JSON that `plan-insight-register` prints gains `reading`, the result of `readReading` with `of_sha256`, the digest of the Markdown. There is no new flag, because an installed older version refuses an unknown one (F10). A caller that finds no `reading` in the JSON is talking to an older version.

## `@miadi/plan-ui` 0.1.0

React components over `@miadi/plan-insight/reading`. ESM, with `react`, `react-dom` and `lucide-react` as peers, as in `@miadi/pde-ui`. Its shape follows `@miadi/annotate-ui` and `@miadi/companion-ui`: data and a transport in, intent out.

### Transport

```ts
interface PlanRoomTransport {
  list?(): Promise<RoomLine[]>
  room(id: string): Promise<PlanRoom>
  episodes?(id: string): Promise<{ path: string; number?: number }[]>
  answer?(id: string, request: AnswerRequest): Promise<{ kind: DialogKind; closed: boolean; recorded: boolean }>
  ask?(id: string, request: ActAsk): Promise<{ asked: AskedAct; heard: boolean }>
  conversation?(seat: SeatPlace): Promise<{ busy: boolean; entries: TalkEntry[] }>
  say?(seat: SeatPlace, words: string): Promise<void>
}
```

A refusal is a thrown `PlanRoomError` with the host's sentence and code. `httpPlanRoomTransport({ plans, tide, fetch? })` speaks to Miadi's doors: `plans` is the base of `/api/plans`, `tide` the base of `/api/tide` for the conversation. Without `tide` it offers no conversation.

### What the host passes besides

| prop | for | default |
|---|---|---|
| `renderMarkdown(markdown, { idPrefix })` | the plan and the reading | the text, with its line breaks |
| `renderSeat(place, who)` | reopening a seat that does not run (`OpenInTide` in Miadi) | a line saying the seat is closed |
| `hrefs`: `list`, `room(id)`, `episode(e)`, `seat(place)`, `audio(key)` | links | the link is not drawn |
| `renderLink` | a client router's link | `<a>` |
| `storage` | keeping a draft through a reload | `localStorage`, and memory when it is refused |

### Components

- **`PlanListView`** Rows, first the plans that wait and those whose agent stopped on another question. Each row: state glyph, title, recommendation, number of changes, when.
- **`PlanRoomView`** The page. Two columns from 1080 px, the plan beside the rest. One below that, the plan folded between the changes and the answer. **Behavior:** reads the room every 6 seconds while the page is visible, and the episodes once per reading.
  - *The state line*: what the agent does now, in words and a glyph. It says that the agent works only when the agent is seen working. The act that serves the state is beside it with words and in gold: "Answer it" while a plan waits, "Open its session" while the agent asks something else.
  - *The reading*: the recommendation as a glyph and words, her reason, the player of her voice when there is one, a note when she read an earlier version, and a row per change to take, leave out, write on or ask about. Open, a row shows her words and buttons to the parts of the plan it names. With no answer awaited it is a list to read.
  - *The answer*: the person's words, the text that will be sent, the confirm, the dialog's own approvals with K6, and what was sent before, with the version it answered and what each code named at the time. The approvals come first when Miette accepts, her changes when she asks for some. With no dialog open at the agent, the same answer can be given to Miette to take there.
- **`ActsPanel`** What she offers to do, each unfolded before she is asked, and what was asked of her with its state (`asked`, `taken`, `done`, `not_done`) and her report. She is written to when her listener does not run.
- **`TalkPanel`** The last thing she said in each turn, and a box. The lines the page and the seat's start wrote to her are not shown as the person's. "Ask Miette about V2" fills the box with the code and title.
- **`usePlanRoom`**, **`useAnswerDraft`** and **`useAsk`** for a host that lays the parts out itself. A draft is kept per plan. When Miette files again while the person decides, a choice stays only where the change reads the same, and the page names the ones that are open again.

### Styling

`@miadi/plan-ui/styles.css` holds every rule, under classes that start with `plan-ui-`. Colours and fonts are custom properties (`--plan-ui-panel`, `--plan-ui-card`, `--plan-ui-border`, `--plan-ui-text`, `--plan-ui-dim`, `--plan-ui-accent`, `--plan-ui-warn`, `--plan-ui-live`, `--plan-ui-font`, `--plan-ui-mono`, `--plan-ui-scheme`), whose defaults are Miadi's (`app/chronicle/lib/theme.ts`). No class of the app and no Tailwind class is used. The rest follows the skill `miadi-ui-signature`: an icon for each action, a glyph for each state, 34 px targets, no overflow at 400 px, still under reduced motion.

The icon button, word button, unfold and field came into the package from `components/research/pieces.tsx`, only the ones it uses. The app keeps its own. When a third package needs them they get a package of their own.
