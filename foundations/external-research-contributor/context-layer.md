# Context layer

## Terms

| term | meaning here |
|---|---|
| Responsibility | What a kind of participant may do. `external_research_contributor`, reusable across assistants. The briefs call it a role. In Miadi it is held as a participation profile, because `role` is already a closed list on the wheel |
| Seat | A person node on the wheel with `being: agent`. Who acted. **Research Participant** |
| Accountable person | The human who answers for a seat |
| Client profile | A versioned description of one client: its transport, sign-in, what it can offer and what the platform can observe of it. `perplexity-research` is the first. The only place a provider is named |
| Grant | One credential for one connection and environment: seat, client profile, audience, expiry |
| Audience | The inquiries, episodes and reviews a grant may read |
| Contribution | One bounded piece of work with a durable id. It can cross several conversations and traces |

The briefs' "principal" is the seat together with its grant.

## Fields

| field | what it grounds | sources |
|---|---|---|
| Delegated authorization and non-human identity | delegation against impersonation, token audience, least privilege, per-connection credentials | `rfc8693`, `rfc8707`, `mcp-authorization`, `mcp-security` |
| Provenance and distributed tracing | who is accountable for what, operations against contributions, later work linked to earlier work | `prov-o`, `otel-traces`, sibling packet `tracing-provider-vocabulary` |
| Integration contracts and provider abstraction | one stable contract, a replaceable adapter behind it | sibling packet `bounded-contexts-and-integration-contracts`, `perplexity-connectors`, `perplexity-skills` |
| Research accountability and member reflection | returning an interpretation to the people it describes, what recording does not establish | `wilson-2008`, `sengers-2005`, `tracy-2010`, `birt-2016` |

These do not overlap in what they decide: who may act, what is recorded of it, what stays stable across providers, and what the record cannot claim.

## Provenance

- The briefs and the conversation come from https://www.perplexity.ai/search/40bbbaa0-a006-4985-a07d-142d6716c79a, downloaded on 2026-11-08 at 05:37. The author is an external assistant working from public GitHub pages. It states it had no access to Miadi's live tools.
- This packet's checks were made on host `hu` on 2026-11-08 at commit `0c1764e0`, plus one live `get_capabilities` answer from `@miadi/connector` 0.1.31.

### What changed in the downloads

| download | now | change |
|---|---|---|
| `Miadi Research Participant — MCP Requirements.md` | `sources/requirements-brief.md` | renamed only. Its heading reads "Miadi Research Participant" |
| `miadi-participation-contract.md` | `sources/requirements-brief-compact.md` | renamed only. Its heading reads "Miadi Research Participant — MCP Requirements", so the two download names were effectively crossed |
| `UUID_ D4715B2D-…_to_ Ch.md` | `sources/originating-conversation.md` | export markup removed, an unsent letter removed, a faculty contact's name replaced, unused citations moved to `sources/search-results-seen.md` |

The folder was first named after the provider. It was renamed before its first commit so that the name says what is offered. An untouched copy of the three downloads stayed outside the packet on `hu`, in `_tmp/external-research-contributor-download-261108/`, which git does not track.

### The two briefs differ

They agree on substance. Where they differ, the specifications take the stricter or fuller form:

- The compact one adds an authorization row for contacts (cards and routing by default, address-book export or sending as a separate grant) and a row for revising another person's testimony.
- The compact one adds `implemented` to the delivery states. The longer one says none of its states means implemented.
- The longer one names a runtime session as a separate identity concept, a host-supplied reference never fabricated.

### Not resolved

The UUID `D4715B2D-06CE-4AFD-BE7E-82B2A05EC303` in the conversation's title returned `not_found` from the connector on 2026-11-08. It remains an external reference.

## Source rules

Standards and specifications first, then the provider's own documentation for what a provider does. Search results the assistant was shown are not evidence and are listed separately. The conversation's account of Wilson is the assistant's and the speaker's. The assistant says it did not verify the passage, and this packet did not either.

## Placement

Repo-local, because the work is consumed in `jgwill/Miadi`. Publication through `@miadi/foundations` happens from `main` on the main system. See jgwill/Miadi#975.
