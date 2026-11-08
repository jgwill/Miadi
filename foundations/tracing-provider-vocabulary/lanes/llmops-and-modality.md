# L6 LLMOps, AgentOps, cost and modality

Model class: Opus (claude-opus-5-5). Date: 2026-10-19. Wave 2 of `miadi-foundation:tracing-provider-vocabulary`.

## Verdict

"LLMOps" is a practitioner term from 2023 that peer-reviewed venues adopted in mid-2024 without an agreed definition. The sources define it as MLOps extended to large language models. Its scope is a lifecycle: data, model selection, adaptation, evaluation, deployment, monitoring, security and ethics. Prompt management enters that scope through vendor and grey literature. The packet's three classes cover the record, instrument and assessment parts of LLMOps. Deployment, serving, fine-tuning and CI/CD are acts the package does not perform. So "LLMOps" names the field the package serves, and it is broader than what the package holds (fit: close). AgentOps adds typed agent steps and anomaly handling, not a new class. Tokens and durations are established record terms. Cost is not: it is computed from usage and a dated price. The four claim statuses of jgwill/Miadi#815 do not map to realis and irrealis alone. They map to realis, epistemic modality, irrealis event modality and fictional discourse. They need their own key, beside `source`.

## Terms

French preferred terms marked † are this lane's choice.

| term (EN) | terme (FR) | field | definition there (one sentence) | source id | maps to the packet's concepts | fit |
|---|---|---|---|---|---|---|
| MLOps | MLOps | software engineering | A paradigm of practices, concepts and culture for the end-to-end conceptualization, implementation, monitoring, deployment and scalability of ML products. | L6-S1 | parent field of the layer | partial |
| LLMOps | LLMOps, opérations des grands modèles de langage † | software engineering, industry | The practices and tools that manage the lifecycle of LLMs, including fine-tuning, deployment and monitoring, as a subcategory of MLOps. | L6-S3, L6-S4 | package name; record + instrument + assessment, plus operations | close (broader) |
| ML metadata tracking | suivi des métadonnées † | MLOps | Parameters, metrics and lineage logged for each workflow task and training job, to make runs traceable. | L6-S1 | trace, version | close |
| prompt engineering, tracking, lineage | gestion des consignes † | grey literature | A lifecycle stage that designs, versions and tests prompt templates. | L6-S5, L6-S6 | prompt, version | exact (vendor-sourced) |
| AgentOps (observability) | AgentOps | software engineering | A DevOps paradigm for agents that traces agent artifacts as typed spans. | L6-S7 | observation types | close |
| AgentOps (operations) | AgentOps | AIOps | Agent System Operations in four stages: monitoring, anomaly detection, root cause analysis, resolution. | L6-S8 | record, assessment, then acts | partial |
| `gen_ai.usage.input_tokens`, `.output_tokens` | jetons consommés † | OpenTelemetry GenAI | Tokens used in the input or output of one GenAI operation, a span attribute. | L6-S9 | observation field | exact |
| `gen_ai.client.operation.duration` | durée, latence | OpenTelemetry GenAI | The duration of one GenAI operation, a histogram metric. | L6-S9 | observation field | exact |
| BilledCost, EffectiveCost, ConsumedQuantity | coût facturé, coût effectif † | FinOps (FOCUS) | Billing-row columns for what was charged and how much of a metered SKU was used. | L6-S11 | derived record, outside the trace | partial |
| FinOps | FinOps | FinOps Foundation | An operational framework and cultural practice that maximizes the business value of technology and creates financial accountability. | L6-S10 | none, a practice that reads cost records | partial |
| modality | modalité | linguistics | What concerns "the status of the proposition that describes the event". | L6-S13 | proposed `status` key | close |
| realis / irrealis | réalis / irréalis | linguistic typology | The factual / non-factual contrast as grammatically marked. | L6-S13, L6-S15 | `status: fact` / `status: envisioned` | partial |
| epistemic modality | modalité épistémique | linguistics | The speaker's judgment about the factual status of a proposition. | L6-S13, L6-S14 | `status: hypothesis` | close |
| event modality | modalité événementielle † | linguistics | Modality of events "not actualized" and "merely potential", including commissive. | L6-S13 | `status: envisioned` | close |
| evidentiality | évidentialité, médiatif | linguistic typology | The marking of information source, separate from epistemic judgment. | L3-S11, L6-S14 | `source` (synthesis F4) | close |
| fictional discourse | discours de fiction | philosophy of language | Utterances whose author pretends to assert and is not committed to their truth. | L6-S16 | `status: fiction` | close |
| irréel (French grammar) | irréel | French grammar | Forms for an action that depends on a condition judged improbable or unrealizable. | L6-S15 | none | false friend |

## Findings

**L6-F1. LLMOps is a vendor-born term with a late, unsettled academic definition.** AWS published "FMOps/LLMOps" on 2026's predecessor date of 2023-09-01 (L6-S6). The arXiv API finds 15 records with "LLMOps" in title, abstract or comments, the earliest from March 2024. The first peer-reviewed definitions date from June 2024. Diaz-de-Arcaya et al. write that the term "is so recent that the scientific literature has not yet agreed on a common definition", so "the use of non-peer reviewed studies becomes a must" (L6-S3). Chernigovskaya et al. report a "scarcity of relevant publications" and review gray literature (L6-S5). The most cited definition is Pahune and Akhtar (64 Crossref citations, L6-S4).

**L6-F2. Every definition places LLMOps under MLOps.** Pahune and Akhtar call it "a subcategory of the broader concept of MLOps" (L6-S4). Chernigovskaya et al. call it "a set of engineering practices that emerged as an extension of the MLOps paradigm" (L6-S5). Kreuzberger et al. name nine MLOps principles. Three of them feed this layer: versioning of data, model and code (P4), metadata tracking and logging "to ensure the full traceability of experiment runs" (P7), and continuous monitoring (P8) (L6-S1). Sculley et al. give the reason the field exists: ML code is "a small fraction" of a real system, and tests alone do not show a system works "in the face of a changing world" (L6-S2). Sculley et al. never use the word "MLOps".

**L6-F3. Prompt management comes from practice, not from the peer-reviewed definition.** Diaz-de-Arcaya et al. list eight stages: data management, model selection, adaptation, evaluation, deployment, monitoring, data privacy and security, ethics and fairness (as tabled in L6-S5). None is named for prompts. "Prompt engineering, tracking, collaboration", "test prompt lineage" and "rating mechanisms" come from TruEra/Intel and AWS white papers in the same table. The 2025 revision of the AWS post lists "prompt management, versioning, upgrades, evaluation, and monitoring" and renames the field GenAIOps (L6-S6).

**L6-F4. LLMOps covers acts that the package does not perform.** Deployment, serving, fine-tuning, CI/CD, root cause analysis and resolution change systems. The package records them, versions what they use and assesses their results. A package named LLMOps should state that it holds the records, instruments and assessments of LLM operations. The synthesis's top concepts (record, instrument, assessment) stay unchanged.

**L6-F5. AgentOps has two research senses and a product.** Dong, Lu and Zhu (CSIRO Data61) define AgentOps as "a specialised DevOps paradigm tailored for agents" (L6-S7). A trace is a set of nested spans from one root span. Span types are agent, reasoning, planning, workflow, task, tool, LLM, evaluation and guardrail. Each span has a duration and metrics including `input_tokens` and `output_tokens`. They find that existing tools "focus on LLM-specific metrics and prompt management". Wang et al. define Agent System Operations as monitoring, anomaly detection, root cause analysis and resolution, over intra-agent and inter-agent anomalies (L6-S8). AgentOps adds multi-step typed observations and anomaly handling. Neither paper defines a session. Both additions fit the existing `observation` resource and the assessment class.

**L6-F6. Usage and latency are established record terms. Cost is not.** The OpenTelemetry GenAI conventions define `gen_ai.usage.input_tokens` (Recommended, cached tokens included) and `gen_ai.usage.output_tokens`. They also define cache read and write, reasoning and per-modality variants, plus `gen_ai.client.operation.duration` and `gen_ai.client.inference.time_to_first_chunk` (L6-S9). Usage counters "serve as a proxy for cost approximation". No cost attribute exists. Cost is usage multiplied by a unit price. Prices change, so a cost on an observation can be revisited only if it names its price source and date. Synthesis F5 makes the same point for prompt versions. FOCUS 1.4 defines cost and quantity columns per billing row. Tokens as an AI unit of measure exist only in the FOCUS working draft (L6-S11).

**L6-F7. Cost belongs beside quality in assessment.** Kapoor et al. criticize "a narrow focus on accuracy" and propose "jointly optimizing" cost and accuracy (L6-S12). An evaluation run can therefore carry cost as a second metric beside its quality score. FinOps is the practice that reads these records (L6-S10). It is not a class of the layer.

**L6-F8. Palmer separates two kinds of modality, and Aikhenvald moves evidence to its own axis.** Palmer: "Modality is concerned with the status of the proposition that describes the event". The terms "realis" and "irrealis" name the factual / non-factual contrast (L6-S13). Propositional modality holds epistemic judgments "about the factual status of the proposition" and evidentials. Event modality covers events "not actualized" and "merely potential". Aikhenvald treats information source as a separate category (L3-F6). Desclés and Guentchéva call the relation "complexe et controversée" (L6-S14).

**L6-F9. The four statuses map to four linguistic categories, and only two of them are realis and irrealis.**

- Witnessed fact: realis plus direct evidence. This is two axes: `status: fact` with `source: captured`. Desclés and Guentchéva name the French form: *constats perceptifs* that the speaker *a constatés directement*. French: *fait constaté* †.
- Working hypothesis: epistemic modality, a judgment about factual status. French: *hypothèse de travail*, under *modalité épistémique*. Fit: close.
- Envisioned feature: irrealis event modality, an intended or wished event not yet actualized. Palmer shows irrealis markers that mark the future. French: *fonctionnalité envisagée* †. Fit: close.
- Fictional scene: none of the modal categories. In fiction the author pretends to assert (L6-S16). French and English novels use the indicative, a realis form (this lane's observation). Fit to irrealis: false friend. A separate value is needed.

A claim carries both keys: `status` (what the claim is) and `source` (how it is known).

**L6-F10. French "irréel" is narrower than "irrealis".** French grammar uses *irréel* for counterfactual conditions: "un état du monde possible, mais qui est ou a déjà été annihilé par le réel" (Riegel, cited in L6-S15). Typological irrealis also covers futures, wishes and possibilities. Use *réalis / irréalis* for the typological terms. The same source places the counterfactual on the *plan du fictif* (Groussier, cited in L6-S15). That supports keeping `fiction` apart from `envisioned`.

## What LLMOps covers against the three classes

| capability in the literature | record / instrument / assessment | named in the sources by |
|---|---|---|
| tracing, logging, monitoring | record | P7, P8 (L6-S1); monitoring stage (L6-S3 via S5); trace, span (L6-S7); monitoring (L6-S8) |
| token usage, latency | record (observation fields) | `gen_ai.usage.*`, `operation.duration` (L6-S9); Duration, Metrics (L6-S7) |
| cost per run | record, derived from usage and a dated price | "proxy for cost" (L6-S9); BilledCost (L6-S11); cost tracking (L6-S7) |
| prompt management and versioning | instrument | prompt tracking, prompt lineage (L6-S5); prompt management, versioning (L6-S6) |
| datasets and test sets | instrument | data management (L6-S3); new test set (L6-S5); P4 (L6-S1) |
| model choice and version, guardrail configuration | instrument (outside the five resources) | model selection (L6-S3); LLM span, guardrail span (L6-S7) |
| evaluation, rating, human feedback | assessment | evaluation stage (L6-S3); evaluation span (L6-S7); rating mechanisms (L6-S5) |
| anomaly detection | assessment (automatic) | L6-S8 |
| cost and accuracy jointly | assessment (metric on an evaluation run) | L6-S12 |
| fine-tuning, deployment, serving, CI/CD, root cause analysis, resolution | none: operations | adaptation, deployment (L6-S3); CI/CD, serving (L6-S1); L6-S8 |
| security, privacy, ethics | none: governance | L6-S3 stages |

## Cautions

- The definition of LLMOps is unsettled by its own authors' account (L6-S3). Do not present it as a standard term.
- Vendor names move. AWS renamed FMOps/LLMOps to GenAIOps in December 2025 (L6-S6). The package name may age.
- The arXiv count uses the API's `all:` field, which does not include full text.
- AgentOps is also a company and SDK name (agentops.ai). Write "AgentOps (Dong et al.)" in documentation.
- OpenTelemetry GenAI is in Development status, and its metric names changed in 2026 (`gen_ai.client.inference.*`). Pin a version.
- Pahune and Akhtar, and Diaz-de-Arcaya et al., were read through abstracts and through the table in L6-S5. Searle was confirmed by metadata only. His thesis is cited as commonly stated, not reread.
- The Cambridge Core summary of Palmer's event-modality chapter states the deontic / dynamic difference in reverse. Cite the book, not the summary.
- "Witnessed" mixes status and source. Keep the two keys apart.

## Sources

```yaml
- {id: L6-S1, field: software engineering, title: "Machine Learning Operations (MLOps): Overview, Definition, and Architecture", authors: [Dominik Kreuzberger, Niklas Kühl, Sebastian Hirschl], year: 2023, url: "https://arxiv.org/abs/2205.02302", doi: "10.1109/ACCESS.2023.3262138", isbn: null, supports: "MLOps definition; P4, P7, P8; CI/CD and serving components", verified: true, verified_how: "Crossref (IEEE Access 11, 31866-31879); arXiv PDF read"}
- {id: L6-S2, field: software engineering, title: "Hidden Technical Debt in Machine Learning Systems", authors: [D. Sculley, Gary Holt, Daniel Golovin, Eugene Davydov, Todd Phillips, Dietmar Ebner, Vinay Chaudhary, Michael Young, Jean-François Crespo, Dan Dennison], year: 2015, url: "https://proceedings.neurips.cc/paper_files/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html", doi: null, isbn: null, supports: "small fraction of ML code; monitoring in a changing world; no use of 'MLOps'", verified: true, verified_how: "HTTP 200; PDF read, 0 matches for MLOps"}
- {id: L6-S3, field: software engineering, title: "Large Language Model Operations (LLMOps): Definition, Challenges, and Lifecycle Management", authors: [Josu Diaz-De-Arcaya, Juan López-De-Armentia, Raúl Miñón, Iker Lasa Ojanguren, Ana I. Torre-Bastida], year: 2024, url: null, doi: "10.23919/SpliTech61897.2024.10612341", isbn: null, supports: "no agreed definition; reliance on non-peer-reviewed studies; eight stages", verified: true, verified_how: "Crossref; abstract via Semantic Scholar; stages via L6-S5 table"}
- {id: L6-S4, field: information systems, title: "Transitioning from MLOps to LLMOps: Navigating the Unique Challenges of Large Language Models", authors: [Saurabh Pahune, Zahid Akhtar], year: 2025, url: "https://www.mdpi.com/2078-2489/16/2/87", doi: "10.3390/info16020087", isbn: null, supports: "LLMOps definition; subcategory of MLOps; most cited", verified: true, verified_how: "Crossref (64 citations); abstract via Semantic Scholar; MDPI returns 403 to scripts"}
- {id: L6-S5, field: information systems, title: "Towards a Standardized Business Process Model for LLMOps", authors: [Maria Chernigovskaya, Damanpreet Singh Walia, Ksenia Neumann, André Hardt, Abdulrahman Nahhas, Klaus Turowski], year: 2025, url: "https://www.scitepress.org/Papers/2025/133777/133777.pdf", doi: "10.5220/0013377700003929", isbn: null, supports: "extension of MLOps; scarcity; gray literature; table of stages by source incl. prompt tracking and lineage", verified: true, verified_how: "Crossref; PDF read"}
- {id: L6-S6, field: vendor (usage only), title: "Operationalizing Generative AI: How It Differs from MLOps (first published as FMOps/LLMOps)", authors: [Sokratis Kartakis, Heiko Hotz, Nicholas Moore, Nishant Dhiman], year: 2023, url: "https://aws.amazon.com/blogs/machine-learning/fmops-llmops-operationalize-generative-ai-and-differences-with-mlops/", doi: null, isbn: null, supports: "vendor use from 2023-09-01; December 2025 rename to GenAIOps; prompt management and versioning", verified: true, verified_how: "HTTP 200; page read; published_time 2023-09-01"}
- {id: L6-S7, field: software engineering, title: "AgentOps: Enabling Observability of LLM Agents (v1: A Taxonomy of AgentOps for Enabling Observability of Foundation Model based Agents)", authors: [Liming Dong, Qinghua Lu, Liming Zhu], year: 2024, url: "https://arxiv.org/abs/2411.05285", doi: null, isbn: null, supports: "AgentOps definition; span types; duration and token metrics", verified: true, verified_how: "arXiv abs v1 and v2 HTTP 200; v2 HTML read"}
- {id: L6-S8, field: AIOps, title: "A Survey on AgentOps: Categorization, Challenges, and Future Directions", authors: [Zexin Wang, Jingjing Li, Quan Zhou, Haotian Si, Yuanhao Liu, Jianhui Li, Gaogang Xie, Fei Sun, Dan Pei, Changhua Pei], year: 2025, url: "https://arxiv.org/abs/2508.02121", doi: null, isbn: null, supports: "Agent System Operations; four stages; intra- and inter-agent anomalies", verified: true, verified_how: "arXiv abs HTTP 200; abstract read"}
- {id: L6-S9, field: observability standard, title: "Semantic Conventions for Generative AI: spans, metrics, token metrics, attribute registry (same source as L2 otel-genai-semconv-2026)", authors: [OpenTelemetry Authors], year: 2026, url: "https://github.com/open-telemetry/semantic-conventions-genai", doi: null, isbn: null, supports: "gen_ai.usage.* attributes; duration and time-to-first-chunk metrics; proxy for cost; no cost attribute; Development status", verified: true, verified_how: "raw docs/gen-ai/gen-ai-spans.md, gen-ai-metrics.md, gen-ai-token-metrics.md, client-inference.md and registry read 2026-10-19"}
- {id: L6-S10, field: FinOps, title: "What is FinOps?", authors: [FinOps Foundation Technical Advisory Council], year: 2026, url: "https://www.finops.org/introduction/what-is-finops/", doi: null, isbn: null, supports: "FinOps definition, updated March 2026; Linux Foundation project", verified: true, verified_how: "HTTP 200; page read"}
- {id: L6-S11, field: FinOps standard, title: "FinOps Open Cost and Usage Specification (FOCUS) 1.4 and working draft", authors: [FinOps Foundation FOCUS Working Group], year: 2026, url: "https://github.com/FinOps-Open-Cost-and-Usage-Spec/FOCUS_Spec", doi: null, isbn: null, supports: "cost and quantity columns; token glossary and AI model billing only in working draft", verified: true, verified_how: "GitHub API: v1.4 released 2026-06-04; column files and glossary read on v1.4 and working_draft"}
- {id: L6-S12, field: ML evaluation, title: "AI Agents That Matter", authors: [Sayash Kapoor, Benedikt Stroebl, Zachary S. Siegel, Nitya Nadgir, Arvind Narayanan], year: 2024, url: "https://arxiv.org/abs/2407.01502", doi: null, isbn: null, supports: "cost and accuracy jointly optimized", verified: true, verified_how: "arXiv abs HTTP 200; abstract read"}
- {id: L6-S13, field: linguistics, title: "Mood and Modality (2nd ed.)", authors: [F. R. Palmer], year: 2001, url: "https://doi.org/10.1017/CBO9781139167178", doi: "10.1017/CBO9781139167178", isbn: "9780521800358", supports: "modality as status of the proposition; realis/irrealis; propositional vs event modality", verified: true, verified_how: "Crossref (2nd ed.); Open Library ISBN; Cambridge Core extracts of ch. 1, 2, 3, 6 read"}
- {id: L6-S14, field: linguistics, title: "Évidentialité, médiativité, modalité épistémique : une approche énonciative", authors: [Jean-Pierre Desclés, Zlatka Guentchéva], year: 2024, url: "https://hal.science/hal-04877914", doi: "10.1051/shsconf/202419112008", isbn: null, supports: "French terms; constats perceptifs; contested relation of evidentiality and epistemic modality", verified: true, verified_how: "Crossref; HAL PDF read"}
- {id: L6-S15, field: linguistics, title: "Les paradoxes du terme irréel", authors: [Ernest Hounhouayenou-Toffa], year: 2016, url: "https://shs.hal.science/halshs-01344507", doi: null, isbn: null, supports: "irréel established in French grammar and narrower than irrealis; plan du fictif", verified: true, verified_how: "HAL record and PDF read"}
- {id: L6-S16, field: philosophy of language, title: "The Logical Status of Fictional Discourse", authors: [John R. Searle], year: 1975, url: "https://doi.org/10.2307/468422", doi: "10.2307/468422", isbn: null, supports: "fiction as pretended assertion", verified: true, verified_how: "Crossref metadata only; text behind JSTOR, not reread"}
```

## Search trail

- Read `synthesis.md` (The answer, The vocabulary) and grepped the five lanes for overlap. Aikhenvald is already L3-S11.
- WebSearch: LLMOps survey definitions, AgentOps taxonomy. Then the session limit stopped WebSearch and WebFetch. The rest used curl and APIs.
- Crossref title and bibliographic queries for "LLMOps". The arXiv API `all:LLMOps` returned 15 records, sorted by date. Semantic Scholar and OpenAlex for abstracts and citation counts.
- WebFetch: arXiv 2411.05285v2, 2508.02121, 2507.11277, 2407.01502; finops.org pages; focus.finops.org.
- GitHub API: `open-telemetry/semantic-conventions-genai` docs and registry; `FOCUS_Spec` columns, glossary, releases, `v1.4` against `working_draft`.
- HAL API: `"irréalis"`, `"modalité épistémique"` in French-language records. Cambridge Core chapter pages for Palmer.
- Blocked: MDPI (403), OpenEdition (bot challenge, Chaker and Mettouchi 2010 "Mode - Modalité"), De Gruyter (Elliott 2000), JSTOR (Searle).
- Seen, not cited: Moshkovich et al. 2025 (arXiv 2507.11277, six-stage AgentOps pipeline), Sinha et al. 2024 (LLMOps as a subset of FMOps), Tantithamthavorn et al. 2025 (IEEE Software, no abstract), Databricks LLMOps glossary (2023-06-12), FrugalGPT, HELM, FinOps "Optimizing GenAI Usage" (2025), RAGOps (arXiv 2506.03401).

LANE-COMPLETE L6
