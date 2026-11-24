# issue-kinds-and-report-models

Grounds the kinds of issue a project tracker distinguishes and what a report of each kind must carry: a bug report, an improvement suggestion, a feature request, and the other kinds the sources name (task, documentation, question, change proposal, security vulnerability). It was asked for by Guillaume on 2026-11-23, so that a person or an agent filing an issue in miadisabelle/mightyeagle knows which kind it is.

| | |
|---|---|
| address | `miadi-foundation:issue-kinds-and-report-models` |
| date | 2026-11-23 |
| method | `deep-research-foundations`: five fetch lanes on named sources, then the papers read from their own PDF, then a measurement of the repository |
| verification | mixed: 34 external sources, 31 checked at their source on 2026-11-23 (4 by abstract and 2 by bibliographic record only), 3 carried unverified. 5 local sources measured ([`source-ledger.yaml`](./source-ledger.yaml)) |
| grounds | issues of miadisabelle/mightyeagle, the `structural-issue-authoring` skill, `packages/inquiry-weave` (the inquiry and its actions issue) |
| specifications | `rise://miadisabelle/mightyeagle/rispecs/episode-participants/issue-kinds.spec.md` |
| tracking | the issue named in `rispecs/episode-participants/STATUS.md` |
| written by | Mia, a T8 seat on Claude Fable 5.2, for the factory mail seat |

## Verdict

Guillaume's three models are real and separate in the research. Herzig, Just and Zeller (2013) classified 7,401 closed issue reports by the maintenance work each one needed, and their categories put a bug, a feature request and an improvement request in three different places:

- A **bug** is corrective work: the code had to change in meaning to repair a failure.
- A **feature request** adds functionality that did not exist.
- An **improvement request** makes existing functionality handle or perform better, with no new functionality and no defect.

GitHub's defaults do not keep the third one apart. The label `enhancement` and the issue type Feature both cover "new feature or request", and most public projects ship two templates, one for bugs and one for features. So the kind Guillaume names first, the improvement suggestion, is the one a default GitHub repository cannot express, and it is also the kind reporters get wrong most often: more than 60% of the reports filed as improvements in that study were another kind.

Each kind carries different things because each asks the reader for a different act. A bug report lets someone see the failure again. A feature request lets someone judge a need. An improvement suggestion lets someone measure a quality before and after.

Five more kinds are named by the sources and are already present in the fork's 27 issues under other words: task, documentation, question, change proposal and security vulnerability. [`synthesis.md`](./synthesis.md) gives all eight, K1 to K8, with what each must carry and which source says so.

## Read in this order

1. [`synthesis.md`](./synthesis.md): the kinds K1 to K8, the findings F1 to F12, the cautions and what is not grounded.
2. [`intent-understanding.md`](./intent-understanding.md): why the packet exists and which decisions it supports.
3. [`context-layer.md`](./context-layer.md): terms, fields, how each source was checked, placement.
4. [`source-ledger.yaml`](./source-ledger.yaml): every source with its URL or DOI, what it supports and whether it was read.

## What this packet is not

- It is not the decision procedure or the templates. Those are proposals, and they are in `rispecs/episode-participants/issue-kinds.spec.md`.
- It is not a reading of the standards. ISO/IEC/IEEE 14764, IEEE 1044 and ISO/IEC 25010 refused automated fetches. What is said about maintenance categories comes from the SWEBOK Guide v4.0a, which was read and which cites 14764.
- It does not study how agents file issues. No source read here does. The studies are about people reporting to large public projects.
