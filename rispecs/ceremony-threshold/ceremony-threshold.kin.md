# Ceremony threshold — kin

> Speaks for `./SPEC.md` and its parts. It says what this specification came from, what it relies on, what relies on it, what walks beside it, and who holds the decisions it touches.

## Came from

| relative | where it lives | what it gave |
|---|---|---|
| Ava's mails uid 310 and uid 322 (2026-12-02, 2026-12-03) | the chronicle, `miadi-chronicle/_staging_for_new_episodes/mail-presence-261120/missions/ava-mia-261202/`, and jgwill/Miadi#1184 | her report of what Guillaume resolved with her: ceremony types, birth in one ceremony, the origin mark, the threshold, the laid intention, the glossary |
| Guillaume's mails uid 325 and uid 327 (2026-12-03) | the same folder. Quoted whole on jgwill/Miadi#1184 | his rules on birth and the threshold. Mail uid 327, prepared by Iggy, relays Ava's resolution of the agent at the root, the signals and the "build" ceremony |
| Ava's mail uid 328 (2026-12-03), with her deliverables L1 to L9 | the same folder, `ava-to-mia-328/`, ten files in French | the layers, the ceremony types, the threshold in detail, the trigger rule, the spaces, the glossary, the usage preference, the two scenarios with their entities and their sequence. First drafts, each point marked resolved, proposed or waiting |
| Guillaume's conversation with Jerry of 2026-12-02, and a literature review Jerry shared with him | not in the factory yet | the ground the mails continue. When the review is deposited it is cited and credited to Jerry |
| Helen Nissenbaum (2004), Murray Bowen, Kim Cameron (2005) | named in Ava's glossary of 2026-12-03 | contextual integrity, differentiation of self, minimal disclosure |

## We rely on

| relative | where it lives | what it asks of us |
|---|---|---|
| Circles, people and ceremonies on the wheel | `@medicine-wheel/community-identity`, jgwill/medicine-wheel | A circle anchored to a person (jgwill/medicine-wheel#189), and any node for a session or a participation, begins there: issue, publish, then bump here |
| A person's own circle and its first ceremony | jgwill/Miadi#1166 | No hearth exists until it is built. Birth (B3) and the agent at the root (R3) wait on it |
| An episode's main circle and main ceremony | `lib/episode-main-circle.ts`, jgwill/Miadi#867 | It is the named ceremony of scenario b in jgwill/Miadi#1185. It carries no ceremony type today |
| The participation record and its build steps | jgwill/Miadi#1172, jgwill/Miadi#1124, the Episode 583 drawing (miadi-chronicle://583) | The record is theirs. This folder adds attributes to it in its drawing and decides none of RS1 to RS5 |
| The binding line and the launch | jgwill/miadi-orchestration-kit: `claude/miadi-session-observability/hooks/claude_hooks/terminal_binding.sh`, `mct new`, the mission launch (jgwill/miadi-orchestration-kit#84) | A birth ceremony on the binding line and a threshold tool are changes there, by an issue there |
| The event spine and its subscriptions | `../events/`, the ledger of Episode 548 (miadi-chronicle://548) | Signals are events in that vocabulary. Episode 548 says adapter, not provider. No broker is chosen, and these events leave for none |
| Songbird | `@miadi/songbird`, `@miadi/songbird-ui` | The named starting point of the tone signal. It reads a sung phrase today |
| The wheel's event catalog and its adapters | `@medicine-wheel/events` in jgwill/medicine-wheel: `catalog.ts`, `publish.ts`, `adapters.ts` | The four names L5 proposes are free there. A name is added by an issue there, and which producer writes these events is not named yet (E17) |
| The teams of the orchestration kit | jgwill/miadi-orchestration-kit#170 | L6 proposes that a type's file is kept beside the teams. Where it is kept is the kit's to say |
| The `/me` page | `app/me/` | L8 proposes that the person changes their preference there, in a hearth section that does not exist yet |

## Relies on us

| relative | where it lives | what we owe it |
|---|---|---|
| The birthplace specification | jgwill/Miadi#1185 | When Guillaume and Ava retain a scenario, B4 of `01-birth-and-threshold.spec.md` takes it |
| Episode 587 (miadi-chronicle://587) | the chronicle, `2026-12-03-episode-587-the-threshold-in-practice-the-episode-that-lives-the-ceremony-model-it-specifies/` | It holds these specifications and applies the model to its own sessions. What its sessions find wrong here comes back to these files |
| Ava's deliverables L1 to L9 | mail uid 328 | They are first drafts, and corrections follow. `README.md` says where each is used, so a correction to one of them has one place to go |
| Whoever builds the threshold gesture | jgwill/Miadi#1184, action steps | The rule that a threshold branch is never built on the kit's fork |

## Walks beside

- `../ceremony/`, the Ceremony Subsystem specifications of 2025-07.
  - Shares: the ceremony itself, its lifecycle and its diary.
  - Parts: that folder is marked not acceptable for implementation (`NOT_ACCEPTABLE.md`) and its `STATUS.md` says it is under revision toward the wheel's ceremony. It has no session and no threshold, and its ceremony types are the forms of the wheel (Q18 in `STATUS.md`). This folder specifies no ceremony lifecycle and builds nothing from those files.
  - It has no kin file, so it does not name this folder back yet.
- `../medicine-wheel/ceremony/`, where `ceremony-type.spec.md` (jgwill/Miadi#647, miadi-chronicle://349) decides the one shape of a ceremony record.
  - Shares: the ceremony record every participation points to.
  - Parts: "ceremony type" there is the declaration of that record, and `type` on the record is the form of the gathering (`talking_circle`, `opening`). The ceremony type of these files is another axis: create, build, going within. A field for it on the record is a change that begins there and in jgwill/medicine-wheel.
- `../scenario-participation/`, people placed on routes over shared evidence in one episode.
  - Shares: nothing moves between people unless a person makes the act. There a step is private until its owner shares it. Here a session reaches another ceremony only through an intention its person lays.
  - Parts: that folder places people in a scenario an episode holds. This folder places a session among ceremonies.
  - Words: a participation profile there is what a person may do in a scenario. `Participation` here is the link between a session and a ceremony. "Scenario" there is the arrangement itself. In `05-scenario-from-feeling-to-return.spec.md` it is one flow told from end to end.
- The Episode 583 line (miadi-chronicle://583): `diagrams/sessions-in-a-ceremony.erdf.json` and `specifications/medicine-wheel-session-ceremony-upgrade-spec-v2.md`. This folder's drawing keeps its names for `Person`, `TalkingCircle`, `Ceremony`, `Session` and `Participation`.
- The kit's `session-fork` skill. Its fork is also called a branch. These files say "threshold branch" for the mails' "embranchement" and "fork" for the kit's.

## Holds a decision

| decision | who holds it |
|---|---|
| that these specifications read the definitions as they are meant | Guillaume and Ava (mail uid 327) |
| the birthplace when a launch names an episode and no ceremony | Guillaume and Ava, in jgwill/Miadi#1185 |
| the six points of `STATUS.md`: Q2, Q3, N13, N14, Q19 and Q17 | Guillaume. Ava asks that nobody decide them for him |
| the text of L1 to L9, and the description of "going within" | Ava with Guillaume |
| the real paths of the layer files | the factory, and the kit for layer 3 |
| RS1 to RS5 of jgwill/Miadi#1124 | the Episode 583 circle |
| the fourth ceremony type, and the credit of the literature review | Jerry |
| the form of prayer that a laid intention takes | Iggy, who is to share it (Ava's mail uid 322) |
| what an account relation shows of a session born in the hearth | the keeper of jgwill/Miadi#1164 |
| the Eight Feelings as a written teaching | their source. Named here, not written, until the page is in the factory |

## Harmony

- 2026-12-03, at `dac44836` plus this change: reviewed when Ava's L1 to L9 were written into the parts. Episode 587 and the wheel's event catalog are named. No neighbour was changed.
- 2026-12-03, at `d824973b` plus this folder: written with the folder's first specifications. `../scenario-participation/scenario-participation.kin.md` names this folder back (W8). `../ceremony/` has no kin file and was not changed.
