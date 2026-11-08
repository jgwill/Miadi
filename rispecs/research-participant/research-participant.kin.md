# Research Participant — kin

## Came from

- The Perplexity thread of 2026-11-08, where Guillaume asked an external assistant to define its own participation. Its brief is carried in `foundations/external-research-contributor/` (jgwill/Miadi#975).
- Guillaume's question on the same day: whether a service-level user should hold this responsibility, under a name that survives a change of provider.

## We rely on

| relative | where it lives | what it asks of us |
|---|---|---|
| Roles, people, credentials, `being` | `@medicine-wheel/community-identity`, jgwill/medicine-wheel | A change to the role list or the credential shape goes there first, issue then publish then bump. This work is shaped to need neither in its first milestone |
| The chronicle wheel | ilex, through `MIADI_CHRONICLE_MW_URL` | Seats are people on it. An outage means a seat's writes fail closed |
| The tracing layer | `@miadi/tracing` in jgwill/Miadi | Instrumentation goes through it, and its vocabulary comes from `foundations/tracing-provider-vocabulary` |
| The MCP authorization specification | modelcontextprotocol.io | Token audience rules apply. Dynamic registration is deprecated there, so watch it |

## Relies on us

| relative | where it lives | what we owe it |
|---|---|---|
| Any client profile, the first being `perplexity-research` | this specification | A stable contract, so a client changes without the seat changing |
| The local agent that retrieves a delivery | the main system | A receipt it can verify |
| Connections made by people through `@miadi/connector` | `packages/connector` | Their tools and reach do not change in this work |

## Walks beside

- The Miadi Factory seat (jgwill/Miadi#867): the same kind of seat, for the Factory's own acts. It holds no token of its own, and this seat does.
- The steering contract (`packages/connector/STEERING.md`): the same separation of who owns what. Steering stays outside this profile.
- The foundation-read permission (jgwill/Miadi#905): the precedent for a door opened by a permission without an API tier.
- `foundations/bounded-contexts-and-integration-contracts`: the contract-and-projection pattern.

## Holds a decision

- Guillaume: who answers for the seat, when it goes live, which inquiries form its first audience, and whether it connects at all.
- Guillaume: whether the opening dictation in the packet's conversation may be published with `@miadi/foundations`.
- The people in an inquiry: how their words are represented. A grant does not decide that.
