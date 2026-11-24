# STATUS

## What is built

Nothing. Proposed on 2026-11-23 from Guillaume's email of that day.

## What exists that it builds on

- One published comment: `observation:2626dde3-7ade-4e9e-84cb-e4834424d23c` on Episode 92 (miadi-chronicle://92).
- The connector's reads and its observation write (`get_evidence`, `list_records`, `get_context`, `append_observation`), with idempotency by key.
- `GET /api/chronicle/catalog`, built for a host that holds no chronicle.
- The file route, which serves media by byte range to a signed-in request.
- The chronicle's resolver, which reads both written forms of an episode's number.
- The arrival wall and its seat rule.
- The research packet `miadi-foundation:issue-kinds-and-report-models`.

## What is not yet

- Guillaume's reading of the specification, and D1 to D11.
- W1, the bug: references compared by what they name. It needs no decision.
- W2 to W8: the comment as data, its read, its publication with a dry run and a withdrawal, the episode's page, the wall, the list of episodes and the media grant.
- W9: the Space recorded as a prototype and its compositions confirmed with Gérico and Sugi.
- W10: the connector's README for a Space's builder.
- The templates in `.github/ISSUE_TEMPLATE/`, and the labels of D8.
- The step proposed to `structural-issue-authoring`, in jgwill/etc-claude-code.
- Drawings. No composition is drawn.
- The record of this export in an episode. No episode prompted this work, so no `episode.yaml` lists it.

## The one question the work could not settle

In "l'espace qui a été créé dans Muse", is Muse the product Gérico built the Space in, and what are the Space's two addresses: where it is used, and where it is edited? Step 2 of section 6.1 and W9 wait for the answer.

## Not verified

See `01-current-reality.md`, section 11.

## Tracking

The issue that carries this specification is named on the line added below when it is opened.
