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
