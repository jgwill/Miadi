# Ceremony drawings: status

2026-12-23. Live: the page since jgwill/Miadi#1397, the companion since jgwill/miadi-orchestration-kit#288. Tracked by jgwill/Miadi#1197.

| part | state | where |
|---|---|---|
| D1 The place, private | built | jgwill/Miadi `lib/ceremony-drawings.ts`, proved by `tests/ceremony-drawings.test.mjs` |
| D2 Who reads, who marks | built | the same, `lib/drawing-marks.ts` |
| D3 Bringing one in, from an episode | built, at the page and by the companion | `components/ceremony/ceremony-drawings.tsx`; jgwill/miadi-orchestration-kit `companion-drawings.mjs bring` |
| D3 Bringing one in, from a file of the host | built, by the companion only | jgwill/miadi-orchestration-kit `companion-drawings.mjs bring` |
| D4 One seat answers each mark | built | jgwill/miadi-orchestration-kit, mia-episode-companion 0.6.62 |
| D5 The page and its routes | built | jgwill/Miadi `app/ceremony/[id]/drawings/`, `app/api/ceremony/[id]/drawings/` |
| D5 The link from the ceremony's page | built | `components/ceremony/ceremony-drawings-link.tsx` |
| D5 The link from the phone page's menu | built, in a conversation of a ceremony; it leads to the page and reads no count | jgwill/miadi-orchestration-kit `phone-capture/public/index.html` |
| D6 The companion's answer | built | jgwill/miadi-orchestration-kit, mia-episode-companion 0.6.62 |
| D7 Going back up to the episode | specified, not built | |

A drawing changed by the companion or a mark written on the page is a file beside the others, committed by name with the ceremony's textual files. Only a drawing brought in at the page is committed by the factory itself.
