
## Kinship Thread from Issue #453 - ep090-networking-ceremonies-260626

### Identity and Purpose
- Name: jgwill/Miadi
- Local role in this system: @stckin was asked to clarify or preserve relationship context for this work.
- What this place tends / protects: * miadisabelle/Etuaptmumk-RSM#241
- What this place offers (its gifts): replayable relational context for future STC work.

### Lineage and Relations
- Ancestors: jgwill/Miadi, KINSHIP.md, prior STC bot context.
- Descendants: follow-up issues, charts, or files that should inherit this relation.
- Siblings: @stcgoal, @stcissue, @stcmastery.
- Related hubs: /workspace/repos/miadisabelle/mia-awesome-copilot/STCKIN.md, /src/Miadi/KINSHIP.md.

### Responsibilities and Boundaries
- Responsibilities: keep relational context visible before new structural changes land.
- Reciprocity: name the relation explicitly so later waves can continue it without guessing.
- Boundaries and NOs: do not invent ungrounded kinship claims beyond the webhook context and repository docs.
- Special protocols: review this note alongside KINSHIP.md when a relation becomes long-lived.

### Accountability and Change Log
- Steward(s): miadisabelle
- Review rhythm: revisit when the issue, chart, or parent relation changes materially.
- [2026-06-26] @stckin - recorded kinship context from issue_comment on issue #453.


## Kinship Thread from Issue #453 - ep090-networking-ceremonies-260626

### Identity and Purpose
- Name: jgwill/Miadi
- Local role in this system: @stckin was asked to clarify or preserve relationship context for this work.
- What this place tends / protects: ## Episode 090: Networking Ceremonies - Medicine Wheel Registration

**Ceremony ID**: `ceremony:1782487736071:y380v`
**Status**: Opened (East direction - Vision & New Beginnings)
**Participants**: Jerry, William
**Medicines**: Tobacco, Cedar

### Intention
Build distributed networking ceremonies grounded in relational ontology, establishing multiplexed witnessing patterns and event-driven feedback loops for development practices across remote sites.

### Artifacts Created
- 3 audio recordings of
- What this place offers (its gifts): replayable relational context for future STC work.

### Lineage and Relations
- Ancestors: jgwill/Miadi, KINSHIP.md, prior STC bot context.
- Descendants: follow-up issues, charts, or files that should inherit this relation.
- Siblings: @stcgoal, @stcissue, @stcmastery.
- Related hubs: /workspace/repos/miadisabelle/mia-awesome-copilot/STCKIN.md, /src/Miadi/KINSHIP.md.

### Responsibilities and Boundaries
- Responsibilities: keep relational context visible before new structural changes land.
- Reciprocity: name the relation explicitly so later waves can continue it without guessing.
- Boundaries and NOs: do not invent ungrounded kinship claims beyond the webhook context and repository docs.
- Special protocols: review this note alongside KINSHIP.md when a relation becomes long-lived.

### Accountability and Change Log
- Steward(s): miadisabelle
- Review rhythm: revisit when the issue, chart, or parent relation changes materially.
- [2026-06-26] @stckin - recorded kinship context from issue_comment on issue #453.


## Kinship Thread from Issue #549 - 🌿 Mino-Bimaadizi-Daa — STC Bot Ceremony (entity birth + voiced artefact) · ep297

### Identity and Purpose
- Name: jgwill/Miadi
- Local role in this system: @stckin was asked to clarify or preserve relationship context for this work.
- What this place tends / protects: Capture the kinship obligations implied by this issue.
- What this place offers (its gifts): replayable relational context for future STC work.

### Lineage and Relations
- Ancestors: jgwill/Miadi, KINSHIP.md, prior STC bot context.
- Descendants: follow-up issues, charts, or files that should inherit this relation.
- Siblings: @stcgoal, @stcissue, @stcmastery.
- Related hubs: /workspace/repos/miadisabelle/mia-awesome-copilot/STCKIN.md, /src/Miadi/KINSHIP.md.

### Responsibilities and Boundaries
- Responsibilities: keep relational context visible before new structural changes land.
- Reciprocity: name the relation explicitly so later waves can continue it without guessing.
- Boundaries and NOs: do not invent ungrounded kinship claims beyond the webhook context and repository docs.
- Special protocols: review this note alongside KINSHIP.md when a relation becomes long-lived.

### Accountability and Change Log
- Steward(s): miadisabelle
- Review rhythm: revisit when the issue, chart, or parent relation changes materially.
- [2026-07-24] @stckin - recorded kinship context from issues on issue #549.


---

## 2026-07-26 — the seat's definition, extended toward Wilson's chapter five

The earlier definition asked for ancestors, descendants and siblings in prose. That is a family tree: readable, and flat. It cannot be queried, it carries no obligation, and it has no way to say *"I have a question about this relationship"* — which is often the honest answer.

The prompt at `config/stc-steering.json` → `templates.stckin.prompt` now asks for four things per relation, all of which already exist in `jgwill/medicine-wheel` `src/ontology-core/`:

1. **The edge**, from the governed registry (`kinship.ts:40-108`) — `tends-to`/`tended-by`, `speaks-with`, `holds-responsibility-for`/`in-care-of`, `co-emerges-with`, `STEWARDS`, `BORN_FROM`/`gave-rise-to`, `SERVES`, `GIVES_BACK_TO`/`receives-from`, `ALIGNED_WITH`, `KINSHIP_OF`. Most are asymmetric; the inverse means something different, so the direction must be said.
2. **The two ends** — `human · land · spirit · ancestor · future · knowledge` (`schemas.ts:17`). Because `knowledge` is a node type, an idea standing in relation to another idea is a first-class relation here, not a figure of speech.
3. **The obligation** it carries — `human · land · spirit · future` (`schemas.ts:25`).
4. **Reciprocity** — what flows back, named concretely, or *nothing yet*. `GIVES_BACK_TO` is a real edge and `AccountabilityTrackingSchema` carries `respect`, `reciprocity` and `responsibility` as fields. An unreciprocated relation is a finding, not a gap to paper over.

And then it must be **bounded**: authorized by whom, valid when, forbidden when (`RelationContextSchema`, `schemas.ts:141`). A relation is contextual and authorized — never permanent by default. This is the part a family tree cannot express.

Each relation is marked **HELD** when evidence can be pointed at, or **ASKED** when it is a question being raised. An honest question is a valid answer at this seat. Inventing lineage to fill a slot is not.

**What this does not yet reach.** The vocabulary exists; the way to consult it does not. `queries.ts` operates on arrays held in memory — there is no surface where a seat on another machine can ask what stands in relation to a thing. The seat can now speak the language and still cannot ask the web a question. Set aside for delegation at `/home/mia/workspace/.mino/handoff/260726-kinship-hub-medicine-wheel-delegable.md`.
