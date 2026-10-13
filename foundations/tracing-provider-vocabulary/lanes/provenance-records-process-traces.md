# L1 Provenance, records and process traces

Model class: Claude Opus 5.5 (`claude-opus-5-5`). Date: 2026-10-13.

## Verdict

These three fields say the layer keeps **provenance records** of work: for each run, a record of an activity, of what it used (a prompt version, a dataset) and of who was responsible. PROV and PROV-AQ give the umbrella term "provenance record". Archival science gives "record" and the tests a record must pass (accuracy, reliability, authenticity). Process mining keeps "trace" but means the ordered events of one case, which is closer to our `session` than to our `trace`. All three fields stop at value. None of them names a score, a criterion or a person's judgment. Three W3C vocabularies that reuse PROV cover those: DQV (metric, measurement, dimension), EARL (criterion, assertion, manual or automatic mode) and Web Annotation (`oa:assessing`).

## Terms

| term | field | definition in that field | source | maps to our | fit |
|---|---|---|---|---|---|
| `prov:Activity` | provenance | Something that occurs over a period of time and acts upon or with entities. | prov-dm | trace (the run) | close |
| `prov:Bundle` | provenance | A named set of provenance descriptions, itself an entity, so provenance of provenance can be stated. | prov-dm | trace (the stored record) | close |
| provenance record, `prov:has_provenance` | provenance | Provenance represented in some fashion, reached from a resource through a provenance-URI. | prov-aq | trace, and the `miadi-tracing:` reference | close |
| `prov:Plan` | provenance | An entity that represents actions or steps intended by agents to achieve goals. | prov-dm | prompt | close |
| `prov:wasRevisionOf` | provenance | A derivation whose result is a revised version of some original. | prov-dm | prompt version n to n-1 | exact |
| `prov:specializationOf` | provenance | Links a more specific entity to a more general one. | prov-o | prompt version to prompt name | close |
| `prov:Collection`, `prov:hadMember` | provenance | An entity that gives structure to member entities. | prov-dm | dataset, dataset item | partial |
| `prov:hadRole` on a qualified influence | provenance | The qualification pattern restates a relation through an intermediate class that can carry a plan and a role. | prov-o | relation | partial |
| `pav:hasCurrentVersion` | provenance | A resource has a more specific, versioned resource with equivalent content. | pav | label (`production`) | partial |
| `dqv:Metric` | data quality (W3C) | A standard to measure a quality dimension. | dqv | score-config | close |
| `dqv:QualityMeasurement` | data quality (W3C) | The evaluation of a resource against a metric, with a value. | dqv | score | close |
| `dqv:Dimension` | data quality (W3C) | Criteria relevant for assessing quality. | dqv | criterion | close |
| `earl:TestCriterion` | evaluation reports (W3C) | A testable statement, usually one that can be passed or failed. | earl | criterion | close |
| `earl:Assertion`, `earl:mode` | evaluation reports (W3C) | A statement that embodies the results of a test, by an assertor, in manual, automatic or semi-automatic mode. | earl | judgment | close |
| `oa:assessing` | annotation (W3C) | The motivation for an assessment about the target resource. | oa-vocab | judgment | close |
| record | archival science | A document made or received in a practical activity, as its instrument or by-product, and set aside for action or reference. | interpares-2 | trace, session | close |
| archival bond | archival science | The network of relationships each record has with the records in the same aggregation. | interpares-2 | relation | partial |
| status of transmission | diplomatics | Whether a record is a draft, an original or a copy. | interpares-2 | label (`draft`) | partial |
| capture | records continuum | To save a particular instantiation or state of a digital component. | interpares-2, mckemmish-2001 | an episode adding a tracing entry | close |
| appraisal | archival science | Assessing the value of records to set the length and conditions of their preservation. | interpares-2 | judgment | false friend |
| provenance (archival) | archival science | The relationships between records and the persons or bodies that created, kept and used them. | interpares-2 | domain | false friend |
| `rico:RecordSet` | archival ontology | Records grouped by an agent because they share attributes or relations. | rico-1.1 | episode, domain | partial |
| `rico:Rule` | archival ontology | Conditions that govern an agent, the performance of an activity, or the characteristics of what it creates. | rico-1.1 | criterion | partial |
| trace (XES) | process mining | The execution of one specific instance, or case, of the logged process. | xes-2.0 | session | close |
| event (XES) | process mining | An atomic granule of activity observed during execution, with no duration. | xes-2.0 | an observation inside a trace | partial |
| log (XES) | process mining | A container of traces, whose name may store the process executed. | xes-2.0 | domain | partial |
| E2O and O2O qualifier | object-centric process mining | The role an object plays in an event, or the kind of association between two objects. | ocel-2.0 | relation | close |
| fitness, precision | process mining | Quality dimensions that compare an event log with a process model. | vdaalst-2016 | score (model as criterion) | partial |
| Run | data lineage | An instance of a Job that represents one of its occurrences in time. | openlineage | trace | close |
| namespace | data lineage | The scope within which Job and Dataset names are unique. | openlineage | domain | close |
| Dataset (OpenLineage) | data lineage | An abstract representation of data a Job consumes or produces. | openlineage | dataset | false friend |
| `dataQualityAssertions` facet | data lineage | Tests performed on a dataset and their results (`assertion`, `success`, `severity`). | openlineage | score | partial |

## Findings

**L1-F1.** Our `trace` names two things PROV keeps apart: the run (`prov:Activity`) and the stored description of it (`prov:Bundle`, which PROV-AQ calls a provenance record). The tracing contract passes only metadata and leaves bodies at the provider. That is the PROV-AQ arrangement: a resource points to its provenance record through `prov:has_provenance`, and the record is fetched on purpose. The `miadi-tracing:` reference already behaves as a provenance-URI.

**L1-F2.** XES defines a trace as the execution of one case, for example one insurance claim. A Langfuse trace is usually one request inside an agent's work. The case is the agent's working session or the episode. So process mining's "trace" fits our `session` better than our `trace`. XES events have no duration. Durations are rebuilt from lifecycle `start` and `complete` events. Langfuse observations carry durations directly. This confirms prediction P2.

**L1-F3.** OCEL 2.0 drops the rule that each event belongs to one case. One event relates to many objects, and each link carries a qualifier naming the object's role. One agent run touches an episode, a prompt version, a dataset and a score configuration in the same way. Our `relation` field is an object-to-object qualifier. The OCEL authors warn that flattening such data into one case gives misleading results. That supports keeping the episode-to-resource relations typed rather than nesting everything under a trace.

**L1-F4.** A prompt is a `prov:Plan`: steps intended by an agent to reach a goal. A version is a `prov:specializationOf` the prompt name, and each version `prov:wasRevisionOf` the one before. PAV adds `pav:version` and `pav:previousVersion` as sub-properties of PROV. A label such as `production` has no PROV term. It is a pointer that moves from version to version over time. PAV's `hasCurrentVersion` comes nearest, but it means "equivalent content" and has no date. Diplomatics gives `draft` a precise sense, a record made for correction, inside "status of transmission".

**L1-F5.** PROV stops at value. PROV-O has `prov:value` and nothing for measurement, metric, criterion or judgment. DQV covers score-config (`dqv:Metric`), score (`dqv:QualityMeasurement`) and criterion (`dqv:Dimension`). EARL covers criterion (`earl:TestCriterion`), judgment (`earl:Assertion` with `earl:assertedBy`) and categorical outcomes (`passed`, `failed`, `cantTell`, `inapplicable`, `untested`). EARL's `earl:mode` (`manual`, `automatic`, `semiAuto`) separates a person's judgment from a judge model's score. DQV does not. Web Annotation's `oa:assessing` covers a judgment written as free text. All three reuse PROV for who and when. This confirms P1 and adds EARL.

**L1-F6.** Archival science calls what we keep records and asks whether they are trustworthy: accurate, reliable and authentic. Reliability depends on control over the process of creation. A trace written by the provider SDK during the run is a record of the run. A manifest entry written later by an agent is a description of that record, captured into another system. The layer should keep the two dates apart (`added` versus the trace timestamp) and never let an entry stand for the trace.

**L1-F7.** The records continuum names four dimensions: create, capture, organise, pluralise. The provider creates. The episode manifest captures. The wheel node organises. The review service and the ontology would pluralise, which means making the record available as evidence beyond its creator. The layer has no appraisal, retention or disposition rule. The field treats these as part of keeping records, not an afterthought.

**L1-F8.** OpenLineage gives Run, Job, Dataset, namespace and facet. `namespace` matches our `domain` closely. Run states (`START`, `RUNNING`, `COMPLETE`, `ABORT`, `FAIL`, `OTHER`) have no counterpart in our `TraceSummary`. An OpenLineage Dataset is data a job reads or writes. It has no evaluation purpose, so it is a false friend for our `dataset`. Its quality facet records tests as pass or fail with a severity, which is narrower than Langfuse scores.

**L1-F9.** "Provenance" means two things across these fields. In PROV it is the derivation history of a thing. In archives it is the link between records and the body that created them, the principle behind keeping a creator's records together. An archivist reading "provenance layer" expects the second sense. The jgwill/medicine-wheel#161 triage maps the question to `prov:wasStartedBy` and the judgment to an entity attributed to a person. Both choices are consistent with this lane.

## Where the field has no word

- A **score** as a typed value on a scale attached to a run. PROV, XES and archival science have no term. XES has only generic attributes. Appraisal judges retention value, not quality of work.
- A **criterion** as an explicit, versioned standard of judgment. `prov:Plan` says what to do, not how the result is judged. `rico:Rule` is the closest archival term and is broader.
- A **judgment** by a named person, kept apart from an automated score. Only EARL's `mode` draws that line.
- A **label** as a movable, dated pointer to a version. None of these fields has one.
- The **purpose of use** of a dataset: evaluation, generation or training. PROV records `used` and leaves purpose to `prov:hadRole`, with no shared role list.
- A **domain** as a boundary of keys and access. OpenLineage's namespace scopes names only. Archival fonds follow the creator, not access.
- A **body withheld by design**: the record points to content the layer will not carry. PROV-AQ separates target and record but has no term for deliberate withholding.

## Candidate names

- **Provenance records** (`@miadi/provenance`). Reason: PROV and PROV-AQ term, ready for `ontology-core`, which already declares `PROV_NS`. Cost: archivists read it as creator context (L1-F9). It says nothing about scores or judgment.
- **Records** or **recordkeeping**. Reason: archival science gives tests (accuracy, reliability, authenticity) the Factory's "inspectable and revisitable" intention needs. Cost: "record" means a database row to most engineers. It does not cover prompts, which are instruments of work rather than records of it.
- **Provenance and assessment**, two words. Provenance for what happened (trace, session, prompt version used, dataset used). Assessment for value (score-config, score, criterion, judgment). Reason: matches the split between PROV and DQV/EARL/Web Annotation in the standards. Cost: two names where the code has one package.
- **Trace**, kept, narrowed to the record of one run. Reason: no migration. Cost: process mining uses it for one case, Langfuse for one request. The two senses already collide in this repository.
- **Evidence**. Reason: ISO 15489 frames records as evidence. Cost: "interface evidence" is already one of the Factory's five links. Using it for the whole layer would blur that link. Not recommended.

## Ontology implications

Match types are SKOS mapping relations.

- `trace` (the run) → `prov:Activity` (closeMatch)
- `trace` (the stored record) → `prov:Bundle` (closeMatch)
- `is-traced-in` → `prov:has_provenance` (closeMatch)
- `session` → `prov:Activity` (broadMatch), and the XES trace or case (closeMatch, not RDF)
- `prompt` (name) → `prov:Plan` (closeMatch)
- `prompt` version → `prov:specializationOf` the prompt (narrowMatch), and version n → `prov:wasRevisionOf` version n-1 (exactMatch), and `version` → `pav:version` (exactMatch)
- `label` → `pav:hasCurrentVersion` (relatedMatch)
- `is-prompted-by` → `prov:qualifiedAssociation` with `prov:hadPlan` (closeMatch)
- `generates-with` → `prov:used` (broadMatch)
- `dataset` → `prov:Collection` (broadMatch), and dataset item → `prov:hadMember` (closeMatch)
- `is-evaluated-with` → `prov:used` with a `prov:hadRole` (broadMatch)
- `score-config` → `dqv:Metric` (closeMatch)
- `score` → `dqv:QualityMeasurement` (closeMatch), and `earl:TestResult` for boolean and categorical scores (closeMatch)
- `is-scored-by` → `dqv:isMeasurementOf` (relatedMatch)
- criterion → `dqv:Dimension` (closeMatch), and `earl:TestCriterion` (closeMatch)
- judgment → `earl:Assertion` with `earl:mode earl:manual` (closeMatch), and `oa:Annotation` with `oa:motivatedBy oa:assessing` (closeMatch)
- `relation` → `prov:hadRole` (relatedMatch), and OCEL qualifier (closeMatch, not RDF)
- `domain` → OpenLineage namespace (closeMatch, not RDF), and `rico:RecordSet` (relatedMatch)
- episode → `rico:RecordSet` (closeMatch)
- question (jgwill/medicine-wheel#161) → `prov:wasStartedBy` trigger (closeMatch)

## Cautions

- DQV and EARL are W3C Working Group Notes, not Recommendations. PROV-DM, PROV-O and Web Annotation are Recommendations. Align with the Notes as mappings, not as imports.
- DQV scopes `QualityMeasurement` to datasets and distributions. Applying it to traces stretches its stated domain, though `dqv:computedOn` accepts any resource.
- RiC-O 1.1 does not borrow from PROV-O. Its alignment with PROV-O is on the RiC-O 2.0 roadmap. Do not assume `rico:Activity` equals `prov:Activity`.
- The ISO 15489-1 record definition was not read verbatim here. Only its table of contents and an excerpt of its introduction were seen.
- Process mining treats events as atomic. Mapping Langfuse spans to XES needs a start event and a complete event per span.
- Crossings: span, observation and OpenTelemetry terms belong to the observability lane. Score scales belong to the measurement lane. Dataset documentation (DCAT, datasheets) and `story`-domain governance belong to other lanes.

## Sources

```yaml
- id: prov-dm
  field: provenance
  title: "PROV-DM: The PROV Data Model"
  authors: [Luc Moreau (ed.), Paolo Missier (ed.)]
  year: 2013
  url: https://www.w3.org/TR/prov-dm/
  doi: null
  supports: [L1-F1, L1-F4, L1-F5]
  verified: true
  verified_how: "HTTP 200, definitions of Entity, Activity, Bundle, Plan, Revision, Start read on the page"
- id: prov-o
  field: provenance
  title: "PROV-O: The PROV Ontology"
  authors: [Timothy Lebo (ed.), Satya Sahoo (ed.), Deborah McGuinness (ed.)]
  year: 2013
  url: https://www.w3.org/TR/prov-o/
  doi: null
  supports: [L1-F4, L1-F5]
  verified: true
  verified_how: "HTTP 200, specializationOf, qualification pattern, prov:value read on the page"
- id: prov-aq
  field: provenance
  title: "PROV-AQ: Provenance Access and Query"
  authors: [Graham Klyne (ed.), Paul Groth (ed.)]
  year: 2013
  url: https://www.w3.org/TR/prov-aq/
  doi: null
  supports: [L1-F1]
  verified: true
  verified_how: "page fetched, has_provenance and provenance record definitions read"
- id: pav
  field: provenance
  title: "PAV ontology: provenance, authoring and versioning"
  authors: [Paolo Ciccarese, Stian Soiland-Reyes, Khalid Belhajjame, Alasdair J. G. Gray, Carole Goble, Tim Clark]
  year: 2013
  url: https://pav-ontology.github.io/pav/
  doi: 10.1186/2041-1480-4-37
  supports: [L1-F4]
  verified: true
  verified_how: "Crossref title and authors match, spec page HTTP 200, hasCurrentVersion and PROV sub-properties read"
- id: dqv
  field: data quality
  title: "Data on the Web Best Practices: Data Quality Vocabulary"
  authors: [Riccardo Albertoni (ed.), Antoine Isaac (ed.)]
  year: 2016
  url: https://www.w3.org/TR/vocab-dqv/
  doi: null
  supports: [L1-F5]
  verified: true
  verified_how: "HTTP 200, Metric, QualityMeasurement, Dimension, qualityAssessment read, status WG Note"
- id: earl
  field: evaluation reporting
  title: "Evaluation and Report Language (EARL) 1.0 Schema"
  authors: [Shadi Abou-Zahra (ed.)]
  year: 2017
  url: https://www.w3.org/TR/EARL10-Schema/
  doi: null
  supports: [L1-F5]
  verified: true
  verified_how: "HTTP 200, Assertion, TestCriterion, OutcomeValue, mode read, status WG Note"
- id: oa-vocab
  field: annotation
  title: "Web Annotation Vocabulary"
  authors: [Robert Sanderson (ed.), Paolo Ciccarese (ed.), Benjamin Young (ed.)]
  year: 2017
  url: https://www.w3.org/TR/annotation-vocab/
  doi: null
  supports: [L1-F5]
  verified: true
  verified_how: "HTTP 200, oa:assessing definition read, W3C Recommendation"
- id: iso-15489-1
  field: records management
  title: "ISO 15489-1:2016 Information and documentation, Records management, Part 1: Concepts and principles"
  authors: [ISO/TC 46/SC 11]
  year: 2016
  url: https://www.iso.org/standard/62542.html
  doi: null
  supports: [L1-F6, candidate Evidence]
  verified: false
  verified_how: "iso.org returns 403 to curl, table of contents (authenticity, reliability, integrity, useability) and an introduction excerpt seen through search results only, clause 3 wording not read"
- id: mckemmish-2001
  field: archival science
  title: "Placing records continuum theory and practice"
  authors: [Sue McKemmish]
  year: 2001
  url: https://doi.org/10.1007/BF02438901
  doi: 10.1007/BF02438901
  supports: [L1-F7]
  verified: true
  verified_how: "Crossref title, author, Archival Science 1(4) 333-359, dimension names checked in SAA Dictionary entry 'records continuum' (HTTP 200), full text not read"
- id: interpares-2
  field: archival science, diplomatics
  title: "InterPARES 2 Project Terminology Database (Glossary)"
  authors: [InterPARES 2 Project, Luciana Duranti (director)]
  year: 2008
  url: http://www.interpares.org/ip2/ip2_terminology_db.cfm
  doi: null
  supports: [L1-F4, L1-F6, L1-F9]
  verified: true
  verified_how: "HTTP 200, entries record, archival bond, authenticity, reliability, trustworthiness, appraisal, provenance, status of transmission, draft, capture read, year is approximate"
- id: rico-1.1
  field: archival ontology
  title: "Records in Contexts Ontology (RiC-O) version 1.1"
  authors: [International Council on Archives Expert Group on Archival Description]
  year: 2025
  url: https://www.ica.org/standards/RiC/ontology
  doi: null
  supports: [Cautions, Ontology implications]
  verified: true
  verified_how: "HTTP 200, RDF downloaded, versionInfo 'Version 1.1 - 2025-05-22', class comments and PROV-O roadmap read"
- id: ieee-1849-2023
  field: process mining
  title: "IEEE Standard for eXtensible Event Stream (XES) for Achieving Interoperability in Event Logs and Event Streams"
  authors: [IEEE Computational Intelligence Society Standards Committee]
  year: 2023
  url: https://doi.org/10.1109/IEEESTD.2023.10267858
  doi: 10.1109/IEEESTD.2023.10267858
  supports: [L1-F2]
  verified: true
  verified_how: "Crossref title matches, DOI resolves (HTTP 202 from doi.org). A standards.ieee.org project URL returned an unrelated page, so the DOI is cited"
- id: xes-2.0
  field: process mining
  title: "XES Standard Definition, version 2.0"
  authors: [Christian W. Günther, Eric Verbeek]
  year: 2014
  url: https://xes-standard.org/_media/xes:xesstandarddefinition-2.0.pdf
  doi: null
  supports: [L1-F2]
  verified: true
  verified_how: "PDF downloaded (HTTP 200), trace, event and concept extension text read"
- id: vdaalst-2016
  field: process mining
  title: "Process Mining: Data Science in Action"
  authors: [Wil M. P. van der Aalst]
  year: 2016
  url: https://doi.org/10.1007/978-3-662-49851-4
  doi: 10.1007/978-3-662-49851-4
  supports: [Terms row fitness and precision]
  verified: true
  verified_how: "Crossref title and author match, conformance dimensions stated from the book's known content, chapter not reread"
- id: ocel-2.0
  field: object-centric process mining
  title: "OCEL (Object-Centric Event Log) 2.0 Specification"
  authors: [Alessandro Berti, Istvan Koren, Jan Niklas Adams, Gyunam Park, Benedikt Knopp, Nina Graves, Majid Rafiei, Lukas Liß, Leah Tacke Genannt Unterberg, Yisong Zhang, Christopher Schwanen, Marco Pegoraro, Wil M. P. van der Aalst]
  year: 2024
  url: https://arxiv.org/abs/2403.01975
  doi: 10.48550/arXiv.2403.01975
  supports: [L1-F3]
  verified: true
  verified_how: "DOI found in DataCite (arXiv DOIs are not in Crossref), PDF text read for E2O, O2O, qualifiers and case notion"
- id: openlineage
  field: data lineage
  title: "OpenLineage specification 2-0-2 (object model, run cycle, facets)"
  authors: [OpenLineage project, LF AI and Data Foundation]
  year: 2024
  url: https://openlineage.io/docs/spec/object-model
  doi: null
  supports: [L1-F8]
  verified: true
  verified_how: "HTTP 200 for object model, run cycle, facets pages, OpenLineage.json and DataQualityAssertionsDatasetFacet.json read from GitHub main, year is approximate"
```

## Search trail

- Read `packages/episodic-memory-schema/src/episode-tracing.ts`, `packages/tracing/src/index.ts`, `foundations/tracing-provider-vocabulary/PREDICTIONS.md`, `rdf-interop.ts` (`PROV_NS`, `SKOS_NS`), jgwill/medicine-wheel#161 with its triage comment.
- WebFetch: w3.org/TR/prov-dm, prov-o, prov-aq, vocab-dqv, EARL10-Schema, annotation-vocab, pav-ontology.github.io/pav, openlineage.io object model, run cycle, facets, xes-standard.org pages and XES 2.0 PDF, arXiv 2403.01975 abstract and PDF, dictionary.archivists.org records continuum.
- curl: InterPARES 2 terminology entries, RiC-O RDF from ica.org, OpenLineage spec JSON from GitHub.
- WebSearch: `XES standard definition "trace" "represents" execution of a single case process instance log trace event extension lifecycle concept:name`
- WebSearch: `ISO 15489-1:2016 definition record "information created, received and maintained as evidence and as an asset" authenticity reliability integrity useability`
- WebSearch: `McKemmish 2001 "Placing records continuum theory and practice" dimensions create capture organise pluralise "process of becoming"`
- Crossref API for every DOI, DataCite API for the arXiv DOI, `curl -sI` for every URL.

LANE-COMPLETE L1
