# The desk MVP review: expectation against findings, and what changed

2026-10-16. The expectation was committed first (`d99a78a1`, 22:54). The adversarial review ran
read-only on a stronger model class (Claude Fable 5.1). The fixes below were made by this seat
(Claude Opus 5.5) after reading it.

## Expectation against findings

| expectation | the review | reading |
|---|---|---|
| E1 the write rule in `caller.ts` is where a mistake costs most | F1 high: a person's own token stored in the studio cookie counted as the shared writer and wrote any desk | right place, wrong mechanism: I had not seen that `reachOfToken` resolves a person's token too |
| E2 reading another author's desk would be named | not named; judged within the studio's reader reach | missed in the other direction |
| E3 crossing strings rendered from a file | sound: React escapes them | as expected |
| E4 the door's fallback and `desk/` in a public episode | found and fixed by this seat before the review (`desk/` outside the room, episode-vessel 0.4.3); the review added F7, name disclosure to signed-in non-writers | half mine, half the review's |
| E5 client state after a refused save | sound: the draft is kept, reload keeps the editor | as expected |
| E6 the save race | sound for one process | as expected |
| none | F2 Backstage gave take transcripts to readers the room refuses | found by this seat from a screenshot at the same time; the review confirmed it |
| none | F3 the shared writer could delete a person's cards and decide in their name | missed |
| none | F4 a suggestion's `by` chosen by the caller | missed |
| none | F5 copy fields refused on citations only | missed |
| none | F6 a suggestion's sources and rationale could be rewritten | missed |
| none | F9 the doorway judged the first segment, the door the last | missed |
| none | F10 malformed input became 500s | missed |
| none | F11 page and API disagreed for a reader-token cookie; error shape | missed |
| none | F12 an agent could create a second desk for a person | missed |

The misses cluster where two rules meet without one function deciding both: page and API, door
and doorway, person and token. Each fix below makes one function decide.

## What changed

- F1, F3, F11, F12: `app/ncp/desk/lib/caller.ts` decides for the page and every route. Desks are
  keyed `person-<id>` (written by that person only) or `agent-<name>` (written by the writer token
  itself). A person's token in the studio cookie is that person. An agent reaches a person's desk
  only through a suggestion. The page builds a request from its headers and asks the same function.
- F2: Backstage gives a take's transcript only to the writer token or a person whose API tier is
  write, the reader the room's own file route admits.
- F4: a person always proposes under their own name; only the writer token names `by`.
- F5: cards, revisions, suggestions and decisions refuse copy fields (`quote`, `excerpt`,
  `transcript`, …) as citations did (`@miadi/authors-desk` validator, with a test).
- F6: `suggestion_overwritten` covers sources, rationale and uncertainty (with a test).
- F7: the door names a path outside the room only to a writer (`app/chronicle/lib/roomFile.ts`,
  `mayWrite`), and a bare `captures` or `desk` counts as outside.
- F9: the doorway asks the open door itself, as a visitor (`openRouteFor` with the visitor's
  catalog and room rule).
- F10: the whole desk is validated before the doorway is read; an unreadable desk file is a named
  error; a malformed ref or cookie no longer throws; every refusal is `{ error, message }`.

## Held

- F8: a question taken up from the crossing cites `…/desk/<key>.crossing.json`, which only a writer
  opens in the room. The author reads the crossing on the desk itself; the address stays as the
  record of where the question came from.
- F13: `@miadi/episode-vessel` 0.4.3 is not published. :3335 and `chronicle-tui` read the workspace;
  gmtermux pins `^0.3.0` and would not take 0.4.x without its own bump.
