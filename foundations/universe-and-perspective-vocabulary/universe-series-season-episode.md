# Universe, series, season, episode: the levels, and where each word comes from

**Address:** `miadi-foundation:universe-and-perspective-vocabulary/universe-series-season-episode.md`
**Date:** 2026-12-24
**Written by:** an agent session on gaia (Claude Opus 5.6), at Guillaume's request of the same evening, in Episode 587 (miadi-chronicle://587).
**Tracking issue:** jgwill/Miadi#1264. The word "universe" itself was settled in jgwill/Miadi#676 (D1, D2).
**Goes on in:** [`../several-universes/`](../several-universes/), five research fields made the same evening. Where that packet says more, it is the one to follow.
**Specified from both:** `rispecs/several-universes/SPEC.md` in jgwill/Miadi (jgwill/Miadi#1416) and in the kit (jgwill/miadi-orchestration-kit#313).

The ruling of 2026-09-22 kept "universe" for what a creator makes. This page takes the next step: what sits inside a universe, what film, publishing, games and transmedia call each level, and which of those words the factory can use without giving one word two meanings.

Statement codes: `UF` is a fact read in a source or measured in the factory, `UR` is a reading by this session, `UQ` is a question for Guillaume. The codes of the earlier pages (F, D, GW, EF, RM, OQ) keep their meaning.

## The answer in one table

| level | in the factory | grounded in |
|---|---|---|
| **universe** | what one creator, or several together, makes: a world with an owner, that holds series | narratology and transmedia (D2, UF1 to UF4), games (UF8) |
| **series** | a titled run of episodes inside one universe, numbered from 1 | film and television registries, web vocabulary, publishing (UF5 to UF7) |
| **season** | an optional group of episodes of one series, published over one period | the same registries (UF5), with a caution (UF9) |
| **episode** | one work with its own goal | television registries (UF5), and the factory's own rule (UF11) |
| **chapter** | a part of one episode's goal | books, and the factory's own rule (UF11), with a caution (UF10) |
| **canon** | what the owner of a universe holds as part of it | Holmes readers, then Lucasfilm and the SCP community (UF12 to UF14) |

**UR1.** The Miadi Chronicle is a series. The universe that holds it has no name of its own yet. Until now one series filled the whole universe, so nothing needed to tell the two apart (UF15).

## Universe

**UF1.** A story world outlives any one story. Jenkins: transmedia stories are most often based "not on individual characters or specific plots but rather complex fictional worlds which can sustain multiple interrelated characters and their stories" (Jenkins 2007). Wolf calls such worlds "transnarrative, transmedial, and transauthorial" (Wolf 2012, `lanes/narratology.md`).

**UF2.** Klastrup and Tosca describe a transmedial world as an "abstract content system" from which stories and characters are drawn in several media (Klastrup and Tosca 2004). Only the abstract and the citation were read, not the paper.

**UF3.** A shared universe is one where several makers "independently contribute works that can stand alone but fit into the joint development" of its world (Wikipedia, "Shared universe", a secondary source).

**UF4.** Library data keeps the two relations apart. Wikidata has one property for the universe a work describes (P1434) and another for the series a work is part of (P179). A work can hold both.

**UR2.** A universe and a series answer two different questions. "Which world is this in, and whose is it?" is the universe. "Which run is this part of, and what is its number?" is the series. The factory answers both today with one line, `series: miadi-chronicle`.

## Series, season, episode

**UF5.** The registries and vocabularies agree on the order:

| source | what it says |
|---|---|
| EIDR, the identifier registry of film and television | "Series → Season → Episode → Edit → Manifestation" |
| schema.org | an `Episode` is "a media episode (e.g. TV, radio, video game) which can be part of a series or season". A `CreativeWorkSeason` is "a media season" and names its series with `partOfSeries` |
| Amazon Prime Video, delivery guide | the series "is the top-level distinguishing characteristic. Series are composed of one or more seasons, each with one or more episodes" |

None of the three has a level above the series for the world a series is set in. EIDR groups a franchise with a compilation, which it does not place in this order.

**UF6.** Not everyone keeps seasons. ISAN, the other audiovisual identifier, "does not identify seasons". The season stays in the description of the episode (ISAN and EIDR schema mapping). schema.org lets an episode name its series directly. A season is optional.

**UF7.** In publishing, a series is a collection a publisher defines. ONIX: the books "generally share a subject, narrative, design style or authorship. They may have a specific order, or the collection may be unordered". A collection named by anyone else has its own code, "ascribed collection". So the source of a series' name matters: the one who publishes says it.

**UF8.** Games separate the run from the property. IGDB, the games database, has "Collection, AKA Series" and, apart from it, "franchises such as Star Wars". Roblox calls the game a creator makes a universe, with its own id (`lanes/systems-and-naming.md`).

### Two words that change size from one field to another

**UF9. "Series".** In the United Kingdom the set of episodes North America calls a season is called a series (Wikipedia, "Television show", a section that page marks as needing sources). EIDR's registry uses the North American order.

**UF10. "Chapter".** In the factory a chapter is inside an episode. In Fortnite it is the largest unit: "releases come in chapters, and each chapter is made up of seasons" (Epic Games, developer documentation).

**UR3.** Both words are safe in the factory if each page shows the level above it: an episode with its series, a chapter with its episode. A person who grew up with the other use can then read the size from the page.

## Episode and chapter, as the factory already has them

**UF11.** `rispecs/episode-addressing/episode-addressing.spec.md` (jgwill/Miadi#1347) defines both by their goal. An episode has a goal of its own. A chapter serves the goal an open episode already states, and takes no number. Nothing in the fields above asks to change this.

## Canon: who says what belongs

**UF12.** The word entered fiction through Sherlock Holmes. Applying it to the stories is credited to Ronald Knox, as a play on the list of books accepted as holy scripture (Wikipedia, "Canon of Sherlock Holmes"). His essay was read at Oxford in March 1911 and printed in 1912. The essay's text, as reproduced by The Arthur Conan Doyle Encyclopedia, does not contain the word "canon", so who first used it is not established here.

**UF13.** An owner can decide canon, and can change what surrounds it without destroying it. In 2014 Lucasfilm named the films and one series as "the immovable objects of Star Wars history, the characters and events to which all other tales must align", formed a story group to hold it, and kept the earlier novels in print under another banner, Legends.

**UF14.** A universe can also hold several canons. The SCP Foundation, a world written by its readers: "It's not that we don't have any — It's that we have a multitude which touch, cross, and dip into each other. It's up to you, as the reader, to decide what you believe".

**UR4.** In the factory the owner's repository already answers this question. What is in it belongs to the universe. What someone else proposes arrives as a proposal, and the owner accepts it. No "canon" field is needed to begin with. Belonging to a universe is not owning the work: that stays with those who made it (`../several-universes/`, SW4 and SW10).

## "Multiverse"

**UF16.** In Marvel's comics, where the word is best known, the universes of a multiverse hold versions of the same characters: "In every other universe, there are different versions of our favorite characters". Each has a number, and the main one is Earth-616 (Marvel, 2020).

**UF17.** In this factory the word named the three readings of one event until 2026-09-22, and `/api/multiverse/*` was removed then (W9).

**UR5.** The universes asked for here are not versions of one another. Jerry's universe is another person's work. "Multiverse" can be the name of the platform's offer if Guillaume keeps it. In pages, commands and code the plain plural "universes" says what is there, and does not bring back the sense the ruling removed.

## What the factory holds today (measured 2026-12-24)

**UF15.** 247 `episode.yaml` files carry a `series` line, and all 247 say `miadi-chronicle`. One carries a `season` (Episode 300, season 4). The series folder sits one level below the root of its git repository, beside other folders of the same maker, the composition studio among them.

**UR6.** That layout already has the two levels. The repository is the universe, and the series is a folder in it. Naming them moves nothing.

## Who owns a universe

**UR7.** Three findings of this packet bear on ownership, and they pull in different directions:

- A universe belongs to the one who makes it (William, 2026-09-22, D2). It is recorded as his position.
- Readers and other makers take part in building it (F2, UF3, UF14).
- Indigenous-authored sources describe creation as relational and ongoing (F2).

A specification can hold all three if ownership says who answers for the universe and who may enter it, and does not say who is allowed to matter in it. The people who take part are named beside the owner.

## Questions for Guillaume

| code | question | what is written meanwhile |
|---|---|---|
| UQ1 | What is your first universe called, the one that holds the Miadi Chronicle? On 2026-12-24 he asked for a recommendation. | the name `miadi` and the title "Miadi", with nothing renamed. Both can change later: the identifier that never changes is a separate one (`../several-universes/`, SI6 and SI7). The measure of a rename is in jgwill/Miadi#1416 |
| UQ2 | Can an episode live in two universes? | it lives in one, and another cites it by address |
| UQ3 | Is "Multiverse" the public name? | a working name. Pages and code say "universes" |
| UQ4 | Does a second series in the same universe begin again at episode 1? | yes, as film and television do, and as you described a new series |

OQ6, whether a universe in the Story Architect is one story's world or several stories share it, has an answer in these fields: several share it (UF1, UF3). It stays his to confirm.

## What was not done

- EIDR's documents, the FIAF cataloguing manual and IFLA's library model were not read for this page. They were read for [`../several-universes/serial-form-and-cataloguing.md`](../several-universes/serial-form-and-cataloguing.md), and they confirm the levels: series and episode nearly everywhere, season optional, and the world kept apart from both.
- No peer-reviewed definition of a season in live-service games was found.
- Marvel, Lucasfilm, Epic, Amazon and IGDB are industry sources. They show how the words are used, and prove nothing about how they should be.
- Nothing here is attributed to an Indigenous nation, and no ceremonial content is restated.
