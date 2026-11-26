# 05 — The episode gathers what its walks relate to it

## Behaviour

- The pattern is the episode's comments (jgwill/Miadi#1093): a reader in `lib/` (`relationsTowardEpisode` in `lib/screenwalk-registry.ts`), a door at `GET /api/chronicle/episodes/<ref>/relations`, and a card on the episode page.
- The door has the comments' two gates. The episode's own: an episode for the community is not named to a visitor (jgwill/Miadi#712). Then the relations': a person signed in to Miadi reads them; a visitor is answered the episode and no relation. The card shows nothing when there is nothing to show.
- The relations are read from the registrations of the walks the episode keeps, at the time of reading. A relation counts when its target names the episode by number (`miadi-chronicle://257`, `//0257`: one episode, compared as numbers) or by folder. Test records are left out. Nothing is copied into the episode, so a correction is seen at the next read.
- The card "Related here by its walks" sits after the Screenwalks card.
- Grouped by the heading the label opens with, before its colon ("SharedSpark possibility"), the largest first; then by kind ("Reviews this episode").
- Each item: the label's text, the walk's reference (a link to its record page, with its title in the hover), each timeframe written in the note (or else the label) as a link that plays the video from its start, and the rest of the note on its own line. A note most items of a group carry ("For Jerry's hunting.") is said once under the group's name.

## Scenario: Episode 257 on 2026-11-26

- Given the registrations of Episode 257, the card reads 15 relations held by 8 walks: "SharedSpark possibility · 10" (2611260648: 8:26–15:00, 24:00–33:00, 43:00–52:37; 2611260729-002: 1:05–3:10, 16:15–20:30, 24:30–31:00, throughout; 2611260827: three) and "Reviews this episode · 5".

## Held

A dedicated relation kind for SharedSpark possibilities is Guillaume's vocabulary decision. When it is named, the group comes from the kind and the label's heading is no longer needed; the gathering stays the same read.
