# Synthesis

Written 2026-10-13 by the coordinator (Claude Opus 5.5) after reading the five lane files. Each finding
names the lanes it comes from. Where the synthesis adds something no lane said, it says so.

## The answer

"Tracing" names about half of what the layer does (L2-F11). The fields read here agree on three kinds of
thing, and agree from different directions:

| class | what it holds | our resources | W3C anchor | speech act (L3-F4) |
|---|---|---|---|---|
| **record** | what happened, captured while it happened | trace, session, (observation) | PROV: `prov:Activity`, `prov:Bundle` | none: a record is a mark of acts, not an act |
| **instrument** | what work is made with or tested against | prompt, dataset, score-config | PROV `prov:Plan`, `prov:Collection`, DCAT, IFLA LRM | directive (a prompt), declaration (moving a label) |
| **assessment** | what the work is worth against a criterion, and who said so | none yet | DQV, EARL, Web Annotation `oa:assessing` | verdictive |

The providers keep the same three apart: Langfuse, MLflow, LangSmith and OpenInference each have an
instrument, an act of judging and a result (L2-F2). Records and instruments are what W3C PROV covers.
Assessment is what PROV leaves out (L1-F5, L5-F1, L5-F2). So the layer is **provenance and
assessment**, organised in three classes, and "trace" stays the precise word for one run record.

## Findings

**F1. Three classes, from three fields.** L2 found the instrument / act / result split in every
provider. L3 found the same split in speech act theory. L1 and L5 found it in the boundary between
PROV and DQV, EARL and Web Annotation. The coordinator joins them: the convergence is the evidence
for the class structure, more than any one lane.

**F2. The assessment class has no resource.** A score has no `miadi-tracing:` address, nor does an
observation or an evaluation run (L2-F1). A score in Langfuse targets one trace, observation, session
or dataset run, so a judgment on one step of a trace cannot be cited from an episode today.

**F3. A score and a person's judgment are two concepts.** A score is a measurement against a metric
(`dqv:QualityMeasurement`, `earl:TestResult`). A person's judgment is an annotation with an author, a
target and a body (`oa:Annotation`, `oa:motivatedBy oa:assessing`), and a verdictive act that needs
standing (L1-F5, L3-F4, L5-F3). EARL's `mode` (`manual`, `automatic`, `semiAuto`) is the only standard
property that separates them (L1-F5). This answers the open question of jgwill/medicine-wheel#161:
the judgment is its own record, whose body is the witnessed turn, so the words stay with the speaker.

**F4. Every record should say how it knows.** Linguistic typology marks information source
grammatically: seen, heard, inferred, told (Aikhenvald, L3-F6). The providers carry the same thing
under other names: Langfuse score `source` (`API`, `EVAL`, `ANNOTATION`), OpenInference
`annotator_kind` (`HUMAN`, `LLM`, `CODE`), MLflow source (`HUMAN`, `LLM_JUDGE`, `CODE`), EARL `mode`
(L2 terms, L1-F5). Bloch's line between unintentional evidence and testimony is the same distinction
for traces (L3-F2). One key, `source`, with four values (captured, reported, inferred, given), names it
for every class. The coordinator proposes the four values. No lane proposed this exact set.

**F5. A prompt reference without a version cannot be revisited.** Langfuse serves whatever version
carries `production` when a fetch names neither, and a person can move that label (L4-F1). RFC 7089
separates the resource whose state changes from a memento of one state. `miadi-tracing:…/prompt/<name>`
is the first kind and `…@2` the second. An entry that ties a prompt to work needs its resolved version.
This is a defect in the current schema, not a naming question.

**F6. `label` is three concepts, and the word collides four ways.** `latest` is computed: the newest
version (`dcat:hasCurrentVersion`). `production` and `staging` are declared by a person: a declaration
act (L3-F4) close to a configuration-management baseline when protected (L4-F2). Tenant and experiment
labels mark coexisting variants. The word "label" also means a SemVer pre-release tag, an annotation
target in a dataset, a display name in RDF (L4-F3), and a protocol label communities add to their
knowledge in Local Contexts (L5-F5).

**F7. `dataset` covers two concepts that one resource kind can hold.** A corpus is selected to represent
a body of language or story. An evaluation set is assembled to test (Sinclair, L3-F7, L4-F8). Every
dataset standard opens with purpose (L4-F6). Model Cards keep training and evaluation data apart, and
an item that feeds a story prompt and also scores its output does not measure it (L4-F7). Keep one kind,
`dataset`, and give each instance one declared purpose and a version (L4-F9). P7 predicted a split of the
resource and was half wrong.

**F8. "Session" is three concepts.** A provider session groups traces of one interaction. An agent's
working session is one conversation that survives resumes (jgwill/medicine-wheel#159). A person's
sitting is a third. Process mining's "trace" (one case) fits our session better than our trace
(L1-F2). PROV has no term for the provider grouping (L5-F1). Each needs its own concept with a scope
note (L3-F11, L5-F4).

**F9. Who sets a criterion is part of the criterion.** Walter on deficit measurement and Wilson on
externally imposed measures make the author of a criterion a governance fact (L5-F7). Validity belongs
to the inference drawn from a score, so a criterion should say what it measures and for what use
(Messick, L2-F5), and declare its level of measurement (Stevens, L2-F4). A score-config today holds a
name, a type and a range.

**F10. `creative` and `ceremony` datasets carry governance metadata first.** (`creative` was named `story` until Guillaume renamed it on 2026-10-14, jgwill/Miadi#769 D-c.) CARE E3, Te Mana Raraunga 2.1
and Wilson ask for provenance, purpose, context, parties, consent and secondary-use limits. Training
on a creative dataset is a secondary use (L5-F6). Miadi may hold a Local Contexts Notice id and never mints
a Label (L5-F5).

## The vocabulary

> **Superseded on 2026-10-19 by [`vocabulary.md`](./vocabulary.md)**, which adds the LLMOps name, the six
> axes (domain, class, capability, circle, status, source) and the cost records. This table is kept as
> the record of how the list began.

A concept table in the form ISO 704 asks for: one concept per row, one preferred term per language,
admitted terms, a definition, the standard it maps to (L3 ontology implications, L5 minimum now). The
French preferred terms marked † are the coordinator's choice, not a lane's. Match types are SKOS
mapping properties.

| code token | concept | EN preferred | FR preferred | admitted | definition | maps to | state |
|---|---|---|---|---|---|---|---|
| none | record | record | enregistrement † | trace (FR) | What the layer kept of something that happened, captured as it happened. | `prov:Bundle` close, archival record close | new top concept |
| `trace` | run record | trace | trace | tracing record | The record of one run, made of observations. | `prov:Bundle` close (record), `prov:Activity` close (run), Langfuse Trace exact, OTel trace close | exists |
| none | observation | observation | observation | span, step | One step inside a trace: a call, a tool use, a generation. | Langfuse Observation exact, OTel Span close, LangSmith Run close | new resource (A2) |
| `session` | provider session | session | session | conversation, thread | The provider's grouping of the traces of one interaction. | Langfuse Session exact, `gen_ai.conversation.id` related, XES case close, PROV none | exists, needs a scope note |
| none | working session | working session | session de travail † | agent session | One agent conversation, identified by its session id across resumes and renames. | `prov:Activity` + `prov:wasAssociatedWith` close | jgwill/medicine-wheel#159 |
| none | evaluation run | evaluation run | passe d'évaluation † | dataset run, experiment | One pass over an evaluation set, each item linked to the trace it produced. | Langfuse dataset run exact, LangSmith experiment close | new, optional |
| none | instrument | instrument | instrument | | What work is made with or tested against: chosen, versioned, managed. | `prov:Plan`, `prov:Collection` (broader) | new top concept |
| `prompt` | prompt | prompt | consigne | prompt (FR) | A versioned instruction given to a model, a directive act. | `prov:Plan` close, `lrm:Work` close, Langfuse Prompt exact | exists |
| `version` | prompt version | version | version | state (FR état) | One fixed text of a prompt. | `lrm:Expression` close, `dcat:version` exact, `prov:wasRevisionOf` exact, `pav:version` exact | exists, required on entries tied to work (A1) |
| `label` | version pointer | version pointer | pointeur de version † | label | A name that points at one version and can move: computed (`latest`) or declared by an authorized person (`production`). | `latest` → `dcat:hasCurrentVersion` exact; `production` → none (`adms:status` partial, baseline partial) | exists, concept named |
| `dataset` | dataset | dataset | jeu de données | collection | A set of items assembled for one declared purpose. | `dcat:Dataset` exact, `prov:Collection` close | exists, add purpose and version (A3) |
| `purpose: corpus` | corpus | corpus | corpus | collection (when not selected to represent) | Items selected to represent a body of story or language. | Sinclair corpus close | narrower of dataset |
| `purpose: evaluation` | evaluation set | evaluation set | jeu d'évaluation † | test set | Items with expected outputs, assembled to test. | Model Cards evaluation data close, `mlflow:EvaluationDataset` close | narrower of dataset |
| `purpose: exemplars` | exemplars | exemplars | exemples | few-shot examples | Items placed inside a prompt to show the model what to do. | DSPy demonstrations close | narrower of dataset |
| `purpose: training` | training set | training set | jeu d'entraînement | | Items a model is trained or fine-tuned on. | Model Cards training data close | narrower of dataset |
| none | criterion | criterion | critère | quality criterion | The aspect of quality judged, with its author, what it is for, and its level of measurement. | `dqv:Dimension` close, `earl:TestCriterion` close, Howcroft quality criterion exact | new (A4, A7) |
| `score-config` | metric | metric | métrique † | score configuration | A criterion narrowed to a name, a data type and a range. | `dqv:Metric` close, Langfuse ScoreConfig exact | exists, concept named |
| none | assessment | assessment | évaluation | | What a work is worth against a criterion, and who said so. | `oa:assessing` broader | new top concept |
| none | score | score | score | note (FR) | A value given to a trace, an observation, a session or an evaluation run against a metric. | `dqv:QualityMeasurement` close (partial off datasets), `earl:TestResult` close, Langfuse Score exact, `gen_ai.evaluation.result` close | new resource (A2) |
| none | judgment | judgment | jugement | appraisal | A person's assessment of a target against criteria, in their own words. | `oa:Annotation` + `oa:assessing` close, `earl:Assertion` with `earl:mode earl:manual` close | new (jgwill/medicine-wheel#161) |
| none | information source | source | source | evidential (FR médiatif) | How a record knows what it says: captured, reported, inferred, given. | `earl:mode` close, OpenInference `annotator_kind` close, Langfuse score source partial | new key (A4) |
| `domain` | domain | domain | domaine | perspective | One of `ceremony`, `creative`, `eng`: a perspective with its own provider project and keys. | Langfuse Project close, OpenLineage namespace close, `dcat:Catalog` close | exists, ruled 2026-09-22; `story` became `creative` 2026-10-14 |
| `relation` | relation | relation | relation | role, qualifier | What an episode does with a resource. | `prov:hadRole` related, OCEL qualifier close | exists, one name changes (A5) |
| none | question | question | question | trigger | The request that started the work. | `prov:wasStartedBy` close | jgwill/medicine-wheel#161 |

`tracing` and `traçage` stay admitted terms for the packages, the environment keys and the reference
prefix. They are implementation names, not concepts.

## Names for the layer

| code | name | EN / FR | grounded by | cost |
|---|---|---|---|---|
| O1 | tracing (kept alone) | tracing / traçage | providers, OpenTelemetry | Names half the layer. French *traçage* also means tracking people (L3-N5). |
| O2 | provenance and assessment | provenance and assessment / provenance et évaluation | PROV for records and instruments, DQV, EARL and Web Annotation for assessment (L1, L5) | Two words. Archivists read "provenance" as the creator of a fonds (L1-F9). "Assessment" can read as grading people (Wilson p. 77, L5). |
| O3 | record, instrument, assessment | enregistrement, instrument, évaluation | three providers' types, three speech acts, the W3C boundary (F1) | Three words to teach, no single umbrella. |
| O4 | dossier, with apparatus for the reader's view | dossier / dossier, apparat critique | genetic criticism and scholarly editing (L3-N1, L3-N2) | English "dossier" suggests a file on a person. It names one work's bundle better than the whole layer. |

Recommendation: O3 as the top concepts of the vocabulary, O2 as the name of the layer in prose and
documentation, and `tracing` kept in code (D1 to D3 below). O2 is what O3's classes add up to, so the
two do not compete. O4 fits an episode's view of one work and can be used there without touching the
layer.

## Words not to use

| word | why | source |
|---|---|---|
| witness, witnessing | A Musqueam practice in which witnesses are named ahead, called, paid and carry the account home. A provider trace is not called and returns nothing. Also names the `miadi-witness` seat: 183 tracked files contain "witness" (`git grep -l -i witness \| wc -l`, 2026-10-13). | L5-F9, L3-F11 |
| verdict | Names gate results in code: 142 tracked files (`git grep -l -i verdict`). | L3-F11 |
| evidence | French *évidence* means obviousness. "Interface evidence" is already one of the five links. | L3-F12, L1 |
| annotation | A log line inside a span in Dapper, a judgment in OpenInference, analytic markup in corpus linguistics. | L2-F8, L3 |
| environment, resource | Langfuse environment is a deployment stage. OpenTelemetry resource is the producer of telemetry. | L2-F8 |
| designation | Found at synthesis: ISO 1087 uses "designation" for any sign that names a concept, so L4-N8 collides with the method this vocabulary follows. | coordinator, from knowledge of ISO 1087 |
| trace (Derrida) | His trace divides the origin and works against the causal sense used here. | L3 cautions |

## Proposed changes

Proposed, not filed. Each would be its own issue in the repository named.

- **A1** Done 2026-10-15 in jgwill/Miadi `03685542` (`@miadi/tracing` 0.1.2 `TracingService.prompt`, the app route pins a label-only prompt to the version the label names, keeps the label, and writes the entry as given when the provider cannot answer). As proposed: an entry relating a prompt by `is-prompted-by`, `generates-with` or a scoring relation carries its resolved `version`. A `label` alone stays allowed as a record of how the version was chosen (F5).
- **A2** (jgwill/Miadi). Add `observation` and `score` to `TRACING_RESOURCES` and to the provider contract, metadata only, as the rest (F2).
- **A3** (jgwill/Miadi). Dataset entries carry `purpose` (`corpus`, `evaluation`, `exemplars`, `training`) and a `version`. The default relation follows the purpose: `is-evaluated-with` for evaluation, `generates-with` for the other three (F7).
- **A4** (jgwill/Miadi). A `source` key with four values on scores and judgments, `captured`, `reported`, `inferred`, `given`, and a judge model named by model and prompt version when `inferred` (F4, L2-F7).
- **A5** Done 2026-10-15 in jgwill/Miadi `03685542` (`@miadi/episodic-memory-schema` 0.16.1, `@miadi/inquiry-weave` 0.17.8). Guillaume agreed to the name. As proposed: rename the relation `is-scored-by` to `is-assessed-against`: the episode's work is assessed against a metric, and the metric does not judge (L2-F10).
- **A6** (jgwill/medicine-wheel or jgwill/Miadi, per D4). Ten competency questions, then a SKOS concept scheme built from the table above, each concept with `skos:notation` (the code token), `prefLabel@en`, `prefLabel@fr`, `definition`, `scopeNote` and one mapping or "none". OWL deferred (L5 minimum now 1 to 3, 7, 8).
- **A7** (wherever A6 lands). Criteria and metrics carry `authored_by`. Datasets in `creative` and `ceremony` carry provenance, purpose, context, parties, a consent relation and secondary-use limits, with an optional Local Contexts Notice id (F9, F10).
- **A8** Done 2026-10-15, with the kind family of [`wheel-ontology-exploration.md`](./wheel-ontology-exploration.md). As proposed: a comment carrying this mapping: criteria → `dqv:Dimension`, judgment → `oa:Annotation` with `oa:assessing` and the turn as body, EARL `mode` for manual against automatic. It also names two crossings L5 found in `ontology-core`: `ocap:compliant` (`vocabulary.ts:109`) computes what FNIGC leaves to the community, and `rel:accountabilityScore` (`vocabulary.ts:135`) scores where Wilson puts no score (L5-F8).

## Decisions

Decided 2026-10-15 by the coordinator, at Guillaume's word of that day: "I would like you to try to use
anything to make a decision." Each decision is reversible. None renames a code token except A5, which
he agreed to. Jev (`jev-1.13.0`, rescored against his 2026-10-15 words, scores in the workspace PDE
`2610151001--fccdaa1c`) read every naming decision as the owner's, by the Decision Gate's D1 rule
(needs_owner 0.51 to 0.60). His delegation answers that rule here. The number did not decide. The lane
evidence did, and each line names it.

- **D1 decided: keep `tracing`** in package names, environment keys and the `miadi-tracing:` prefix, as
  an admitted term. Evidence: every provider and OpenTelemetry say "trace" (L2), a rename would touch
  every episode holding a reference, and the vocabulary carries the precision instead. This also answers
  the open D-b on jgwill/Miadi#769 from the vocabulary's side: `miadi-tracing:` stays canonical, and the
  short forms (`miadi-prompt:`, `miadi-trace:`) stay aliases. Jev needs_owner 0.60.
- **D2 decided: "provenance and assessment"** names the layer in documentation (FR *provenance et
  évaluation*), with record, instrument and assessment as its classes. Evidence: L1 and L5 propose it
  independently, L2's three-class split and L3's speech act sort agree with it (F1). Jev needs_owner 0.51.
- **D3 decided: "version pointer" for `label` and "metric" for `score-config`**, as concept names in the
  table. The code tokens stay. Evidence: `label` collides four ways (F6) and DQV names a metric exactly
  (L1, L5). The French terms marked † stand until a French-speaking reader corrects one. Jev
  needs_owner 0.51.
- **D4 decided: the concept scheme lives upstream in `@medicine-wheel/ontology-core`**, beside the
  infra and academic kinds, and Miadi consumes it. Evidence: Guillaume's words ("inside of the medicine
  wheel ontology … doing and consuming in here"), and the wheel's own foundations note on why logic
  lives in the wheel (jgwill/medicine-wheel#164). The plan is
  [`wheel-ontology-exploration.md`](./wheel-ontology-exploration.md). Jev needs_owner 0.60.

## Overlapping work, 2026-10-14 and 15

- jgwill/Miadi#769 (`d2a4f3c5`): the domain `story` became `creative` at Guillaume's word. This packet
  follows. The seat holding #769 was told of A1 and A5, and of eleven published ranges at `^0.15.0` that
  cannot reach `@miadi/episodic-memory-schema` 0.16.x since its 0.16.0 minor.
- jgwill/medicine-wheel#164 (suite 0.18.0 to 0.19.1, written on ilex): the wheel's event log and its
  foundations note on why logic lives in the wheel. It is the ground of D4.
- The factory decomposition seat for Episode 044 (miaco) has no mission yet. Its inventory record
  (`fe135121`, 2026-10-15, written by the witness seat `1feb0b97`) reports that Guillaume expects each
  step where memory is questioned to become a ceremony turn. Those are the witness seat's words about
  his expectation, not his words (`source: reported`, F4). The nearest written design is chapter 2 of the Episode 044 PDE work
  (`pde-in-the-chronicle-261013/README.md`, N3 and Q1), which scopes a PDE's ambiguities to the
  circle's memory as `pde:<uuid>`. If it is built that way, F3 fits with no new type: the judgment's
  target is `pde:<uuid>` or a step inside it, its body is the witnessed turn. The seat added one rule:
  the wheel's memory answer is a second record (`source: inferred`, `earl:mode earl:automatic`), the
  person's reply is `source: given` and `earl:mode earl:manual`, and the two stay apart so a memory
  answer is never read as the person's judgment.

## Scored with Jev

`score-proposal.mjs` (jgwill/miadi-orchestration-kit#80), model `jev-1.13.0`, 2026-10-13, against the
request that opened this packet. Ledger: `~/.miadi/decisions/proposal-score.jsonl`.

- **Would do now:** none. No card reached 0.8.
- **After your go:** A1 (0.16), A2 (0.52), A3 (0.16), A4 (0.19), A6 (0.09), A7 (0.07), A8 (0.13). The request asked for a survey, so each code change reads as needing a go.
- **Needs you:** A5 (a rename, needs_owner 0.71), D1 (0.62), D2 (0.55), D3 (needs_decision 0.82), D4 (needs_owner 0.87).

## Cautions

- DQV, EARL and PROV-AQ are W3C Notes, not Recommendations. Align with them as mappings, not imports (L1, L5).
- OpenTelemetry's GenAI conventions are at Development status in a new repository with no release on 2026-10-13 (L2-F3).
- The ISO 704 and ISO 1087 texts were not read. iso.org refused access, and the method is paraphrased from listings and secondary sources (L3).
- No Indigenous-authored source found discusses the word "tracing". This packet makes no Indigenous claim about it (L5).
- Ricoeur, Bloch and Ginzburg came through secondary sources. Wilson came from a page study, not the book (L3, L5).
- The lane counts of "witness" and "verdict" files (68 and 71) differ from the coordinator's (183 and 142). The lane may have counted code files only. The collision holds either way.

## Predictions

Scored in [`PREDICTIONS.md`](./PREDICTIONS.md).
