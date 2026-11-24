# Context layer

Date context: written 2026-11-23. Every external source was fetched that day.

## Terms

| term | meaning here |
|---|---|
| issue | one record in a project tracker. It may ask for a change, ask a question, or record something |
| kind | what an issue asks of its reader. Kinds are K1 to K8 in `synthesis.md` |
| report model | the set of things an issue of one kind must carry so its reader can act |
| bug, defect | used as one word. Mozilla says "defect", GitHub says "bug" |
| observed behaviour, expected behaviour, steps to reproduce | the three elements of a bug description, abbreviated OB, EB and S2R by Chaparro et al. (2017) |
| corrective, adaptive, additive, perfective, preventive | the maintenance categories as the SWEBOK Guide v4.0a states them, citing ISO/IEC/IEEE 14764 |
| issue template | a file in `.github/ISSUE_TEMPLATE` that pre-fills a new issue in GitHub's web page. A Markdown template is free text. An issue form is a YAML file that renders fields |
| issue type | GitHub's own typed field on an issue. The defaults are Task, Bug and Feature |
| triage | the reading of a new issue by someone who knows the project, which confirms or corrects its kind |

## Fields

Four fields, each with its own sources. A source belongs to one field.

| field | question it answers | sources |
|---|---|---|
| Empirical software engineering on issue reports | What do reports contain, what do developers need, how often is the kind wrong? | Bettenburg 2008, Zimmermann 2010, Chaparro 2017, Herzig 2013, Antoniol 2008, Heck and Zaidman 2017, Li 2023, Sülün 2024, Kallis 2019, NLBSE 2022 |
| Software maintenance and its standards | Which kinds of change exist, whatever the tracker calls them? | SWEBOK Guide v4.0a, Swanson 1976, ISO/IEC/IEEE 14764, IEEE 1044, ISO/IEC 25010 |
| Issue tracker practice | What do the platform and large projects actually offer and ask? | GitHub Docs (seven pages), Mozilla (two pages), Kubernetes (five files and pages), Tatham 1999, Conventional Commits 1.0.0 |
| Change proposal processes | What happens when a request is too large for one issue? | Rust RFCs README, Kubernetes KEP README, Wake 2003 |

A fifth group is local and is not a field of research: the repository's labels, issue types and issues as measured, the `structural-issue-authoring` skill, `packages/inquiry-weave`, and the repository's security rule.

## Source quality rules

1. A claim in `synthesis.md` names its source by ledger id.
2. `verified: true` means the page, the paper's PDF or the record was fetched on 2026-11-23 and the stated claim was read in it.
3. `checked: record` means only the bibliographic record was read (Crossref or OpenAlex). The claim it supports is then limited to what the record or its abstract says.
4. `verified: false` means the source refused the fetch. Nothing in the synthesis rests on such a source alone.
5. Numbers are quoted from the paper's own text, with the table or section when the paper gives one.

## How each source was checked

| way | sources |
|---|---|
| paper read from its PDF, converted to text | Herzig 2013 (Saarland University copy), Bettenburg 2008 (author's copy), Heck and Zaidman 2017 (TU Delft repository, open access), Sülün 2024 (Bilkent repository, CC BY 4.0), Li 2023 (the peer-review manuscript on an author's page), SWEBOK Guide v4.0a (IEEE Computer Society) |
| abstract read from an open record | Chaparro 2017, Antoniol 2008 (OpenAlex), NLBSE 2022 and Kallis 2019 (Semantic Scholar) |
| bibliographic record only | Zimmermann 2010 (Crossref), Swanson 1976 (OpenAlex) |
| web page read | GitHub Docs, Mozilla, Kubernetes, Rust, Wake, Tatham, Conventional Commits |
| measured on the repository | issue types, labels, visibility, templates and issues of miadisabelle/mightyeagle, labels of jgwill/Miadi |
| refused the fetch | iso.org (HTTP 403 on every page), standards.ieee.org (answered with a different standard) |

Two cautions on provenance:

- Li et al. was read in its manuscript for peer review, not in the printed article. The abstract is quoted from that manuscript. The volume, issue and pages come from Crossref.
- The text of each PDF came from `pdftotext -layout`. Two-column pages interleave, so every figure quoted here was read on the line where it stands in a table or a sentence.

## Placement

- The packet lives in this repository, `foundations/issue-kinds-and-report-models/`, because the issues it informs are filed here.
- It is not specific to miadisabelle/mightyeagle. jgwill/Miadi and the other Miadi repositories file issues the same way. A registry or crosswalk entry for them is not written.
- EURY/QMD is offline (repository `AGENTS.md`), so the packet is not indexed there.
- The packet is on jgwill/Miadi `main` since `8226217a` (2026-11-23), at Guillaume's request for a trace upstream. `release.mjs` was not run, so `@miadi/foundations` does not carry it yet. The mission that implements the specification lists that release as its first step.

## Related

- `rispecs/episode-participants/issue-kinds.spec.md`: the decision procedure and the proposed templates built on this packet.
- `rispecs/episode-participants/SPEC.md`: the specification whose proposed changes are the first things classified with it.
- `.pde/2611231948--9e89bb00-e03e-4e85-98d8-fe47284b00ce/`: the decomposition of Guillaume's email that asked for this research.
- `/etc/claude-code/skills/structural-issue-authoring/`: the five sections every issue here already has.
- `foundations/personas-capabilities-and-research-stewardship/`: who answers for a packet.
