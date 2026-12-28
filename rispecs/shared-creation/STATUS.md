# Shared creation: status

2026-12-27, jgwill/Miadi#1440.

| part | state |
|---|---|
| The text, version 1, with its checksum | written, pinned by a test |
| `GET /api/ceremony/<id>/agreement` | built, tested |
| The card of the ceremony's page | built, walked in 26 states at 400 and 1280 px, light and dark, in English and French, on 2026-12-26 |
| Where it stands: one closed line, at the foot of the page or in the menu where nobody holds it | built on both pages on 2026-12-27. `lib/agreement-line.ts` is tested in `tests/shared-creation.test.mjs`, the ceremony's page in `tests/ceremony-agreement.browser.mjs`, the companion's page in `phone-capture/test/agreement-page.test.mjs` there |
| The button, the touch and its record (T1 to T8) | built, tested in jgwill/miadi-orchestration-kit#334 |
| The skill and the hook of `mia-episode-companion` | built, jgwill/miadi-orchestration-kit#335. Orpheus's are in jgwill/miadi-orchestration-kit#330 and jgwill/miadi-orchestration-kit#336 |
| Between people who accepted, the files of a card go | built, jgwill/miadi-orchestration-kit#338 |
| Outside it, a rule or a yes | built for reading a card's file, jgwill/miadi-orchestration-kit#338, the first phase of `rispecs/sharing-rules/` |
| `/terms` points here | built. Its other clauses stay a draft |

Nobody has accepted by this work. A person's own touch is the only thing that accepts.
