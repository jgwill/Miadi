# @miadi/plan-ui

The page where a person meets a plan an agent proposes: the plan beside a second agent's reading of it, each change she asks for to take, leave out or write on, the answer shown whole before it is sent, what she can be asked to do, and a conversation with her. React over `@miadi/plan-insight/reading`.

```tsx
import "@miadi/plan-ui/styles.css"
import { httpPlanRoomTransport, PlanListView, PlanRoomView } from "@miadi/plan-ui"

const transport = httpPlanRoomTransport({ plans: "/api/plans", tide: "/api/tide" })
const host = { hrefs: { list: "/plans", room: (id: string) => `/plans/${id}` } }

<PlanListView transport={transport} host={host} />
<PlanRoomView id={id} transport={transport} host={host} />
```

## What a person does here

1. **Reads.** The plan and the reading stand side by side on a wide screen. On a phone the plan is folded and one press away.
2. **Decides each change.** `V1`, `V2`… are rows to take, leave out, write a note on, or ask about. A draft stays through a reload. When she files again, a choice stays only where the change still reads the same.
3. **Answers.** The exact line is shown before it is sent. With a plan dialog open at the agent, it is pressed there. With none open, she can take it to the agent.
4. **Approves**, by one of the dialog's own options, shown with what each allows. Only a person does this.
5. **Asks her to act.** The acts she offers in her reading, `M1`, `M2`…, each shown with what it does before she is asked. Her report comes back in its row.
6. **Talks with her**, in her own session.

What was sent stays on the page with what each code named at the time.

## The transport

`PlanRoomTransport` is where the views read and write. What a host leaves out is not offered on the page.

| method | does |
|---|---|
| `list()`, `room(id)` | read the plans, and one plan with its reading, answers and requests |
| `episodes(id)` | the episodes a reading belongs to |
| `answer(id, request)` | press the person's answer in the agent's dialog |
| `ask(id, request)` | keep a request for her: an act she offered, or an answer to carry |
| `conversation(seat)`, `say(seat, words)` | read her session, and write to it |

`httpPlanRoomTransport({ plans, tide?, denied?, fetch? })` speaks to HTTP doors: `GET <plans>`, `GET <plans>/<id>`, `POST <plans>/<id>/answer` and `POST <plans>/<id>/acts`. `openPlanRooms` of `@miadi/plan-insight/rooms` is the server side of those four. A refusal carries `{ error, code }`, and the page shows the sentence as it is.

## What a host gives

`PlanUiHost`, every part optional: `renderMarkdown`, `renderLink` (a client router's link), `renderSeat` (a session that does not run, with a way to reopen it), `hrefs` (`list`, `room`, `episode`, `seat`, `audio`) and `storage` for drafts. A link with no address is not drawn.

`TalkPanel`, `ActsPanel`, `usePlanRoom`, `useAnswerDraft` and `useAsk` are exported for a host that composes its own page.

## Styling

One stylesheet, classes prefixed `plan-ui-`. Every colour and face is a custom property: `--plan-ui-text`, `--plan-ui-dim`, `--plan-ui-faint`, `--plan-ui-accent`, `--plan-ui-panel`, `--plan-ui-row`, `--plan-ui-font`, `--plan-ui-mono`, `--plan-ui-scheme` and the others in `src/tokens.ts`. The defaults are a dark ground with a gold accent. A host that sets others measures its own contrast.

Peers: `react` and `react-dom` 18 or later, `lucide-react` 0.400 or later.

MIT
