# Vocabulary and assumptions, read again

Written 2026-11-12, before the session where an outside research assistant may first connect through the connector. It measures the words this packet and `rispecs/research-participant/` chose against what they already mean in Miadi, in research ethics and in the protocols. It also lists the assumptions the build rests on. Nothing here renames anything. Each item names who decides.

## Vocabulary

### V1. "Participant" already means a human in research

The Tri-Council Policy Statement (TCPS 2, 2022), which governs research involving humans at Concordia, defines "human participants" as "those individuals whose data, biological materials, or responses to interventions, stimuli or questions by the researcher, are relevant to answering the research question(s)". It prefers "participant" to "subject" because people "who choose to participate in research play a more active role", and it notes that participants "bear the primary risks of the research".

In Miadi, `participant` is also the default human role in `@medicine-wheel/community-identity`, and `rispecs/scenario-participation/` calls a person or a seat placed in a scenario a participant.

Calling an AI assistant a "Research Participant" puts it in the category a research-creation proposal reserves for the people whose words and experience the research is about, such as the people in a talking circle. In a meeting about research or mentorship, the name will be heard that way.

What stays: the responsibility id `external_research_contributor`, which the code uses and which says "contributor". What could change is the seat's display name, from "Research Participant" to "Research Contributor" or "External Research Contributor", keeping "participant" for people. Guillaume decides.

### V2. "Seat" means four things

Counted in jgwill/Miadi at `58ee0a86`, by files:

| sense | example | files |
|---|---|---|
| a place in a talking circle | "seated in their circle" | 18 |
| an agent session the factory steers | "an idle seat" in `packages/connector/STEERING.md` | 13 |
| a role an agent plays for a person | "the witness seat" | 7 |
| a person node held by an agent | "a Research Participant seat", and `community-identity`'s "what holds the seat" | 18 and more |

This work uses the fourth sense, which is the upstream one. The second sense is a running session, a different thing. "The seat stopped" can mean an identity was revoked or a pane went idle. In the specs, "seat" should mean the identity on the wheel, and a running session should be called a session.

### V3. "Audience" means three things

| sense | where |
|---|---|
| who an episode is for (`public`, `community`) | `lib/chronicle-audience.ts`, `episode.yaml` |
| the resource server a token is for (RFC 8707, the `aud` claim) | the MCP authorization specification |
| the references a grant may read | `rispecs/research-participant/`, `Grant.audience` |

This packet and `lib/connector-attestation.ts` use the second and third senses side by side, and the comment in `lib/connector-attestation.ts` calls the connector's key "audience" in the RFC 8707 sense. A reader can take a grant's audience to be a token audience. The grant field could be called `reads`. That rename touches code and data, so it belongs before the first live grant or not at all.

### V4. "Participation profile" is defined twice

`rispecs/research-participant/` defines `ParticipationProfile` as what a seat may do on the connector. `rispecs/scenario-participation/` (2026-11-11, on gaia, from the Episode 567 pilot) uses "participation profile" in its prose for what a participant may do in a scenario. It names its record `ScenarioProfile` to avoid the collision. Its `assistant_seat` profile depends on this seat, and it expects a version of `external_research_contributor` that adds `read_research_artifact` and `list_research_artifacts`. Version 1 holds neither. The two specs should agree on which word names which profile, and on when version 2 exists.

## Assumptions

### H1. The client sends `resource`

A seat's sign-in requires the client to name this connector's `/mcp` as the resource (RFC 8707). The MCP authorization specification says clients must send it. On 2025-10-06 a user reported that ChatGPT's connector did not send it on the authorization request. OpenAI's support answered that ChatGPT should. Perplexity's documentation does not say. If Perplexity omits it, a seat's sign-in stops with a page saying so. The connector issues tokens only for its own `/mcp`, so accepting an absent `resource` and refusing a different one keeps the protection RFC 8707 gives here.

### H2. A seat first, delegated humans later

The brief recommended delegated human sessions first. This work reversed it, because a delegated session carries the person's whole reach (synthesis F12). The reversal is a judgment, not a finding of the brief.

### H3. "Supplying the result of the work"

A delivery lands in the connector's private staging on gaia, with a receipt. It does not reach an episode, the inquiry shelf or an issue. `get_contribution` reads it, and no request kind moves it further yet. If the expectation is a result visible in an episode, that step is still a person's, by hand or through `propose_work`.

### H4. The origin is a conversation, not a report

The brief came from a Perplexity conversation that used its web, academic and GitHub search, recorded in `sources/originating-conversation.md`. It is not a Deep Research report, and it says it did not reach Miadi's live tools.

### H5. Specified is not built, and built is not deployed

On 2026-11-12 the live connector reports 0.1.37, which is the #993 work on `main`. None of the seat work runs. `rispecs/scenario-participation/` says the seat is "specified and not built". That is true of `main`, and the branch `feature/research-participant-976` builds it, as connector 0.1.38.

## Sources

- TCPS 2 (2022), Chapter 2, Article 2.1: https://ethics.gc.ca/eng/tcps2-eptc2_2022_chapter2-chapitre2.html (read 2026-11-12)
- OpenAI developer community, "MCP OAuth authentication does not send resource indicator (from RFC 8707)", 2025-10-06: https://community.openai.com/t/mcp-oauth-authentication-does-not-send-resource-indicator-from-rfc-8707/1361201 (read 2026-11-12)
- `rispecs/scenario-participation/SPEC.md` and `scenario-participation.kin.md`, jgwill/Miadi `main` at `4d3b301f`
