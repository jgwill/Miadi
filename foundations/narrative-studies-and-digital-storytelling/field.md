# Field: Narrative Studies & Digital Storytelling

## Why This Field Matters to Storyweaver

Storyweaver's 13-agent pipeline is not an arbitrary workflow — it mirrors the dramaturgical arc that narrative theorists have mapped since Aristotle. Each agent boundary (Brief → Bible → Outline → Chapters → Export) corresponds to a recognized phase in narrative production theory. This field answers: *why a story bible? why a continuity ledger? why chapter contracts? why the specific handoff sequence?*

## Canonical Concepts

| Concept | Definition | Source |
|---------|-----------|--------|
| **Story bible** | A master reference document capturing all canonical facts about a storyworld — characters, rules, timelines, tone — used to maintain consistency across writers, episodes, and platforms | Epstein (2006); Batty & Waldeback (2008) |
| **Transmedia storytelling** | A narrative practice in which story elements are dispersed systematically across multiple media platforms, each making a distinct and valuable contribution to the whole | Jenkins (2003, 2006) |
| **Story beat** | The smallest unit of dramatic action — a change in value (positive↔negative) within a scene; scenes are chains of beats; acts are chains of scenes | McKee (1997) |
| **Storyworld** | The mental model of a narrative universe constructed and maintained by readers/viewers — includes characters, causal history, world rules, spatial layout | Herman (2002) |
| **Narrative memory / continuity** | The mechanisms by which a storyworld maintains internal consistency — character state, causal history — across episodes, installments, or authorial handoffs | Ryan (1991); Herman (2002) |
| **Episode structure** | Episodes function as self-contained units (closure) that simultaneously advance a series arc (aperture); both levels must be tracked | Mittell (2015); Genette (1980) |
| **Dramaturgical logic** | Narrative causality structured as: inciting incident → escalating conflict → crisis → climax → resolution | Aristotle; Bordwell (1985) |
| **Narrative handoff** | The transfer of narrative authority and storyworld state from one author/agent to another; requires shared canon and explicit continuity documents | Dena (2009); Jenkins (2006) |

## Academic References

| # | Author(s) | Title | Year | URL / DOI |
|---|-----------|-------|------|-----------|
| 1 | Jenkins, H. | "Transmedia Storytelling," *Technology Review* | 2003 | doi:10.1162/152638003322383589 *(training-knowledge)* |
| 2 | Jenkins, H. | *Convergence Culture* | 2006 | ISBN 978-0-8147-4295-2 |
| 3 | Ryan, M.-L. | *Narrative as Virtual Reality* | 2001 | Johns Hopkins UP |
| 4 | Ryan, M.-L. | *Possible Worlds, Artificial Intelligence, and Narrative Theory* | 1991 | Indiana UP |
| 5 | Herman, D. | *Story Logic: Problems and Possibilities of Narrative* | 2002 | ISBN 978-0-8032-7334-5 |
| 6 | McKee, R. | *Story: Substance, Structure, Style, and the Principles of Screenwriting* | 1997 | ISBN 978-0-06-039168-8 |
| 7 | Chatman, S. | *Story and Discourse: Narrative Structure in Fiction and Film* | 1978 | Cornell UP |
| 8 | Mittell, J. | *Complex TV: The Poetics of Contemporary Television Storytelling* | 2015 | https://mcpress.media-commons.org/complextelevision/ |
| 9 | Dena, C. | *Transmedia Practice* (PhD thesis, U of Sydney) | 2009 | https://www.christydena.com/phd/ |
| 10 | Genette, G. | *Narrative Discourse* | 1980 | Cornell UP |
| 11 | Bordwell, D. | *Narration in the Fiction Film* | 1985 | ISBN 978-0-299-10174-3 |
| 12 | Epstein, A. | *Crafty TV Writing* | 2006 | ISBN 978-0-8050-8028-9 |

*All DOIs/URLs: training-knowledge, not live-verified.*

## Mapping to Storyweaver Portal Design

- **Story Bible as pipeline anchor** (Herman, Epstein): the `world-and-character-architect` agent's output is not documentation — it is the continuity contract every downstream agent reads before writing. The bible is a first-class artifact, not a byproduct.
- **Beat → Scene → Episode hierarchy** (McKee, Mittell): gives the `scene-writer` a formal unit of work (beat-level value change) and the Episode Memory browser a formal structure (episode = closure + series aperture).
- **Narrative memory as ledger state** (Ryan 1991): Ryan's possible-worlds coherence constraints justify the `continuity-ledger.md` as an active constraint system, not a log. Each agent checks it before writing.
- **Transmedia handoff model** (Jenkins, Dena): each agent in the pipeline makes a *distinct* contribution — the handoff payload must include storyworld delta, not just prose. This is the theoretical grounding for agent mandate boundaries.
- **Dramaturgical logic as pipeline shape** (Aristotle → Bordwell): the pipeline (Brief → Bible → Outline → Chapters) mirrors the dramaturgical arc. The Brief is the inciting incident; the Outline is the act structure; the Chapter wave is execution; the Export is resolution. The pipeline has narrative logic, not just production logic.

## Engineering Implications

- `continuity-ledger.md` schema should encode: character state, world facts, open promises, timeline deltas — not free prose.
- `chapter-contracts/` are beat-level specifications — each contract names the value change expected, not just the plot summary.
- Episode Memory (storyforms extraction) maps to: brief + bible + beats + settings + character arcs + open promises + revision dossier.
- Handoff JSON envelope between agents should carry: `storyworld_delta`, `accepted_artefacts[]`, `open_promises[]`, `pause_conditions[]`.

## Narrative / Chronicle Implications

The dramaturgical arc maps onto every chronicle episode: the opening is the inciting brief, the working section is the chapter wave, the closing is the export packet. Chronicle episodes can use McKee's beat structure — each session turn is a value change from what was known to what is now known.

Transmedia storytelling legitimizes the Miadi Chronicle itself: each session, each voice episode, each PDE artifact is a distinct contribution to the larger storyworld of Miadi's development. No single artifact needs to carry the whole story.

## Risks / Cautions / Anti-Patterns

- **Plot summary as story beat**: if chapter contracts describe plot rather than value changes, the Scene Writer has no formal unit of work — the beat-level specification collapses into vague description.
- **Bible as static document**: the story bible must accept continuity updates as drafting proceeds — treat it as a versioned living document, not a frozen spec.
- **Single-author handoff assumption**: agent-to-agent handoffs in LLM pipelines do not yet have the formal transmission guarantees of human transmedia production. The Dena/Jenkins handoff model is aspirational design vocabulary, not a proven protocol.

## Lines Worth Carrying into Voice Chronicle

> "The story bible is not documentation — it is the continuity contract every voice must honor before speaking."

> "Jenkins said each transmedia installment should make a distinct contribution. We said the same thing about agents. That is not a coincidence."

> "Aristotle's causal chain is still running. Brief to Bible to Outline to Chapter to Export — the inciting incident, the world built, the structure found, the words written, the story released."

## Visual Motifs for Grok Imagine

- An illuminated manuscript open on a table, surrounded by 13 quill pens arranged in a circle — each pen a different agent, the manuscript the story bible
- A loom with threads of different colors weaving into a tapestry — the warp threads are the pipeline stages, the weft threads are the agents
- A river branching into episodes, each tributary a distinct story beat, flowing back into a main channel at the export point
