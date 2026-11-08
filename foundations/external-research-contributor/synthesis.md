# Synthesis

## What is offered

The brief's capability map holds without naming anyone. This is the abstraction, and any assistant is described by which of these it can do.

| offering | what the participant does | what stays with Miadi |
|---|---|---|
| Orient | finds the inquiry, what is being questioned, what was already explored, whose decisions matter | what is shown, its freshness, what was left out and how much |
| Converse | contributes in ordinary exchange, with no report required | that a single observation counts |
| Investigate | brings in outside research (web, academic, repository) | that this is client-reported, since the platform cannot see it |
| Contribute | adds findings, questions, corrections and branches as they arise | attribution, claim category, and the relation of a revision to the original |
| Deliver | hands over text and files with their sources and limits | durable storage, hash, and a receipt |
| Continue | leaves a next step another session can pick up | resumption from platform state, never from a model's memory |

A client profile declares which offerings a client has, how it connects, and what the platform can observe of it. Those details are the only provider-specific facts in the system.

## Findings

Against the source at `0c1764e0`.

### F1. A seat held by software already exists

A person node can be `being: agent`, the role list includes `integration_ai`, and the Miadi Factory is such a seat (jgwill/medicine-wheel#152, jgwill/Miadi#867). The brief did not know this and treats an agent role as something to validate. The new thing is a bounded seat that holds its own credential, which the Factory seat by design does not.

### F2. A credential cannot be bounded

A token is a labelled, revocable record for a person. It has no audience, expiry or client binding.

### F3. The API tier is global

`integration_ai` carries `read_public_api`, which is the read tier. Nothing bounds that tier to "designated inquiries". Some doors keep their own rules (episode files apply Miadi's audience and room rules, the research shelf applies its owner rule), and there is no general way to say which inquiries a credential may read. A permission-only door exists as precedent (`chronicle_foundations_read`, jgwill/Miadi#905).

### F4. Discovery is flat

The connector registers the same 50 tools for every connection and refuses at call time. The server states this as a rule. It also builds one server per request, with the signed-in person known, so discovery can follow the person without a new transport. This is the flat plugin Guillaume did not want.

### F5. The most consequential write is reachable with the lowest tier

With the read tier and the contribute scope, `save_research` opens an issue, commits and pushes. The other contribution tools only append to the connector's ledger. The brief is right to separate staging from those effects.

### F6. The person token does double duty

After an OAuth sign-in the client holds only connector tokens, and the connector keeps the person's Miadi token to call Miadi. In the direct path, which is what an API-key connection would use, the Miadi token itself is the credential at `/mcp`. Either way a seat's token is a Miadi credential, and whoever holds it can open Miadi's API directly at its full tier. The OAuth `resource` value is recorded and reported, and nothing compares it to the server. The current MCP authorization specification requires servers to validate that a token was issued for them.

### F7. Records carry one identity

A record names the person who made it. It cannot name a seat, its accountable person, the client and a claimed model apart.

### F8. Claim categories are narrower than the brief's

Five exist: `observed`, `hypothesis`, `desired_future`, `fiction`, `verified_implementation`. The brief also separates source claim, participant account and assistant interpretation.

### F9. The connector emits no traces

It writes decision events to its journal. `@miadi/tracing` exists and the connector does not use it.

### F10. The person sees only their own tokens

`/me` lists a person's tokens and circles. Nothing shows which seats they answer for.

### F11. Revocation has a declared delay

An identity answer is cached for 5 minutes, and a Miadi or wheel outage keeps the last known person. That is reasonable for a human reading. For a seat writing, the brief's "sensitive writes fail closed" is not what happens today.

### F12. The brief's first preference does not survive contact with F3 and F6

The brief says prefer delegated human sessions first. A delegated session carries that human's reach, and an admin holds the write tier. A connection under a bounded seat reaches less than one under its owner, so this packet recommends the seat first (D1).

### F13. The provider's documented limits are as the brief says

Custom remote connectors offer Streamable HTTP or SSE and none, API key or OAuth sign-in. The OAuth callback is as quoted. Members can add their own connector only if an administrator turned that on, and it is off by default. A skill loads when the assistant judges that its description fits, so a skill is not a hook on every message. A plugin bundles connectors and skills.

### F14. Dynamic client registration is now deprecated in MCP

The 2026-07-28 specification keeps it for backward compatibility, in favour of Client ID Metadata Documents. The connector uses dynamic registration. The first client's documented path still works with it, so this is something to watch and needs no action in the first milestone.

## Decisions

| | decision | who settles |
|---|---|---|
| D1 | A dedicated seat holds this responsibility, and it comes before delegated human connections | recommended here, Guillaume confirms by creating it |
| D2 | The seat acts in its own name and never as a human. RFC 8693 draws this line: under impersonation the actor is indistinguishable from the person, and under delegation it keeps its own identity. PROV's `actedOnBehalfOf` expresses the accountability that remains | settled by the brief and by standards |
| D3 | Named for the responsibility: seat **Research Participant**, profile `external_research_contributor`. The provider appears only in the client profile | Guillaume's direction |
| D4 | One seat per responsibility, one credential per connection and environment | recommended |
| D5 | Reuse `integration_ai` and add a participation profile, with no new wheel role. A new role would need an upstream release in jgwill/medicine-wheel and adds nothing the profile lacks | recommended, revisit if other communities need it |
| D6 | A profile is a ceiling. A grant-bound credential opens the participation surface and `/api/identity/me` only, regardless of what role grants say | recommended |
| D7 | A named accountable person is required. Who that is stays open until the seat is created | Guillaume |

## What each field contributes

**Delegated authorization.** RFC 8707 lets a client say which resource a token is for and lets the server restrict the audience. MCP requires clients to send it and servers to validate it. MCP's scope-minimization guidance argues against one omnibus scope, which is the case against a flat surface.

**Provenance and tracing.** A span represents one operation, and links associate spans causally, including with work that starts later. A contribution therefore cannot be a trace: it outlives any one trace. The sibling packet's division between records, instruments and assessments applies directly.

**Provider abstraction.** The sibling packet on bounded contexts calls this a projection through a contract. Here the contract is Miadi's and the client profile is the adapter.

**Research accountability.** The speaker's account of Wilson is that an interpretation goes back to the people in the circle and can be overturned by them. Member reflection names that practice in qualitative research (Tracy 2010, Birt et al. 2016), and reflective design examines the assumptions a technology carries (Sengers et al. 2005).

## Cautions

- Software can record connections, and that does not establish relational accountability. The conversation names four ways the phrase "relational platform" can mislead: treating recorded links as relational (data model), assuming more output improves relationships (productivity), privileging what can be captured (legibility), and letting a platform define relationships for the people in them (authority). A seat, a grant and a receipt are engineering. They are support for a practice and no proof of one.
- A seat with an accountable person can make it easier to stop asking who was affected. The participant's correction belongs to the participant, and these records do not replace asking them.
- A self-reported model name is not verified identity. Label it as claimed.
- Connector telemetry sees connector calls. It does not see the assistant's searches, its conversation or its reasoning, and hidden reasoning is not requested.
- A local decision engine may route work. Its output grants nothing, consents to nothing and proves nothing.

## Lines worth carrying

- The role can be shared. The credential cannot.
- A file in a chat is not a delivery.
- A successful tool call does not tell us whether an interpretation was fair.
- Replacing the provider should change one record.
