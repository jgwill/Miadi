# Companion access: status

2026-12-25, jgwill/Miadi#1427.

| part | state |
|---|---|
| "Talk with" and "Start" for each companion, in `/admin` | built, tested |
| `GET /api/companion/access` | built, tested |
| The site's start, running list and relay | built, tested |
| The companion's page asks the answer (R1 to R8) | built, tested in jgwill/miadi-orchestration-kit |
| A seat reads from one moment, in every door (R3) | built, tested on both sides with something said before it and something after. The moment is 2026-12-25 23:50 UTC, when this was merged |
| Live | both are merged on 2026-12-25 (jgwill/Miadi#1431, jgwill/miadi-orchestration-kit#327). The page is restarted first, then the site is refreshed: a seat opens nothing until the page applies the moment from which it reads |

Nobody holds one of the new permissions by this work except by the administrator's role. They are given in `/admin`.
