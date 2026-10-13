# L4 Datasets, corpora and versioned works
Model class: Claude Opus 5.5 (claude-opus-5-5). Written 2026-10-13. Code prefixes: L4-F finding, L4-G no-word item, L4-N candidate name, L4-C caution.

## Verdict

The catalog and versioning fields name what the layer does with prompts and datasets more precisely than "tracing" does. DCAT 3 has exact properties for a prompt's versions and for the `latest` label. IFLA LRM separates a prompt as a work from each version as an expression. Two things have no standard word: a movable, exclusive pointer such as `production`, and the reason a dataset was selected. `dataset` should stay one resource kind, but each instance should declare one purpose, and no instance should serve both evaluation and narrative feeding. A prompt reference without a version cannot be revisited, so a prompt entry tied to work needs its resolved version.

## Terms

| term | field or standard | definition there | source | maps to our | fit |
|---|---|---|---|---|---|
| `dcat:Dataset` | W3C DCAT 3 | A collection of data, published or curated by a single agent, available in one or more representations. | S8 | dataset | exact |
| `dcat:Catalog` | DCAT 3 | A curated collection of metadata about resources. | S8 | domain | close |
| `dcat:hasVersion` | DCAT 3 | Relates an abstract resource to its versioned snapshots. | S8 | prompt name to version | exact |
| `dcat:previousVersion` | DCAT 3 | The previous version in a lineage, a sub-property of `prov:wasRevisionOf`. | S8 | version N to N-1 | exact |
| `dcat:version` | DCAT 3 | The version indicator (name or identifier) of a resource. | S8 | version | exact |
| `dcat:hasCurrentVersion` | DCAT 3 | Relates an abstract resource to the one snapshot used as a permalink to its current content. | S8 | label `latest` | exact |
| `adms:status` | DCAT 3 (ADMS) | The status of a resource in a workflow process. | S8 | label `draft`, `production` | partial |
| `adms:versionNotes` | DCAT 3 (ADMS) | A description of changes from the previous version. | S8 | none | absent |
| `dcterms:source` | DCMI Terms | A related resource from which the described resource is derived. | S9 | `backstage` | close |
| Work (LRM-E2) | IFLA LRM | The intellectual or artistic content of a distinct creation. | S10 | prompt (by name), dataset (as a selection plan) | close |
| Expression (LRM-E3) | IFLA LRM | A distinct combination of signs conveying intellectual or artistic content. | S10 | version | close |
| Item (LRM-E5) | IFLA LRM | An object carrying signs intended to convey intellectual or artistic content. | S10 | the provider's "dataset item" | false friend |
| Nomen (LRM-E9) | IFLA LRM | An association between an entity and a designation that refers to it. | S10 | prompt name, label | partial |
| Revision, variant | SCM | A revision supersedes its predecessor. A variant coexists with others. | S11 | version, tenant and experiment labels | exact, partial |
| Configuration item | ISO/IEC/IEEE, IEEE 828 | An item designated for configuration management and treated as a single entity in it. | S12 | prompt, dataset, score-config | close |
| Baseline | IEEE glossary | A product formally reviewed and agreed, changeable only through formal change control. | S13 | `production` when protected | partial |
| Pre-release label | SemVer 2.0.0 | Identifiers appended to a version number that is never modified once released. | S14 | label | false friend |
| Original Resource, Memento | IETF RFC 7089 | A resource whose state changes, and a resource holding one prior state of it. | S15 | reference without `@N`, with `@N` | close |
| Curation rationale | Data Statements | Which texts were included and the goals in selecting them. | S2 | none (dataset purpose) | absent |
| Training, evaluation data | Model Cards | Separate sections for data a model learned from and data it was measured on. | S4 | relation `is-evaluated-with` | close |
| Recommended splits | Datasheets, Croissant | A partition of one dataset into training, validation and test parts. | S1, S7 | none | absent |
| Label (annotation) | Datasheets | The label or target associated with each instance. | S1 | label | false friend |
| Corpus | Corpus linguistics | Texts selected by external criteria to represent a language or variety, for research. | S19 | dataset that feeds narrative | close |

## Findings

**L4-F1. A prompt reference without a version cannot be revisited.** Langfuse serves the version labeled `production` when a fetch names neither label nor version, and a person can move that label (S20). RFC 7089 separates an Original Resource, whose state changes, from a Memento, which holds one prior state (S15). `miadi-tracing:ceremony/prompt/<name>` is the first kind and `…@2` is the second. Our schema makes `version` optional and lets `label` stand alone. For `is-prompted-by`, `generates-with` and `is-scored-by` entries, require the resolved version and keep the label as a record of how it was chosen.

**L4-F2. Our `label` holds three different things.** `latest` is computed as the most recently created version (S20). That is `dcat:hasCurrentVersion` (S8), a version chosen by a rule, which SCM calls intensional versioning (S11). `production` and `staging` are set by a person, held by one version, and can be protected so only admins move them (S20). A protected `production` is close to a baseline (S13), an unprotected one to `adms:status` (S8). Tenant and experiment labels mark variants, versions meant to coexist (S11).

**L4-F3. "Label" already has three senses that conflict with ours.** In SemVer a pre-release label is part of an immutable version string (S14). In dataset documentation a label is the target annotated on an instance (S1). In RDF, `rdfs:label` and `skos:prefLabel` are display names. A dataset entry or ontology term named `label` will be read in one of these senses.

**L4-F4. LRM gives a prompt its structure and a limit.** The name designates a Work, each version is an Expression, and the name is a Nomen (S10). LRM also holds that independent intellectual effort makes a new work. A prompt rewritten from nothing under the same name is version N+1 at the provider and a new work in LRM. The provider's name does not prove continuity.

**L4-F5. Prompt versions carry no change notes.** DCAT has `adms:versionNotes` for this (S8). A study of 1,262 prompt changes in 243 GitHub repositories found only 21.9% described in commit messages (S17). Developers who write prompts reason about the model's behaviour more than about the code (S18).

**L4-F6. Every dataset standard opens with purpose.** Datasheets start with Motivation (S1), Data Statements with curation rationale (S2), Hutchinson et al. with a requirements document asking "What are its intended uses?" (S5), and Data Cards record intent across the lifecycle (S3). Our dataset entry has no purpose field, and the default `is-evaluated-with` assumes one purpose for all.

**L4-F7. Uses are roles over splits, and evaluation must stay apart.** Model Cards separate training and evaluation data (S4). Datasheets ask for recommended splits (S1). Croissant makes splits part of the data and counts a reshuffle across splits as a MAJOR version (S7). DSPy collects demonstrations from examples and compiles toward a metric (S16). Hutchinson et al. name a benchmark's "role as a measuring instrument" (S5). An item that feeds a story prompt and also scores its output does not measure the prompt.

**L4-F8. A corpus and a dataset differ by why the texts were selected.** Sinclair's corpus is "selected according to external criteria to represent, as far as possible, a language or language variety", and the reason for gathering separates it from an archive (S19). An ML dataset is assembled for a task and split for training and testing (S1, S7). Story material selected to represent an author's world fits "corpus". Items with expected outputs fit "evaluation set". Different selection plans make them two aggregating works in LRM (S10). Decision: keep the resource kind `dataset`, split the instances, one purpose each.

**L4-F9. Datasets have no version in our manifest.** The schema documents `version` as "A prompt version". Croissant recommends SemVer for datasets: PATCH for packaging only, MINOR when added data leaves existing data retrievable, MAJOR when data is altered, removed or moved between splits (S7). A dataset that grows each episode is a live dataset (S7). A score recorded against an unversioned live dataset cannot be reproduced.

**L4-F10. Item provenance is lost when datasets are repackaged.** An audit of more than 1,800 text datasets found licence omission above 70% and licence errors above 50% on hosting platforms (S6). Data Statements require the source datasets' statements as a provenance appendix (S2), and `dcterms:source` names what a resource derives from (S9). Our `backstage` does this for story resources and should be allowed on dataset entries. Who may authorize a story item's use belongs to the Indigenous data governance lane.

## Where the field has no word

**L4-G1.** A movable, exclusive pointer, named for a context, from a work to one version (`production`). `dcat:hasCurrentVersion` has no context, `adms:status` is not exclusive, a baseline is a formal agreement, and a SemVer label or git tag does not move.

**L4-G2.** One use of a dataset in a run. Documentation standards describe datasets and catalogs describe holdings. The event of use is a PROV activity, owned by the provenance lane.

**L4-G3.** A prompt version that embeds dataset items as few-shot exemplars. No standard here relates the two. LRM's `was aggregated by` (LRM-R25) is nearest.

**L4-G4.** A collection selected to feed generation inside a story world. A corpus serves linguistic research and ML names training and test sets. Neither fits.

**L4-G5.** Why an episode chose a dataset or a prompt version. Datasheets record why a dataset was made, not why a user picked it. The Factory's "originating question" has no slot here.

## Candidate names

For the layer, my fields name only the instruments (prompt, dataset, score-config), not the record of work (trace, session, score).

- **L4-N1 "catalog of versioned works".** Reason: DCAT and LRM are exact for prompts and datasets. Cost: silent on traces, sessions and judgments.
- **L4-N2 "configuration management".** Reason: configuration items (S12) with identification, change control, status accounting and audit match references, protected labels, traces and scores. Cost: engineering-only, collides with `score-config`, and names control where the Factory wants inspection.
- **L4-N3 "accountability record".** Reason: Hutchinson et al. make datasets accountable through lifecycle documents (S5). Cost: implies a named accountable party and legal weight.

For `dataset`:

- **L4-N4 keep `dataset`, add `purpose`** (`evaluation`, `exemplars`, `corpus`, `training`). Reason: the provider, DCAT and Croissant say "dataset", and every standard asks purpose first. Cost: one key and a list to maintain. Recommended.
- **L4-N5 `corpus` as a resource kind.** Reason: Sinclair. Cost: two of our kinds map to one provider kind, and "corpus" claims a representativeness criterion.
- **L4-N6 `evaluation-set`.** Reason: Model Cards. Cost: same mapping cost, and narrative material stays unnamed.

For `label`:

- **L4-N7 keep `label` in the manifest only.** Reason: it records the provider's word as observed. Cost: the false friends in L4-F3. Never map it to `rdfs:label`.
- **L4-N8 "designation"** in the ontology: names a context and points at one version. Reason: LRM's nomen is an association with a designation. Cost: unfamiliar to engineers. Recommended, with `latest` mapped to `dcat:hasCurrentVersion`.
- **L4-N9 "stage".** Reason: SCM promotion levels. Cost: fits `draft`, `staging`, `production` only.
- **L4-N10 "alias".** Reason: common in registries. Cost: `episode-tracing.ts` already calls the `miadi-trace:` and `miadi-prompt:` schemes aliases.

## Ontology implications

- prompt (name) → `lrm:Work` (close), `dcat:Resource` + `dcat:hasVersion` (exact)
- version → `lrm:Expression` (close), `dcat:version` (exact), `dcat:previousVersion` (exact)
- label `latest` → `dcat:hasCurrentVersion` (exact)
- label `production`, `draft` → no term, `adms:status` (partial), baseline (partial)
- label `tenant-*`, `prod-a` → SCM variant (partial)
- dataset → `dcat:Dataset` (exact), `schema:Dataset` via Croissant (exact), aggregating `lrm:Work` (close)
- provider dataset item → Croissant record in a `RecordSet` (close), `lrm:Item` (false friend)
- dataset version (absent) → `dcat:hasVersion` with Croissant's SemVer rule (exact once added)
- dataset purpose (absent) → Datasheets Motivation, Data Statements curation rationale (close, no RDF term)
- `backstage` → `dcterms:source` (close)
- domain → `dcat:Catalog` (close)
- `is-evaluated-with` → Model Cards evaluation data (close)
- `generates-with` on a corpus → none (L4-G4)
- reference with `@N` → Memento (close), without → Original Resource (close)

## Cautions

**L4-C1.** LRM was built for bibliographic records, and work identity is a cataloguer's judgment. Prompts need a stated rule for when a rewrite is a new work.

**L4-C2.** IEEE 828-2012 and 610.12 were not read. Configuration item wording is from the NIST CSRC glossary, baseline wording from SEBoK. The four SCM functions in L4-N2 are the field's classic list, unchecked against the 2012 text.

**L4-C3.** The Langfuse page does not state that one version holds a label. "The version that currently carries `staging`" implies it. Check the API before writing exclusivity into a type.

**L4-C4.** The prompt evolution study covers prompts in Python code on GitHub, not provider-held prompts with labels.

**L4-C5.** `dcat:hasCurrentVersion` means current content, Langfuse `latest` means most recently created. They differ when an older version is the one in use.

**L4-C6.** Calling story material a corpus claims it was selected to represent something. If it was gathered by convenience, "collection" is accurate.

## Sources

```yaml
- {id: S1, field: dataset documentation, title: "Datasheets for Datasets", authors: "Gebru et al.", year: 2021, url: "https://arxiv.org/abs/1803.09010", doi: "10.1145/3458723", supports: "Motivation, splits, label per instance", verified: true, verified_how: "Crossref; arXiv 200; PDF grepped"}
- {id: S2, field: NLP dataset documentation, title: "Data Statements for Natural Language Processing", authors: "Bender, Friedman", year: 2018, url: "https://aclanthology.org/Q18-1041/", doi: "10.1162/tacl_a_00041", supports: "Curation rationale, provenance appendix", verified: true, verified_how: "Crossref; URL 200; PDF read"}
- {id: S3, field: dataset documentation, title: "Data Cards", authors: "Pushkarna, Zaldivar, Kjartansson", year: 2022, url: "https://arxiv.org/abs/2204.01075", doi: "10.1145/3531146.3533231", supports: "Intent across the lifecycle", verified: true, verified_how: "Crossref; arXiv 200; abstract read"}
- {id: S4, field: model documentation, title: "Model Cards for Model Reporting", authors: "Mitchell et al.", year: 2019, url: "https://arxiv.org/abs/1810.03993", doi: "10.1145/3287560.3287596", supports: "Training and evaluation data sections", verified: true, verified_how: "Crossref; arXiv 200; PDF grepped"}
- {id: S5, field: dataset accountability, title: "Towards Accountability for Machine Learning Datasets", authors: "Hutchinson et al.", year: 2021, url: "https://arxiv.org/abs/2010.13561", doi: "10.1145/3442188.3445918", supports: "Lifecycle documents, measuring instrument", verified: true, verified_how: "Crossref; arXiv 200; PDF read"}
- {id: S6, field: data provenance, title: "A large-scale audit of dataset licensing and attribution in AI", authors: "Longpre et al.", year: 2024, url: "https://arxiv.org/abs/2310.16787", doi: "10.1038/s42256-024-00878-8", supports: "Licence omission and error rates", verified: true, verified_how: "Crossref; arXiv 200"}
- {id: S7, field: dataset metadata, title: "Croissant (paper and Format Specification 1.0)", authors: "Akhtar et al.; MLCommons", year: 2024, url: "https://docs.mlcommons.org/croissant/docs/croissant-spec.html", doi: "10.1145/3650203.3663326", supports: "SemVer for datasets, splits, live datasets", verified: true, verified_how: "Crossref; spec 200 and read"}
- {id: S8, field: catalog vocabularies, title: "Data Catalog Vocabulary (DCAT) Version 3", authors: "W3C", year: 2024, url: "https://www.w3.org/TR/vocab-dcat-3/", doi: null, supports: "Dataset, Catalog, version properties, adms:status", verified: true, verified_how: "URL 200; definitions extracted"}
- {id: S9, field: catalog vocabularies, title: "DCMI Metadata Terms", authors: "DCMI Usage Board", year: 2020, url: "https://www.dublincore.org/specifications/dublin-core/dcmi-terms/", doi: null, supports: "hasVersion, replaces, source", verified: true, verified_how: "URL 200; definitions extracted"}
- {id: S10, field: bibliographic models, title: "IFLA Library Reference Model", authors: "Riva, Le Boeuf, Žumer", year: 2017, url: "https://repository.ifla.org/handle/20.500.14598/40", doi: null, supports: "Work, Expression, Item, Nomen, aggregates", verified: true, verified_how: "URL 200; 2017-12 PDF read"}
- {id: S11, field: configuration management, title: "Version models for software configuration management", authors: "Conradi, Westfechtel", year: 1998, url: "https://doi.org/10.1145/280277.280280", doi: "10.1145/280277.280280", supports: "Revision, variant, intensional versioning", verified: true, verified_how: "Crossref; abstract read"}
- {id: S12, field: configuration management, title: "IEEE 828-2012 Configuration Management in Systems and Software Engineering", authors: "IEEE", year: 2012, url: "https://csrc.nist.gov/glossary/term/configuration_item", doi: "10.1109/IEEESTD.2012.6170935", supports: "Configuration item", verified: true, verified_how: "Crossref; text not read; NIST glossary 200"}
- {id: S13, field: SE terminology, title: "IEEE 610.12-1990 Glossary of Software Engineering Terminology", authors: "IEEE", year: 1990, url: "https://sebokwiki.org/wiki/Baseline_(glossary)", doi: "10.1109/IEEESTD.1990.101064", supports: "Baseline", verified: true, verified_how: "Crossref; text not read; SEBoK 200"}
- {id: S14, field: versioning, title: "Semantic Versioning 2.0.0", authors: "Preston-Werner", year: 2013, url: "https://semver.org/spec/v2.0.0.html", doi: null, supports: "Immutable releases, pre-release labels", verified: true, verified_how: "URL 200; text extracted"}
- {id: S15, field: web versioning, title: "Memento (RFC 7089)", authors: "Van de Sompel, Nelson, Sanderson", year: 2013, url: "https://www.rfc-editor.org/rfc/rfc7089", doi: "10.17487/RFC7089", supports: "Original Resource, Memento", verified: true, verified_how: "Crossref; URL 200; s1.1 read"}
- {id: S16, field: prompts as programs, title: "DSPy", authors: "Khattab et al.", year: 2023, url: "https://arxiv.org/abs/2310.03714", doi: null, supports: "Demonstrations, metric-driven compiling", verified: true, verified_how: "arXiv 200; abstract read"}
- {id: S17, field: prompt evolution, title: "Prompting in the Wild", authors: "Tafreshipour et al.", year: 2025, url: "https://arxiv.org/abs/2412.17298", doi: null, supports: "1,262 changes, 21.9% documented", verified: true, verified_how: "arXiv 200; abstract read"}
- {id: S18, field: prompts as programs, title: "Prompts Are Programs Too!", authors: "Liang, Lin, Rao, Myers", year: 2025, url: "https://arxiv.org/abs/2409.12447", doi: null, supports: "Prompt programming", verified: true, verified_how: "arXiv 200; FSE 2025 listing"}
- {id: S19, field: corpus linguistics, title: "Corpus and Text: Basic Principles", authors: "Sinclair", year: 2004, url: "https://users.ox.ac.uk/~martinw/dlc/chapter1.htm", doi: null, supports: "Corpus definition", verified: true, verified_how: "URL 200; definition read"}
- {id: S20, field: provider docs, title: "Langfuse Prompt Version Control", authors: "Langfuse", year: 2026, url: "https://langfuse.com/docs/prompt-management/features/prompt-version-control", doi: null, supports: "Label behaviour", verified: true, verified_how: "URL 200; read 2026-10-13"}
```

## Search trail

1. Read `episode-tracing.ts` and the packet's `PREDICTIONS.md`.
2. WebSearch: prompt evolution studies, "Prompts Are Programs Too", Croissant DOI, Longpre audit, IEEE configuration item and baseline wording.
3. Parsed DCAT 3, DCMI Terms, IFLA LRM PDF, and the Data Statements, Hutchinson, Datasheets and Model Cards PDFs.
4. WebFetch: Langfuse version control, Croissant spec, RFC 7089, Sinclair, DSPy, Data Cards, SEBoK.
5. Crossref checked 12 DOIs. All arXiv abs pages and URLs returned 200.
6. Crossings left to other lanes: `prov:wasRevisionOf` and dataset runs (provenance), scores (observability), story item governance (Indigenous data governance), LRM's "sign" (linguistics).

LANE-COMPLETE L4
