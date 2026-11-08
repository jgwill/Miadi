# L5 Ontology and relational data governance
Model class: Claude Opus 5.5 (claude-opus-5-5). Written 2026-10-13.

## Verdict

The layer does two things that the standards keep apart. It records how work was made (trace, session, prompt version, dataset), which W3C PROV covers. It judges the work (score config, score, criterion, judgment), which W3C DQV and the Web Annotation motivation `assessing` cover. The cheap path is a SKOS concept scheme now, with English and French labels and one mapping or "none" per concept, then SHACL shapes, then OWL where reasoning needs it. Indigenous data governance adds what W3C does not: in the `story` and `ceremony` domains a record carries who has authority over it, what consent covers, and to whom it returns. No Indigenous-authored source I found discusses the word "tracing" itself.

## Terms

| term | field or standard | definition there | source | maps to our | fit |
|---|---|---|---|---|---|
| `prov:Bundle` | PROV-O | "a named set of provenance descriptions", itself an entity | S2 | trace (provider record) | close |
| `prov:Plan` | PROV-O | "a set of actions or steps intended by one or more agents to achieve some goals" | S2 | prompt | close |
| `prov:wasRevisionOf` | PROV-O | "a derivation that revises an entity into a revised version" | S2 | prompt version | exact |
| `dqv:Dimension` | DQV | "Represents criteria relevant for assessing quality" | S4 | criterion | close |
| `dqv:Metric` | DQV | "Represents a standard to measure a quality dimension" | S4 | score-config | close |
| `dqv:QualityMeasurement` | DQV | evaluation of a dataset "against a specific quality metric" | S4 | score (computed) | partial |
| `oa:assessing` | Web Annotation | "the user intends to provide an assessment about the Target resource" | S5 | judgment | close |
| E3 For future use | CARE | metadata acknowledges "provenance and purpose and any limitations or obligations in secondary use inclusive of issues of consent" | S10 | dataset used for training | exact, as a requirement |
| OCAP® (FR: PCAP®) | FNIGC | how First Nations data "should be collected, protected, used, or shared" | S11 | domain governance | partial, First Nations only |
| TK / BC Label | Local Contexts | added by communities: Provenance, Protocol, Permission | S12 | prompt `label` | false friend |
| Notice | Local Contexts | "Institutions and researchers can generate Notices" | S13 | dataset metadata | close |
| 2.1 Context (whakapapa) | Te Mana Raraunga | "All data has a whakapapa (genealogy)"; metadata gives provenance, purpose, context, parties | S14 | dataset, trace | close, as a requirement |
| relational accountability | Wilson | a paradigm that "is relational and maintains relational accountability" (p. 71) | S16 | criterion, judgment | partial |
| witness (Musqueam protocol) | Johnson, Musayett, Sparrow | named ahead, called, paid, tells what was "heard, seen, and felt", carries it home | S17 | trace | false friend |

## Findings

### L5-F1 PROV covers the record half
Prompt, version, trace, agent session and `is-traced-in` all have PROV terms (mapping below). PROV-O says "Plan specifications are out of the scope of this specification": it records that a prompt was followed, not what it asks. In my reading PROV-DM has no part-of between activities, so a provider session grouping traces has no PROV term (P-Plan, ProvONE not checked).

### L5-F2 DQV and Web Annotation cover the judging half
DQV defines `dqv:Dimension` as "criteria relevant for assessing quality" and `dqv:Metric` as "a standard to measure a quality dimension". This fills the criteria gap in jgwill/medicine-wheel#161. DQV targets datasets, so using it on a trace or episode is an extension: `closeMatch`, not `exactMatch`. DQV declares its own quality assessment narrower than `oa:assessing`.

### L5-F3 A score and a judgment are different kinds
A score from a rule or judge model is a measurement against a metric. A person's judgment is an annotation: author, target, body, motivation. For the open question of #161, the judgment is a separate `oa:Annotation` whose `oa:hasBody` is the witnessed turn. The words stay with the speaker; the record makes the judgment findable. This gives the #161 triage (R2) a W3C form.

### L5-F4 "Trace" and "session" each name more than one thing
In #161 the trace link holds commits a session produced (`prov:generated`). In `episode-tracing.ts` a trace is the provider's record of a run (`prov:Bundle`). "Session" has three senses (jgwill/medicine-wheel#159): provider grouping, agent working session, a person's sitting. One SKOS concept per sense, each with a `scopeNote`, prevents a later merge error.

### L5-F5 Our `label` collides with Local Contexts
Communities add TK and BC Labels; institutions and researchers generate Notices. Our prompt `label` (`draft`, `production`) is a movable pointer to a version. Keep the code field, give the concept another `prefLabel`, and keep "label" as `altLabel` with a `scopeNote`.

### L5-F6 The governance texts ask for the same metadata
CARE E3: provenance, purpose, secondary-use limits, consent. Te Mana Raraunga 2.1: provenance, purpose, context, parties. Its 5.2: "Less defined types of consent shall be balanced by stronger governance arrangements." Wilson's participants consented by talking with the researcher and were insulted by a form (p. 116). Training on a story dataset is a secondary use under E3, so `story` and `ceremony` datasets need these fields first.

### L5-F7 Who sets a criterion is a governance fact
Walter: "relentless measurement, re-measurement and comparison" cement deficit portrayals (2016, p. 86); changing "who has the power" changes "what needs to be measured, how it is measured" (p. 92). Wilson sets "our own ways or questions to ask" against "externally imposed measures" (p. 102). So a criterion carries its author. A score-config with no author is an externally imposed measure by default.

### L5-F8 OCAP® is First Nations-specific and not a checklist
FNIGC calls OCAP® "specifically First Nations—rather than Indigenous—principles" and "not a doctrine or a prescription". ontology-core computes an `ocap:compliant` boolean (`vocabulary.ts:109`, `schemas.ts:116`), deciding what FNIGC leaves to the community. The tracing ontology should record authority and consent, not compute compliance. `rel:accountabilityScore` (`vocabulary.ts:135`) sits where Wilson pp. 77 and 102 put no score. Both are crossings for medicine-wheel maintainers.

### L5-F9 The candidate words carry different weight
Musqueam witnessing, as Corrina Sparrow records it with Elder Shane Pointe (Johnson et al. 2021, pp. 26–27): witnesses are named ahead, called, paid, asked to "listen, watch, and feel", then speak to the family and carry the account home. They "are the historians of other villages". A provider trace is not called and returns nothing. "Witnessing" is a false friend, and borrowing it would take a Coast Salish practice to name logging. "Relational accountability" (Wilson) names the relations a record answers to. No source supports "accounting" as bookkeeping. "Tracking" as repeated measurement of people is what Walter's 5D critique describes.

### L5-F10 The method is settled and cheap to start
MOMo's ten steps put use cases, competency questions and key notions first and "Create OWL file(s)" last. SKOS concepts are individuals, so a scheme commits to no OWL class yet, and it allows one `prefLabel` per language.

## The minimum now

1. Write ten competency questions (MOMo step 2), such as "Which judgments on episode N came from a person, against which criteria?"
2. Write one SKOS scheme: five resource kinds, score, criterion, judgment, pointer, three domains, five relations. Each concept gets `skos:notation` (the current code token), `prefLabel@en`, `prefLabel@fr`, `definition`, `scopeNote`, and one mapping or "none".
3. Keep code tokens and package names; the scheme maps them. Decide the namespace owner (Miadi or ontology.medicine-wheel.dev) before minting IRIs.
4. Add `score` and `judgment` as kinds apart from `score-config`. A judgment carries `by` (a person), `target`, `body` (a turn reference), `against` (criteria).
5. Give criteria and score-configs an `authored_by`.
6. Give `story` and `ceremony` datasets provenance, purpose, context, parties, a consent relation (who, which conversation, which use), secondary-use limits, and an optional Local Contexts Notice id. Miadi never mints a Label.
7. Write constraints as sentences now, for SHACL later: "A judgment has exactly one person as author." "A story dataset used by a training activity has a consent relation that covers training."
8. Defer OWL. Emit RDF through `rdf-interop.ts` when a consumer asks.

## Mapping proposal

The five links of jgwill/medicine-wheel#161:

- question → `prov:wasStartedBy`, question as trigger entity (close). `oa:questioning` is a false friend: it asks about a target.
- trace (#161 sense, commits produced) → `prov:generated` (exact).
- evidence → `prov:generated` if this session made it, `prov:used` if it checked another's (exact each; the entry says which).
- criteria → `dqv:Dimension` (close). PROV: none. `prov:Plan` says what to do, not how to judge.
- judgment → `oa:Annotation`, `oa:motivatedBy oa:assessing`, `oa:hasBody` the turn, `oa:hasTarget` the work, `prov:wasAttributedTo` the person (close). PROV alone: none.

Our resources, score and judgment:

- trace (provider record) → `prov:Bundle` (close); its run → `prov:Activity`.
- prompt → `prov:Plan` (close); version to named prompt → `prov:specializationOf` (close); version to version → `prov:wasRevisionOf` (exact).
- label (pointer) → none in PROV, SKOS, DQV or Web Annotation.
- session, agent sense → `prov:Activity` with `prov:wasAssociatedWith` (close); provider grouping → none.
- dataset → `prov:Collection` (close); a training or evaluation run `prov:used` it (exact).
- score-config → `dqv:Metric` (close).
- score, computed → `dqv:QualityMeasurement` + `dqv:isMeasurementOf` (partial: DQV targets datasets). Score by a person → judgment pattern.
- domain → none in W3C; `ids:DataSovereigntyPolicy` per domain in ontology-core (partial).
- `is-traced-in` → `prov:has_provenance` (close). `is-prompted-by` → `prov:qualifiedAssociation` + `prov:hadPlan` (close). `is-evaluated-with` → `prov:used`, `is-scored-by` → scoring activity's `prov:hadPlan`, `generates-with` → `prov:used` + `prov:hadPlan` (partial each).

## Candidate names

- **provenance** (record half). Reason: PROV, CARE E3 and Te Mana Raraunga 2.1 use it; French shares the word. Cost: excludes judging; Miadi already uses it loosely.
- **assessment** (judging half). Reason: `oa:assessing`, DQV. Cost: reads as grading people. Wilson says value judgements "loose [sic] their meaning" in an Indigenous axiology (p. 77), so it is named as ours.
- **provenance and assessment** (the pair). Reason: one W3C anchor per half. Cost: two words; packages stay `tracing`.
- **accountability record**. Reason: Wilson, CARE Responsibility, Te Mana Raraunga 3.2. Cost: claims a relation the data cannot show; fits the governance fields, not the layer.
- **witnessing**: rejected (L5-F9).
- **tracing**: keep for the provider-facing implementation. Cost: its surveillance sense. The French "traçage" belongs to the linguistics lane.

## Cautions

- No Indigenous-authored source I fetched discusses the English word "tracing". Do not cite this file as an Indigenous view on it.
- Māori and Musqueam terms are quoted, not adopted as Miadi vocabulary.
- OCAP® is a registered trademark of FNIGC.
- DQV and PROV-AQ are W3C Notes, not Recommendations.
- Wilson claims come from a page study (S16); this lane did not open the book.
- The `ceremony` provider project holds agent traces; its name invites these expectations.
- Crossing: dataset documentation and the Langfuse model belong to other lanes.

## Sources

```yaml
- {id: S1, field: ontology engineering, title: "SKOS Reference (W3C Rec.)", authors: "Miles; Bechhofer (eds.)", year: 2009, url: "https://www.w3.org/TR/skos-reference/", doi: null, supports: "labels per language, mappings, concepts as individuals", verified: true, verified_how: "WebFetch, HTTP 200"}
- {id: S2, field: provenance, title: "PROV-O (W3C Rec.)", authors: "Lebo; Sahoo; McGuinness (eds.)", year: 2013, url: "https://www.w3.org/TR/prov-o/", doi: null, supports: "Plan, Bundle, Activity, wasRevisionOf, hadPlan, wasStartedBy", verified: true, verified_how: "WebFetch; definitions read from w3.org/ns/prov-o"}
- {id: S3, field: provenance, title: "PROV-AQ (W3C Note)", authors: "Klyne; Groth (eds.)", year: 2013, url: "https://www.w3.org/TR/prov-aq/", doi: null, supports: "has_provenance", verified: true, verified_how: "WebFetch, HTTP 200"}
- {id: S4, field: data quality, title: "Data Quality Vocabulary (W3C Note)", authors: "Albertoni; Isaac (eds.)", year: 2016, url: "https://www.w3.org/TR/vocab-dqv/", doi: null, supports: "Dimension, Metric, QualityMeasurement, isMeasurementOf", verified: true, verified_how: "WebFetch; curl grep"}
- {id: S5, field: annotation, title: "Web Annotation Vocabulary (W3C Rec.)", authors: "Sanderson; Ciccarese; Young (eds.)", year: 2017, url: "https://www.w3.org/TR/annotation-vocab/", doi: null, supports: "assessing, questioning, new motivations", verified: true, verified_how: "WebFetch, HTTP 200"}
- {id: S6, field: ontology engineering, title: "SHACL (W3C Rec.)", authors: "Knublauch; Kontokostas (eds.)", year: 2017, url: "https://www.w3.org/TR/shacl/", doi: null, supports: "constraints, later step", verified: true, verified_how: "HTTP 200; status line read"}
- {id: S7, field: ontology engineering, title: "Ontology Design Patterns", authors: "Gangemi; Presutti", year: 2009, url: "http://ontologydesignpatterns.org/wiki/Main_Page", doi: "10.1007/978-3-540-92673-3_10", supports: "origin of content patterns", verified: true, verified_how: "Crossref ok; text not read"}
- {id: S9, field: ontology engineering, title: "Modular ontology modeling", authors: "Shimizu; Hammar; Hitzler", year: 2023, url: "https://www.cs.ksu.edu/~hitzler/pub2/momo22.pdf", doi: "10.3233/SW-222886", supports: "ten steps, OWL last", verified: true, verified_how: "Crossref ok; author PDF read"}
- {id: S10, field: Indigenous data governance, title: "The CARE Principles for Indigenous Data Governance (with GIDA one-pagers, 2019)", authors: "Carroll; Garba; Figueroa-Rodríguez; et al.", year: 2020, url: "https://www.nnigovernance.arizona.edu/sites/default/files/resources/CARE%2520Principles_One%2520Pagers%2520FINAL_Oct_17_2019.pdf", doi: "10.5334/dsj-2020-043", supports: "R, E1, E3", verified: true, verified_how: "Crossref ok; one-pager PDF text extracted"}
- {id: S11, field: Indigenous data governance, title: "The First Nations Principles of OCAP® (brochure)", authors: "FNIGC", year: 2022, url: "https://fnigc.ca/wp-content/uploads/2022/10/OCAP_Brochure_20220927_web.pdf", doi: null, supports: "First Nations-specific, not a doctrine, PCAP", verified: true, verified_how: "PDF text extracted; fnigc.ca pages 403"}
- {id: S12, field: Indigenous data governance, title: "Traditional Knowledge and Biocultural Labels", authors: "Local Contexts", year: 2026, url: "https://localcontexts.org/labels/traditional-knowledge-labels/", doi: null, supports: "Label categories", verified: true, verified_how: "WebFetch of TK and BC pages"}
- {id: S13, field: Indigenous data governance, title: "About Notices", authors: "Local Contexts", year: 2026, url: "https://localcontexts.org/notices/aboutnotices/", doi: null, supports: "who applies Notices and Labels", verified: true, verified_how: "WebFetch, HTTP 200"}
- {id: S14, field: Māori data sovereignty, title: "Principles of Māori Data Sovereignty, Brief #1", authors: "Te Mana Raraunga", year: 2018, url: "https://www.temanararaunga.maori.nz/s/TMR-Maori-Data-Sovereignty-Principles-Oct-2018.pdf", doi: null, supports: "2.1, 3.2, 5.2", verified: true, verified_how: "PDF text extracted"}
- {id: S15, field: Indigenous data sovereignty, title: "Data politics and Indigenous representation in Australian statistics (in Kukutai and Taylor, eds.)", authors: "Walter", year: 2016, url: "https://press-files.anu.edu.au/downloads/press/n2140/pdf/ch05.pdf", doi: "10.22459/CAEPR38.11.2016", supports: "5D data, pp. 86, 92", verified: true, verified_how: "book DOI on Crossref; chapter PDF read"}
- {id: S16, field: Indigenous research paradigm, title: "Research Is Ceremony", authors: "Wilson", year: 2008, url: null, doi: null, supports: "pp. 71, 77, 102, 116", verified: true, verified_how: "page notes, /a/src/IAIP/sources/wilson-2008-research-is-ceremony/GUIDANCE.md"}
- {id: S17, field: Indigenous research methodology, title: "Pulling Together in an Indigenous Cultural Revitalization Canoe", authors: "Johnson; Musayett; Sparrow", year: 2021, url: "https://ojs.library.ubc.ca/index.php/CJNE/article/view/196612", doi: "10.14288/cjne.v41i1.196612", supports: "Musqueam witness protocol, pp. 26-27", verified: true, verified_how: "DataCite DOI resolves; PDF read"}
```

## Search trail

1. Read `episode-tracing.ts`, `vocabulary.ts`, `rdf-interop.ts`, #161 with its triage comment, #159, and the Wilson page study.
2. Fetched SKOS, PROV-O, PROV-AQ, DQV, Web Annotation; SHACL status by `curl`.
3. CARE: the article lacks sub-principles and `gida-global.org/care` gave 404, so the 2019 one-pager was read. OCAP: fnigc.ca gave 403, so the brochure PDF was read.
4. Read Local Contexts pages and the Te Mana Raraunga brief. Searched "Coast Salish witnessing" and "5D data"; read Johnson et al. and Walter.
5. MOMo author copy read (publisher 403). Gangemi and Presutti: no abstract; ODP portal database error. DOIs on Crossref, CJNE on DataCite.

LANE-COMPLETE L5
