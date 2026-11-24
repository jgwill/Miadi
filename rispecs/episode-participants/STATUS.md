# STATUS

Asked by Guillaume (William) on 2026-11-23, by email to the factory and then by a steer typed into the T8 session. Both are in the PDE folder `.pde/2611231948--9e89bb00-e03e-4e85-98d8-fe47284b00ce/`, which is the hub of this work: his words, the two decompositions, each settlement, the run notes and the next steps.

## What is built

No connector or app code. The specification is proposed.

Installed on 2026-11-23, on Guillaume's word: the eight issue templates of `issue-kinds.spec.md`, in jgwill/Miadi `.github/ISSUE_TEMPLATE/` (`37cf3b78`). They are not in miadisabelle/mightyeagle until the fork absorbs upstream `main`.

## Where it is

| repository | branch | what | commits |
|---|---|---|---|
| miadisabelle/mightyeagle | `main` | the specification, the packet, the PDE folder | `aaaa32ed`, `ec273c9e`, `6d7ace06`, `4c4d3354` and those that follow |
| jgwill/Miadi | `main` | the same, cherry-picked, and the templates | `c096d189`, `0c72706d`, `6a362135`, `8226217a`, `37cf3b78` and those that follow |

## Tracking

- jgwill/Miadi#1092 carries the specification, the packet, the decomposition and the templates upstream.
- miadisabelle/mightyeagle#34 carries them in the fork. It was opened first, with the specification on the fork's `main` at `aaaa32ed`.

## What exists that it builds on

- One published comment: `observation:2626dde3-7ade-4e9e-84cb-e4834424d23c` on Episode 92 (miadi-chronicle://92).
- The connector's reads and its observation write (`get_evidence`, `list_records`, `get_context`, `append_observation`), with idempotency by key.
- `GET /api/chronicle/catalog`, built for a host that holds no chronicle.
- The file route, which serves media by byte range to a signed-in request.
- The chronicle's resolver, which reads both written forms of an episode's number.
- The arrival wall and its seat rule, and the episode's main circle.
- The research packet `miadi-foundation:issue-kinds-and-report-models`.

## The implementation that is prepared

The factory mail seat prepared a mission on Guillaume's words of 2026-11-23: the chronicle, `_staging_for_new_episodes/mail-presence-261120/missions/episode-comments-261124/`. It is a Code Mode session on Fable 5.2 in `/a/ws/jgwill/Miadi/episode-comments-261124`, branch `feat/episode-comments-261124`. It was not launched on 2026-11-23 at 20:30 EST.

| mission step | covers |
|---|---|
| S0, this session's work in jgwill/Miadi `main` | done by this session, except `release.mjs` for the packet, which stays with the mission |
| S1, one address for one episode | W1 |
| S2, the comments of an episode: a reader, a door, a section on the episode's page | W4, W6, part of W2 |
| S3, the comment in the episode's talking circle | D12, and W7 through the circle's turns |
| S4, connector tools aligned with the Space | T3, T4, part of W5 |
| S5, the members of an episode on its page | the vocabulary of `SPEC.md`, "Member of an episode" |

Not covered by the mission: W3, W8 (the list of episodes and the media grant), W9, W10, the dry run and the withdrawal of W5, and the fifth kind of wall item for a comment by someone who has no seat.

## What is not yet

- Guillaume's reading of the specification, and D1 to D12.
- Every work item W1 to W10.
- `node packages/foundations/scripts/release.mjs`, so `@miadi/foundations` carries the packet.
- The templates in miadisabelle/mightyeagle, and the labels of D8.
- The step proposed to `structural-issue-authoring`, in jgwill/etc-claude-code.
- Drawings. No composition is drawn.
- The record of this export in an episode. No episode prompted this work, so no `episode.yaml` lists it.
- The decomposition on the platform's `/pde/` page.

## The one question the work could not settle

In "l'espace qui a été créé dans Muse", is Muse the product Gérico built the Space in, and what are the Space's two addresses: where it is used, and where it is edited? Step 2 of section 6.1 and W9 wait for the answer.

## Not verified

See `01-current-reality.md`, section 11. Section 12 holds what was measured on the live connector on 2026-11-24.

## The tests of the issue kinds

### First test: miadisabelle/mightyeagle#34

| what | result |
|---|---|
| Kind | specification proposal, K7, by KT7 |
| First line of the body | `Kind: specification proposal (KT7)` |
| Issue type | Feature, set by a second call on the issue after it was created |
| Label | `enhancement`, the only existing label near it |

What the test showed:

1. **KT6 could not answer for a request with several parts.** The parts answered differently: two can be reached today, five cannot. The test was amended the same day: when the parts answer differently, the request is several issues and goes to KT7.
2. **The fork's labels and types cannot say this kind.** `enhancement` and Feature are shared by K2, K3 and K7. Only the first line of the body tells them apart, which is what D8 is about.
3. **The template's order held.** The decisions come first with who holds each, then the ten parts with their kinds. The body is 6,524 characters. Its length comes from the seven decision lines and the ten parts, and no section was added to the five.
4. **One part is owed its own issue.** W1 is a bug report inside the proposal. Rule 5 files it apart, first. It is not filed, because the mission's own issue will name it as S1.

### Second test: jgwill/Miadi#1092

| what | result |
|---|---|
| Kind | specification proposal, K7, by KT7 |
| Issue type | Feature |
| Label | `specs`, which upstream already has and which reads "is a Specification / RISE Specs" |

What it showed: where a label for the kind exists, the label and the first line agree, and a reader can filter by it. The model's table of section 3 is written for the fork's labels. Upstream needs its own row for K6, K7 and K8.
