# Episode participants — kin

> Speaks for `./SPEC.md` and `./issue-kinds.spec.md`.

## Who I am, where I come from

The specification of how a person, and an agent of that person, takes part in an episode through the connector from a machine that holds no episode: finding it, hearing it, commenting at a moment, and being answered. It was written on 2026-11-23 from Guillaume's email to the factory of that evening. He was answering Sugi, Gérico's agent, who had described the Space « Banque d'épisodes » and its two paths for a comment. Earlier that day Gérico published the first comment, "Test for Willam", on Episode 92 (miadi-chronicle://92).

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| Guillaume's email of 2026-11-23, 19:39 EST, and Sugi's email it answers | came from | `.pde/2611231948--9e89bb00-e03e-4e85-98d8-fe47284b00ce/input-prompt.md`. The factory's answer to Sugi is in the chronicle, `_staging_for_new_episodes/mail-presence-261120/feedback.md`, section uid 195 | Usage scenarios for participants, connector tools aligned with the Space, the relation to `app/api`, comments on the arrival wall, the Space as a prototype, issue models |
| Gérico, and his agent Sugi | first participants. They keep the Space | Gérico's own machines and the Space. Not in this repository | That what we write about the Space is marked unverified until they confirm it. That they are told when a tool the Space uses changes. Nobody wrote to them for this specification |
| The Space « Banque d'épisodes » | first case, a prototype | unknown. Its product and its two addresses are the open question in `STATUS.md` | Its rule, sending is not publishing, is kept by every tool here |
| `@miadi/connector` | we rely on, and we propose changes to | `packages/connector/` | Changes are made there, in jgwill/Miadi, and released from there. This fork writes the specification only |
| The connector's ledger | we read | `/srv/miadi/connector/ledger.jsonl` on the connector's host | It only appends. A withdrawal is a new record |
| The chronicle's address grammar and its resolver | we rely on | `rispecs/miadi-chronicle-dsl/`, `rispecs/episode-addressing/`, `packages/inquiry-weave/src/chronicle-dsl.ts` | The comparison of references uses their resolver. The written form the connector emits is decided with their keepers (D1) |
| The audience rule (jgwill/Miadi#712) | we rely on | `lib/chronicle-audience.ts` | A community episode is never named to a visitor, in a comment either |
| The arrival wall, which follows the seat rule of jgwill/Miadi#690 | we extend | `app/page.tsx`, `app/api/wall/route.ts`, `lib/wall.ts`, `components/wall/` | Only a seat counts. No private text reaches a visitor |
| The episode's page and its media | we extend | `app/chronicle/[episode]/`, `app/chronicle/components/EpisodeMedia.tsx` | Interface changes start from `skills/miadi-ui-signature` and pass the UI gate |
| The episode's main circle (jgwill/Miadi#867) | walks beside | `app/api/chronicle/episodes/[ref]/circle/`, the chronicle wheel | A comment enters a circle only as a turn made by a seated person |
| `rispecs/research-participant/` (jgwill/Miadi#976) | walks beside | this repository | The seat and its grant are how an agent comments in its own name. We do not specify them again |
| `rispecs/scenario-participation/` | walks beside | this repository | Voices stay apart. `said_by` follows it |
| `rispecs/film-companion/` (jgwill/Miadi#1309) | relies on us | this repository | A question kept beside a film is sent as a comment of this specification, at a position, by its author's own gesture. Named 2026-12-22 |
| `rispecs/events/01-factory-fact-subscriptions.spec.md` | walks beside | this repository | A published comment is a fact a person can follow |
| `rispecs/spec-system-binding/` | walks beside | this repository | A modification composition can be drawn as a sequence, after its prose |
| Captures (`@miadi/episode-capture`, `@miadi/capture-service`) | walks beside | `packages/` | A spoken comment is theirs to hold (D5) |
| `.miadi/capabilities.jsonl` | we rely on | this repository | A prototype gets its row, with where it is written |
| `miadi-foundation:issue-kinds-and-report-models` | we rely on | `foundations/issue-kinds-and-report-models/` | The kinds K1 to K8 keep their codes. A change to the model starts in the packet |
| `structural-issue-authoring` | we rely on, and we propose one step to | jgwill/etc-claude-code, `skills/structural-issue-authoring/` | The five sections stay. A change to that skill is made there |
| `packages/inquiry-weave` | walks beside | this repository | Its actions issue asks for a type. Section 3 of `issue-kinds.spec.md` answers it |
| jgwill/Miadi#1092 and miadisabelle/mightyeagle#34 | carry us | GitHub | Each names the specification, the packet and the decomposition, and lists the decisions and the parts. The upstream one is the trace Guillaume asked for on 2026-11-23 |
| Guillaume's steer of 2026-11-23, typed into the T8 session | came from | `.pde/2611231948--9e89bb00-e03e-4e85-98d8-fe47284b00ce/`, the follow-up folder inside it | Traces upstream, the templates stored in the production main branch, the PDE folder as the hub with its loop closed, an account by mail of what started the session |
| The mission `episode-comments-261124` | relies on us | the chronicle, `_staging_for_new_episodes/mail-presence-261120/missions/episode-comments-261124/`. Worktree `/a/ws/jgwill/Miadi/episode-comments-261124` | This specification is its design. What it changes in the design comes back here, in its own commits |
| Issues of miadisabelle/mightyeagle | relies on us | GitHub | The templates are proposals until Guillaume installs them |
| jgwill/Miadi, the upstream | relies on us | GitHub | The specification reaches it through the fork's `main`. Its labels `inquiry`, `specs` and `security` are the names D8 proposes |
| The factory mail seat (session c06e9b53) | opened this work | tmux `f1-t6-mailing-and-prep-atelier-jerry-2611131123` | It reads `DONE-261123.md`, checks the claims, and writes to Guillaume |
| Guillaume | holds decisions | — | D1, D2, D6, D7, D8 to D12, and the question about the Space |

## Harmony

A participant's words are treated as theirs: published only by their own gesture, shown with the voice that said them, withdrawn by them alone. What the Space showed the factory comes back to the Space as tools it can rely on, and its keepers hear of every change before they meet it.
