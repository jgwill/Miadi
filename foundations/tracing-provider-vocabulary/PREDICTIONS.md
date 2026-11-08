# Predictions, written before the lanes returned

Written 2026-10-13 by the coordinator (Claude Opus 5.5) before any lane in this packet reported.
Committed before the lanes return, so the git timestamp shows what was expected and the synthesis
scores each line. Wrong predictions stay in this file.

| code | lane | prediction |
|---|---|---|
| P1 | provenance | PROV-O covers trace, session and prompt versions (`prov:Activity`, `prov:Bundle`, `prov:wasRevisionOf`) but has no term for a score or a criterion. The lane points to a second W3C vocabulary for quality (DQV) to carry scores. |
| P2 | provenance | Process mining's "trace" (the ordered events of one case, IEEE 1849 XES) is the closest technical sense of a Langfuse trace, and "case" is closer to a Langfuse session than "session" is. |
| P3 | observability | Langfuse's own model has more resource kinds than our five: observation (span, generation, event and newer typed observations), dataset item, dataset run. Our `score-config` is a criterion, and a score is a judgment that our five resources do not name. |
| P4 | observability | Score data types (numeric, categorical, boolean) map onto Stevens' scales of measurement, and the lane separates the measuring instrument (rubric, criterion) from the act of judging (a person or a judge model). |
| P5 | linguistics | No single word replaces "tracing". Peirce's index and Ricoeur's trace give "trace" a stronger meaning than telemetry does: a mark caused by what it signifies. Genetic criticism gives "avant-texte" and "dossier génétique" for a prompt's versions. |
| P6 | linguistics | A prompt reads as a directive speech act ("consigne" in French) and as a versioned text with witnesses and variants. |
| P7 | datasets | The lane splits our `dataset` resource in two: a corpus (selected to represent a body of language or story) and an evaluation set (selected to test). Datasheets, Data Statements and DCAT are the standards. |
| P8 | datasets | IFLA LRM / FRBR maps a prompt name to a Work and a prompt version to an Expression. A label such as `production` is a pointer, closer to a configuration-management baseline than to a version. |
| P9 | ontology | Vocabulary before ontology: a SKOS concept scheme with English and French labels and mappings to PROV and OpenTelemetry comes first, OWL later. |
| P10 | ontology | CARE, OCAP and Local Contexts make the `story` domain's datasets a governance question (authority to control), and "tracing" is flagged for its surveillance sense. |
| P11 | all | "Session" is flagged as ambiguous: a provider session, an agent's working session (jgwill/medicine-wheel#159) and a person's sitting are three things. |
| P12 | all | The umbrella the lanes converge on is "provenance", with "trace" kept for the record of one run. I expect the coordinator to recommend two words, not one: the record (trace, session, observation, score) and the instruments (prompt, dataset, criterion). |

## Scored after the lanes returned (2026-10-13)

| code | result | what the lanes said |
|---|---|---|
| P1 | held, and exceeded | DQV carries scores (L1-F5, L5-F2). L1 added EARL, whose `mode` separates a person's judgment from an automatic one, and L5 added Web Annotation `oa:assessing`. |
| P2 | held | XES trace is one case's events, closer to our session (L1-F2). |
| P3 | held | Ten Langfuse observation types, and score, dataset item and dataset run have no address in our layer (L2-F1). |
| P4 | half held | The instrument / act / result split held (L2-F2). The Stevens mapping holds only in part: text is not a scale and a 1-to-5 numeric score is ordinal (L2-F4). |
| P5 | held | L3 verdict and L3-F1, L3-F10. |
| P6 | held | Directive, *consigne*, fluid text with witnesses and variants (L3-F4, L3-F9). |
| P7 | half wrong | The two concepts held (L3-F7, L4-F8). L4 recommends keeping one resource kind with a declared purpose per instance, not two resource kinds. |
| P8 | held, and narrowed | Work and Expression held (L4-F4). `latest` maps exactly to `dcat:hasCurrentVersion`. `production` has no standard term (L4-G1). |
| P9 | held | SKOS first, OWL deferred (L5-F10). Missed: competency questions come before the scheme. |
| P10 | half held | The governance metadata held (L5-F6). The surveillance flag found no Indigenous-authored source on the word "tracing" (L5 cautions). |
| P11 | held | L3-F11, L5-F4. |
| P12 | wrong in shape | No convergence on "provenance" alone. L1 and L5 proposed "provenance and assessment", L2 three classes, L3 "dossier". The coordinator's two-word guess missed assessment as a class of its own. |

Not predicted:

- A prompt reference without a version cannot be revisited (L4-F1).
- A record's information source, read as linguistic evidentiality (L3-F6).
- Speech act types sort the resources (L3-F4).
- "Witness" is a Musqueam practice and a false friend (L5-F9).
- The author of a criterion is a governance fact (L5-F7).
- `ocap:compliant` and `rel:accountabilityScore` in ontology-core (L5-F8).
