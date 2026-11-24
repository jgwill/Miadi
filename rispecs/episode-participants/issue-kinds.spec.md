# Issue kinds: which kind a new issue is, and what it carries

Proposed on 2026-11-23 with `SPEC.md`, for issues in miadisabelle/mightyeagle and in jgwill/Miadi. The eight templates of section 5 are installed in jgwill/Miadi, `.github/ISSUE_TEMPLATE/`, since `37cf3b78` (2026-11-23), on Guillaume's word that the factory's production main branch is "okay to store anything relative to templating". They reach miadisabelle/mightyeagle when the fork next absorbs upstream `main`. No label was created. Grounding: `miadi-foundation:issue-kinds-and-report-models` (`foundations/issue-kinds-and-report-models/`). Its kinds K1 to K8 and its findings F1 to F12 keep their codes here.

Guillaume, 2026-11-23:

> si on fait une suggestion d'amélioration, cela va être différent de si on demande l'ajout d'une nouvelle fonctionnalité. Évidemment son fait le rapport d'une erreur, c'est un autre modèle aussi. Ça peut aider d'avoir ces différents modèles pour être capable de savoir dans quelle catégorie d'issue dans le repo miadisabelle/mightyeagle on se situe.

## Desired outcome

- A person or an agent about to file an issue runs one short test and knows its kind.
- The kind decides what the issue carries, inside the five sections every issue here already has.
- The kind is written on the issue, confirmed by a reader, and corrected when the issue closes.

## Current reality

27 issues, 25 without a label, no template, three issue types set on no issue (`01-current-reality.md`, section 10). The house skill `structural-issue-authoring` gives an issue its five sections and no kind.

## Structural tension

Issues here are shaped with care and are not typed. A reader cannot tell from an issue whether to reproduce something, judge a need or measure a quality. The kind, decided before writing, tells the author which facts to gather and tells the reader which act is asked.

## 1. The kinds

| code | kind | the reader's act | named here as |
|---|---|---|---|
| K1 | Bug report | see the failure again, then repair | bug report |
| K2 | Improvement suggestion | measure a quality before and after | improvement suggestion |
| K3 | Feature request | judge a need | feature request |
| K4 | Task | do a piece of work and prove it done | task |
| K5 | Documentation | correct what a reader reads | documentation |
| K6 | Question | answer | inquiry |
| K7 | Change proposal | decide on a document, then file its parts | specification proposal |
| K8 | Security vulnerability | handle in private | security |

K6 and K7 take the house's own names. An inquiry is a question the factory keeps open with its sources, as `packages/inquiry-weave` and the connector's `open_inquiry` already do. A specification proposal is a change whose document is a folder under `rispecs/`.

## 2. How to decide

Run the tests in order. The first one that answers yes gives the kind. `KT` is a kind test.

| code | test | yes gives |
|---|---|---|
| KT1 | Could the details help someone harm the system or the people in it? | K8, security |
| KT2 | Does it ask for nothing to change? | K6, inquiry, when it is an open question. A record of what happened is not an issue (D10) |
| KT3 | Does something fail to do what is written? Write three things: what was observed, what was expected, and where the expectation is written (a document, a tool's description, a specification, or the earlier behaviour). If the third cannot be written, the answer is no | K1, bug report |
| KT4 | Is a document people read the only thing that changes? | K5, documentation |
| KT5 | Would no participant, reader or operator notice a change in behaviour? | K4, task |
| KT6 | Can the person or agent it is for already reach the outcome today? When its parts answer differently, it is several issues: go to KT7 | yes: K2, improvement suggestion. no: K3, feature request |
| KT7 | After KT6: does it need more than one issue, a decision someone holds, or a new family of records, routes or pages? | K7, specification proposal, with its parts filed as K1 to K5 |

Rules that go with the tests:

1. **One kind per issue.** An issue that answers yes twice is two issues.
2. **A failure only the author expected is not a bug.** "Users tend to consider every problem as a bug" (F3). When KT3's third line cannot be written, go on to KT6.
3. **Improvement or feature is decided by KT6 alone**, and by nothing else: not the size, not the amount of code. The capability exists for that actor, or it does not. This is the boundary reporters miss most (F3).
4. **The author proposes, a reader confirms, the closer corrects.** The author writes the kind and the test that gave it. The first reader who knows the code confirms or changes it. Whoever closes the issue sets the kind from the work that was done (F3).
5. **A bug found inside a proposal is filed apart, first.** It needs no decision.

### Worked on this thread

| what was said | test | kind |
|---|---|---|
| "le connecteur doit apprendre que les deux écritures nomment le même épisode" (the factory's reply) | KT3: `get_evidence` says it returns "the connector records that cite it", and for `miadi-chronicle://092` it does not | K1 |
| "la page de l'épisode ne montre pas encore les observations" (the factory's reply) | KT3: nothing written says the page shows them. KT6: a reader of the page cannot see one | K3 |
| "Ça fera une bonne suggestion d'amélioration du connecteur" (Guillaume, on comments) | KT7: it needs several issues and holds decisions. Its parts by KT6: two improvements (W2, W3), five features (W4 to W8), and one bug beside them (W1) | K7 |

Guillaume's word fits two of the parts exactly: a comment can be left today (W2) and an episode's files can be listed today (W3). The other parts give a participant something they cannot do at all.

## 3. How the kind is written on the issue

With what the fork has today, and no new label:

| kind | first line of the body | issue type | label that exists |
|---|---|---|---|
| K1 | `Kind: bug report (KT3)` | Bug | `bug` |
| K2 | `Kind: improvement suggestion (KT6)` | Feature | `enhancement` |
| K3 | `Kind: feature request (KT6)` | Feature | `enhancement` |
| K4 | `Kind: task (KT5)` | Task | none |
| K5 | `Kind: documentation (KT4)` | Task | `documentation` |
| K6 | `Kind: inquiry (KT2)` | none | `question` |
| K7 | `Kind: specification proposal (KT7)` | Feature | `enhancement` |
| K8 | `Kind: security (KT1)` | Bug | none |

The first line carries the kind, because three issue types and nine default labels cannot (F9). K2, K3 and K7 share one type and one label today. D8 proposes the labels that would tell them apart.

## 4. What each kind carries, in the five sections

The five sections are those of `structural-issue-authoring`: Context, Desired State, Action Steps, Structural Tension, Related. A kind does not add sections. It says what the first two hold.

| kind | Context holds | Desired State holds |
|---|---|---|
| K1 | what was observed, the steps to reproduce, where (version or commit, host, account, client), the evidence word for word, since when | what was expected, and where that expectation is written |
| K2 | the capability as it is and where it lives, the evidence that it works as described, the quality that falls short, how it is observed today, who meets it and how often | the same capability with the quality's new measure, and what stays the same |
| K3 | who cannot do what today, why it is needed, one scenario | what will exist for that person or agent, and how someone will verify it |
| K4 | the piece of work, and why now | the check that proves it done, and what does not change in behaviour |
| K5 | the document and section, what a reader could not do or understood wrongly, who the reader is | the correct statement and its source |
| K6 | what is known, with its sources | the question in one sentence, what an answer makes possible, who can answer |
| K7 | the current reality, by its file. The specification, the research and the decomposition, by their paths | what will exist when the specification is accepted |
| K8 | one sentence at a high level. Never the details | the same sentence turned around. The details are held in private, and the issue says by whom |

Two rules on length, both from the research:

- A template asks only what that kind's reader uses. Contributors' first complaint about templates is "excessive and irrelevant information request" (F8).
- A feature request is completed in two moments (F5). Its template separates what is due at filing from what is due before work starts.

## 5. The templates

Markdown templates, one per kind. Issue forms are not proposed: they are in public preview, and their required fields apply to public repositories only, while both repositories are private (F9). Each file lives in `.github/ISSUE_TEMPLATE/` on the default branch. The files in jgwill/Miadi were written from the blocks below by a script, unchanged.

Every title states the desired state or the tension, never a component's name, as `structural-issue-authoring` says. Every reference is written `owner/repo#number`.

### `1-bug-report.md`

```markdown
---
name: Bug report
about: Something does not do what its description, its documentation or its earlier behaviour says
labels: bug
type: Bug
---
Kind: bug report (KT3)

## Context

**Observed.**

**Steps to reproduce.**
1.

**Where.** <!-- version or commit, host, account or tier, client -->

**Evidence.** <!-- the error word for word, record ids, the command and its output -->

**Since when.** <!-- the last time it worked, if it did -->

<!-- Keep what you saw apart from what you suppose. -->

## Desired State

**Expected.**

**Where that is written.** <!-- file and line, a tool's description, a specification section, or the earlier behaviour -->

## Action Steps

- [ ] Reproduce from the steps above

## Structural Tension

<!-- One or two sentences: what is observed, against what is written. -->

## Related
```

### `2-improvement-suggestion.md`

```markdown
---
name: Improvement suggestion
about: Something that exists and works as described could be better on a quality you can name
labels: enhancement
type: Feature
---
Kind: improvement suggestion (KT6: the outcome can be reached today)

## Context

**The capability today, and where it lives.** <!-- the tool, page, route or command -->

**It works as described.** <!-- evidence. If it does not, this is a bug report -->

**The quality that falls short.** <!-- speed, reliability, how easily a thing is found, clarity of a message, accessibility, agreement with a specification -->

**How it is observed today.** <!-- a number or one concrete example -->

**Who meets it, and how often.**

## Desired State

**The same capability, with:** <!-- the quality's new measure, or the example as it will read -->

**What stays the same.**

## Action Steps

- [ ]

## Structural Tension

## Related
```

### `3-feature-request.md`

```markdown
---
name: Feature request
about: A person or an agent cannot do something at all today
labels: enhancement
type: Feature
---
Kind: feature request (KT6: the outcome cannot be reached today)

## Context

**Who cannot do what today.**

**Why it is needed.**

**One scenario.** <!-- who, starting where, wanting what -->

## Desired State

**What will exist, for whom.**

**How someone will verify it.**

## Action Steps

- [ ]

<!-- Due before work starts, not at filing: its importance beside other requests, the alternatives considered, a possible solution, a sketch of the screen. -->

## Structural Tension

## Related
```

### `4-task.md`

```markdown
---
name: Task
about: A piece of engineering work that changes no behaviour anyone would notice
type: Task
---
Kind: task (KT5)

## Context

**The piece of work.**

**Why now.**

## Desired State

**Done when.** <!-- the check that proves it -->

**What does not change.**

## Action Steps

- [ ]

## Structural Tension

## Related
```

### `5-documentation.md`

```markdown
---
name: Documentation
about: A document is missing, unclear or out of date
labels: documentation
type: Task
---
Kind: documentation (KT4)

## Context

**The document and the section.**

**What a reader could not do, or understood wrongly.**

**Who the reader is.**

## Desired State

**The correct statement, and its source.**

## Action Steps

- [ ]

## Structural Tension

## Related
```

### `6-inquiry.md`

```markdown
---
name: Inquiry
about: An open question the factory keeps, with the sources it rests on
labels: question
---
Kind: inquiry (KT2)

## Context

**What is known, with its sources.**

## Desired State

**The question, in one sentence.**

**What an answer makes possible.**

**Who can answer.**

## Action Steps

- [ ]

<!-- It closes when it is answered. The closing comment names the answer and the issues it led to. -->

## Structural Tension

## Related
```

### `7-specification-proposal.md`

```markdown
---
name: Specification proposal
about: A change that needs several issues or a decision someone holds, written as a folder under rispecs/
labels: enhancement
type: Feature
---
Kind: specification proposal (KT7)

## Context

**Current reality.** <!-- the file that holds the measures, and three lines of it -->

**The specification.** <!-- rispecs/<topic>/SPEC.md, at which commit -->

**What it rests on.** <!-- the research packet, the decomposition folder, the person's words -->

## Desired State

**What will exist when it is accepted.**

## Action Steps

<!-- The decisions first, each with who holds it. Then each part with its kind. A bug among them is filed apart, first. -->
- [ ] D1 …, held by …
- [ ] W1 (bug report) …
- [ ] W2 (improvement suggestion) …

## Structural Tension

## Related
```

### `8-security.md`

```markdown
---
name: Security
about: Something that could help someone harm the system or its people. One sentence only
type: Bug
---
Kind: security (KT1)

## Context

<!-- One sentence at a high level. No path, no request, no value that would let someone repeat it. -->

## Desired State

## Action Steps

- [ ] The details are held in private by: <!-- who, and where -->

## Structural Tension

## Related
```

### `config.yml`

```yaml
blank_issues_enabled: true
```

Blank issues stay on. Agents and maintainers file through the command line and the API, and a template pre-fills GitHub's web page only. No contact link is proposed: a question is kept here as an inquiry (D9).

## 6. Where the model lives for an agent

Most issues here are written by agents with `gh issue create`, which starts from a body the agent wrote. So the templates alone do not reach them. Two places carry the same model:

1. **The authoring skill.** `structural-issue-authoring` gains one step before its five questions: run KT1 to KT7, write the kind line, then fill Context and Desired State as section 4 says for that kind. That skill is authored in jgwill/etc-claude-code. The change is proposed there, not made here.
2. **The actions issue of an inquiry.** `inquiry-weave` asks for "a label naming its type (--actions-label)". The table of section 3 is the answer to give it.

## 7. The first two tests

miadisabelle/mightyeagle#34, the issue that carries `SPEC.md`, is the first issue classified this way. Its result is in `STATUS.md`. The test changed one thing here: KT6 now says where a request goes when its parts answer differently.

jgwill/Miadi#1092 is the second. It is the same kind, K7. Upstream has a label that says it, `specs`, so there the label and the first line agree. That is what D8 would give the fork.

## 8. Decisions, held with a recommendation

The codes continue those of `SPEC.md`.

| code | decision | recommendation | who holds it |
|---|---|---|---|
| D8 | The labels that would tell K2, K3 and K7 apart, and name K6 and K8 | Four labels: `improvement`, and upstream's own names `inquiry`, `specs` and `security`, which jgwill/Miadi already has. `enhancement` then means a feature request | Guillaume |
| D9 | An open question kept as an issue, when large projects send questions out of their tracker | Keep it. The fork and `inquiry-weave` already do. An inquiry closes when it is answered, and names what it led to | Guillaume |
| D10 | A record of what happened (a session report, a day's chronicle, a review) filed as an issue | No new ones. A record lives in its episode, and each change it found is filed with its kind and cites it. The research found no model for a record as an issue | Guillaume |
| D11 | The templates, installed in jgwill/Miadi on 2026-11-23 on Guillaume's word, kept as they are, changed or removed | Keep them while D8 to D10 are open, and change them when those are decided. `git rm -r .github/ISSUE_TEMPLATE` removes them. Upstream's own labels `inquiry`, `specs` and `security` are not used in the files yet, so the same files work in the fork | Guillaume |
