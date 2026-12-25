# Follow-up: how one universe relates to another

Date: 2026-12-24
Written by the coordinating agent (Claude Opus 5.6), from Guillaume's take 261224215058 in Episode 587 (miadi-chronicle://587): "when I look at a TV show from different series sometime characters come in from another universe", and "as part of my episode I might go see some of Jerry's episode content and somehow there's going to be an influence".
Sources: 9 (`relations-between-universes.sources.yaml`), 8 opened. Two measurements in the wheel's code and data.

Already known, and not repeated: a series can be set in the world of another universe (`serial-form-and-cataloguing.md`, SF1, SF2, SF11), and a maker is asked before their character is used (`shared-worlds-and-who-decides.md`, SW3).

## The answer

1. There are four different relations, and they should not share one word: **cites**, **was influenced by**, **is visited by**, **is set in the world of**.
2. An influence is a statement by the one who was influenced. It needs nobody's agreement to be true.
3. A visit uses something another person made. It waits for their yes, and the character still belongs where it came from.
4. Each side writes only in its own store. The one who agrees keeps their own agreement, and can withdraw it.

## Findings

### The four relations

**RU1. Influence and citation are recorded apart.** The library reference model has a relation between works "where the content of the first served as the source of ideas for the second". *West Side Story* is inspired by *Romeo and Juliet* (RUS01). Wikidata keeps "inspired by", "influenced by", "based on" and "cites work" as four properties (RUS02).

**RU2. One does not show the other.** A study of articles in biogeography found "that most of the influence is not cited" (RUS03, abstract). A citation says that a reader is sent somewhere. It does not say that the work was shaped by it.

**RU3. Taking an idea and taking the words are two things.** The library model separates being inspired by a work from transforming it into a new one (RUS01). The WIPO Copyright Treaty says that protection "extends to expressions and not to ideas" (RUS04). An influence that takes text, music or images is no longer only an influence. This is a report of what the treaty says, not legal advice.

**RU4. A character has a home, and appearances.** Wikidata has one property for the narrative a character comes from, and another for the works it is present in (RUS02). An appearance elsewhere does not change the first.

**RU5. A visit needs both sides, and can stop at any time before it is shown.** *JLA/Avengers* was planned for May 1983 by two publishers. After 21 pages were drawn, editorial disputes stopped it. It appeared twenty years later, and counts as canon for both (RUS05, a secondary source). In the Wild Cards books, a character's creator reads the pages and may refuse (SW3).

### Holding a relation between two places that do not share a store

**RU6. The writer keeps the link, and the other side checks it.** In Webmention, a page that links to another tells it so. The receiver "MUST" look at the source to confirm the link before using it, and "MAY moderate Webmentions before publishing them". When the source is gone, the mention is deleted or marked (RUS06).

**RU7. The agreement is a separate thing, kept by the one who gives it.** A proposal for quotations between independent social servers makes each approval an object of its own, held by the quoted author. The quotation points to it. The author withdraws it by deleting it. Readers' servers treat a quotation with no valid approval as not approved (RUS07). It is a draft, and Mastodon has used it since version 4.4.

**RU8. An agreement must not tell what it is about.** In the same proposal the approval "MUST NOT embed" the quoting text, "to avoid possible information leaks" (RUS07).

**RU9. Withdrawing depends on good will.** The proposal says that a server of bad intent could keep showing what was withdrawn (RUS07). Between people who know each other it works. It is not a lock.

**RU10. A relation that carries words, a date and a state is a thing, not a line.** The web standards body recommends making the relation itself a record when it has properties of its own (RUS08). A second standard points to a work together with a fingerprint of the version that was seen (RUS09).

### Measured in the factory on 2026-12-24

**RU11. The medicine wheel cannot hold a line between two stores.** It refuses an edge when one end is not a node of the same store. Its own words are "both ends must exist before a thread is woven".

**RU12. An ordinary edge is one for each pair.** A second relation from the same episode to the same other one replaces the first, unless it is one of the kinship relations. An episode that cites another and was also influenced by it would keep only the last one written. Of 1,858 edges, 13 say `cites`, and none says that an episode was influenced by another.

## What it asks of a design

| code | ask | rests on |
|---|---|---|
| RUA1 | four named relations, and each can stand beside the others for the same two episodes | RU1, RU2, RU12 |
| RUA2 | an influence is stated by a maker of the influenced work, in their words, and holds with no agreement | RU2, RU3 |
| RUA3 | when text, music or an image is taken, ask, as for any use of another's work | RU3, SW3 |
| RUA4 | a visit is shown to readers only once the maker of the character and the owner of its universe agree | RU5, SW3 |
| RUA5 | the character keeps one home. What happens during a visit binds its home only if the owner says so | RU4, RU5, SW2 |
| RUA6 | the relation is a record in the store of the one who writes it, holding the other's identifier and the version seen | RU6, RU10, RU11 |
| RUA7 | the agreement is a record in the store of the one who gives it, with no title in it | RU7, RU8 |
| RUA8 | telling the other side is an act of the writer, because a notice reveals that the writer's universe exists | RU8, PR8 |
| RUA9 | the state of both records is read at the moment a page is shown | RU6, RU7, PR4 |

## A proposal that was tested

Mia proposed that the side that was influenced or visited writes the edge with the other's id, and that the other side shows it only when its owner accepts.

- **Holds:** the influenced side writes, and the other side shows nothing until its owner accepts (RU6).
- **Changes for a visit:** the yes comes before the readers see the episode, and not only before the other side shows it (RU5, SW3).
- **Changes in the wheel:** it cannot be an edge (RU11, RU12). It is a record on each side.
- **Adds:** the other side is not told by itself, because the notice would reveal a universe its owner may keep unknown (RU8, PR8).

## Cautions

- RU2 rests on an abstract about one science. It shows that citation is a poor measure of influence, and gives no figure for stories.
- RU6 to RU9 come from public social networks. Two people who know each other can also simply talk.
- What a community holds about its own stories, beings and places is not a "character" to be lent by an agreement between two owners. The rules for another authority apply first (PR19 to PR22).
- A real person who appears in an episode is not a visit. Their consent is a matter of `../reciprocal-session-sharing-and-steering/consent-and-third-party-material.md`.

## Not done

- Court decisions on characters in Canada refused automated reading, and none is cited.
- No study of crossovers between small independent makers was found in this short pass.
