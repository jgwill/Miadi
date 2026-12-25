# Terms

Short definitions gathered while grounding avadisabelle/coaia-narrative#56. Each names the lane file that
holds its sources. Written 2026-09-22.

## What happens when one word carries a confusing meaning

William asked what this is called. There is no single name. Six nearby terms each name one part of it.

| term | what it names | here | source |
|---|---|---|---|
| **homonym** (in code) | one identifier mapped to more than one concept; readers are slowed and misled | `universe` names the three readings, a terminal grouping, a created world and a Dramatica class | Deissenboeck and Pizka 2006 — `systems-and-naming.md` |
| **polysemy** | one word with several related senses (distinct from unrelated senses, homonymy in linguistics) | all four senses of "universe" share "a whole", so linguists would call it polysemy; code naming calls it a homonym either way | general linguistics (not lane-verified) |
| **equivocation** | an argument that slides between two senses of one word | "the universes coordinate" reasons as if three worlds existed, then treats them as one event's readings | classical logic (not lane-verified) |
| **category mistake** | placing a thing in the wrong logical category; Ryle's visitor sees the colleges and asks "where is the University?" | treating a way of reading an event as a place with its own laws | Ryle, *The Concept of Mind* (1949), p. 17 — https://en.wikipedia.org/wiki/Category_mistake, https://www.oxfordreference.com/display/10.1093/oi/authority.20110803095554942 |
| **metaphor entailments, highlighting and hiding** | a metaphor carries its source's implications; it shows some aspects and hides others | "universe" brings: complete, separate, self-contained, own laws, has a maker. It hides: one shared event, readings meant to be compared | Lakoff and Johnson, *Metaphors We Live By* (1980), ch. 3 — https://press.uchicago.edu/ucp/books/book/chicago/M/bo3637992.html |
| **linguistic antipattern** | a name that disagrees with its documentation or behavior | `UniversePerspective`: the type name says universe, the shape says perspective | Arnaoudova et al. 2016 — `systems-and-naming.md` |

Two more that say why it matters in this repo:

- **ubiquitous language / bounded context** — one term, one meaning inside a context. "A change in the
  language is a change to the model" (Evans). Renaming the three readings is a model change, not cosmetics.
  Source: `systems-and-naming.md`.
- **thinking for speaking** — the words a language gives you steer what you attend to while speaking
  (Slobin 1996). Agents that read `ThreeUniverseState` think in separate worlds. Source:
  `foundations/linguistic-relativity-indigenous-epistemology/`.

## Narratology

- **storyworld** — the world a narrative evokes, built by interpreters as a mental model (Herman). Readers
  co-construct it with the author (Ryan and Thon). — `narratology.md`
- **Secondary World, sub-creation** — the world a story-maker makes, which the mind can enter (Tolkien).
  Carries a theological frame. — `narratology.md`
- **diegesis, metadiegesis** — the universe of a narrative, and the universe of a story told inside it
  (Genette). What `story_engine` produces can be a metadiegesis. — `narratology.md`
- **perspective / point of view** — how the telling is shaped by the position and values of narrator or
  characters; a relation, not an entity (Lanser, Niederhoff). — `narratology.md`
- **focalization, focalizer** — the selection of information by who perceives, separate from who speaks
  (Genette); the focalizer is the agent that sees (Bal). — `narratology.md`
- **multiple internal focalization** — the same event told several times from several characters' points of
  view (Genette, p. 190). — `narratology.md`
- **multiperspectivity** — several often discrepant viewpoints on one story and its storyworld; it appears
  only when the perspectives are compared (Hartner, Nünning). — `narratology.md`
- **planes of point of view** — ideological, phraseological, spatial-temporal, psychological (Uspensky).
  — `narratology.md`
- **possible world, private world (K-world)** — a character's beliefs, wishes and obligations modelled as
  worlds orbiting one textual actual world (Ryan). — `narratology.md`

## Engineering and logic

- **viewpoint, view, concern, stakeholder perspective** — a viewpoint sets the conventions; a view expresses
  a system from stakeholders' perspectives to address their concerns (ISO/IEC/IEEE 42010). — `systems-and-naming.md`
- **universe of discourse** — the single field a statement ranges over (De Morgan 1846, Boole 1854); a
  synonym of "domain" in model theory. — `systems-and-naming.md`
- **lens** (functional programming) — a bidirectional view that can write updates back (Foster et al. 2007).
  — `systems-and-naming.md`
- **expand, migrate, contract** — add the new name beside the old, move callers, then remove the old
  (Parallel Change). — `systems-and-naming.md`
- **transition period** — a dated window where old and new names coexist (Ambler). — `systems-and-naming.md`

## Relational epistemology

- **Etuaptmumk / Two-Eyed Seeing** — Elder Albert Marshall's (Mi'kmaw) teaching, "the gift of multiple
  perspective"; each eye is a whole knowledge system. Do not use it as the name for three software
  readings. — `relational-epistemology.md`
- **situated knowledges** — knowledge as partial "views from somewhere", answerable for how it sees
  (Haraway). — `relational-epistemology.md`
- **standpoint** — a position achieved through social location, not a view anyone can take (Harding).
  — `relational-epistemology.md`
- **perspectivism** (Amerindian) — the point of view is located in the body; beings see the same way but see
  different worlds (Viveiros de Castro, a non-Indigenous anthropologist). — `relational-epistemology.md`
- **pluriverse** — "a world in which many worlds fit"; "worlds" applies where the object itself differs, not
  to cultural perspectives on a shared object (de la Cadena and Blaser, Escobar). — `relational-epistemology.md`
- **worldview** — a society's whole philosophy of the flux (Little Bear, Kainai). Too large for a software
  reading. — `relational-epistemology.md`

## The levels inside a universe

Added 2026-12-24. Sources: `../universe-series-season-episode.md`.

- **series**: a titled run of episodes inside one universe, numbered from 1. In British use the word names a season.
- **season**: an optional group of episodes of one series, published over one period.
- **episode**: one work with its own goal.
- **chapter**: a part of one episode's goal. In Fortnite the word names a unit larger than a season.
- **canon**: what the owner of a universe holds as part of it. A universe can hold several.
- **multiverse**: in Marvel's comics, universes that hold versions of the same characters. Not the word for
  several creators' separate worlds.
