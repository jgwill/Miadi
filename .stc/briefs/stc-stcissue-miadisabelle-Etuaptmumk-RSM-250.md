# Work brief — 🦅 Ceremony of Inquiry · miadisabelle/Etuaptmumk-RSM#250

You are in a worktree at `/a/ws/miadisabelle/Etuaptmumk-RSM-iaip-iq-250`, branch
`inquiry/iaip-iq-250`, from `main` at `b448238`.

Issue: https://github.com/miadisabelle/Etuaptmumk-RSM/issues/250
Ceremony: `ceremony:1785171237731:o31tk` (medicine wheel, EAST, tobacco and cedar)
Lineage: this belongs to **Episode 297** — Mino-Bimaadizi-Daa, the STC bot
ceremony — because the questions came from that entity's third day.

## What you are doing

Issue #250 gathers fifteen open questions in five groups: relation (what may
name what), place (where things live), reach (what an agent can touch),
governance (who may wake whom), and measure (does the design hold). **Read the
issue in full before anything else.** It is the source; this brief only says
where the work lands.

You are not answering all fifteen. You are giving them an **academic
grounding** — finding the fields that already study these questions, so the
house stops re-deriving from scratch what disciplines have spent decades on.

## Where it lands

```
$MIADI_INQUIRY_ROOT/ep297-260727-8a45a4b3-77a8-41d3-89da-8786fe034da4/
```
Absolute: `/src/IAIP/prototypes/artefacts/ep297-260727-8a45a4b3-77a8-41d3-89da-8786fe034da4/`

`ep297` because the inquiry descends from Episode 297, not because it is a new
episode. Do not invent a new episode number.

## How

**Use the `deep-research-foundations` skill.** It is the house contract for
this shape of work — repository-local `foundations/<topic>/` packets with
academic grounding, provenance discipline, source ledgers, gap analysis, and
synthesis that travels across repos. Follow it rather than improvising a
structure; that is the whole reason it exists.

**Then produce a visualization of the academic fields and how they relate.**
Which disciplines touch these questions, where they overlap, and where a
question in #250 sits between two fields with no bridge. The companion skill
`foundation-visualization` generates a publishable artefact from a foundations
packet — prefer it over hand-rolling a page.

Candidate fields, offered as a starting point and not a boundary — correct
them from the sources, do not take them on faith: distributed systems and
consensus (§III reach), capability security and the confused-deputy problem
(§IV governance, and the ungated route in `jgwill/Miadi#564`), CSCW and
articulation work (§IV, who may wake whom), knowledge representation and
upper ontologies (§I, what may name what), Indigenous research methodologies
and relational accountability — Wilson, Kovach, Absolon (the frame the whole
house is built in), narratology and hypertext theory (§II, episode-to-book),
and organizational learning on how systems record what they left undone (§V).

## Discipline

**Provenance or nothing.** Every claim carries the source that supports it. A
field named without a work behind it is a guess wearing a lab coat. If you
cannot ground a question in an existing literature, **say so** — an honest gap
is a finding, and #250 was written to hold questions, not to be answered
prematurely.

**Do not resolve the human decisions.** Groups I, II and IV of #250 contain
choices that belong to William. You may map what a field would say about such
a choice; you may not make it.

**Do not create or comment on GitHub issues.** Opening your own PR is fine.

## When you are done

Commit against the issue and push the branch. In the commit body or PR body,
write:

> @stcgoal I am done working on miadisabelle/Etuaptmumk-RSM#250 — the
> foundations packet and the field visualization are at
> `$MIADI_INQUIRY_ROOT/ep297-260727-8a45a4b3-77a8-41d3-89da-8786fe034da4/`.

Then record the receipt:

```
/a/src/Miadi-18/scripts/stc-triage-key.sh \
  'stc:triage:miadisabelle-Etuaptmumk-RSM:stcissue:250:done' \
  '{"verdict":"executed","what_changed":…,"fields_grounded":[…],"gaps":[…],"artefact":…,"pr":…}'
```

Report the key, the artefact path, and the PR.
