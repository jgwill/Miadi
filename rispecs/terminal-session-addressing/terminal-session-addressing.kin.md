# Terminal Session Addressing — Relational Position

> Companion to `terminal-session-addressing.spec.md`. It records where this specification
> sits: what it came from, what it relies on, what relies on it, what walks beside it, and
> who holds its open decisions.

## Came from

| relative | where | what it gave |
|---|---|---|
| Guillaume's commit line | jgwill/Miadi e7db5c7f | the first address, written as a citation |
| jgwill/Miadi#968, jgwill/miadi-orchestration-kit#139 | GitHub | the grammar, doors and click that exist |
| Resource Addressing & Terminal Hypermedia | `foundations/resource-addressing-and-terminal-hypermedia/`, held by miadi-chronicle://557 | RFC 7595 §3, and the name versus location distinction |

## Relies on

| relative | where | what for |
|---|---|---|
| the address layer | `packages/inquiry-weave/src/tmux-dsl.ts` | parse, cite, extract |
| the renderer | `packages/reference-ui` | chips and cards |
| the doors | `app/api/chronicle/{open,resolve}/route.ts`, `lib/tmux-info.ts` | who is sent where |
| the cockpit | `app/tide`, `rispecs/tide-runtime/` | the session itself, behind its own door |
| the binding line | `/src/_sessiondata/data/terminal_bindings.jsonl` | which agent session ran under a name, and when (S2) |
| the terminal package | jgwill/miadi-orchestration-kit `packages/miadi/deb/miadi-terminal` | the click |

## Relied on by

| relative | what for |
|---|---|
| jgwill/Miadi#961 | a review leading back to the sessions that produced it |
| commit messages, reviews, circle turns | citing where work came from |

## Walks beside

| relative | where | relation |
|---|---|---|
| Episode Addressing | `rispecs/episode-addressing/` | the same act for an episode |
| the chronicle DSL | `rispecs/miadi-chronicle-dsl/SPEC.md` §13, §14 | the scheme family this joins |
| the event spine | `rispecs/events/` | where a mention becomes an event (S5) |
| `session:<uuid>` | connector refs, jgwill/Miadi#961 | names the agent session, which this address does not |
| Eury cockpit | miadi-chronicle://314 | a voice finding the session that spoke it |

## Holds a decision

| decision | who holds it |
|---|---|
| D1 to D3, decided 2026-11-07 | Guillaume, in miadi-ceremony://d52b9c16-34d2-4c20-99d7-6c5120bb680d (circle miadi-circle://circle:1794096289997:g8uo56) |
| Q4b, a public commit's citation | open in the same ceremony |
