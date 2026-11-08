# What the review found against what I expected

Reviewer: one adversarial pass (general-purpose subagent, Opus 5.5), read-only, 2026-10-28,
on @miadi/connector 0.1.6. Expectation committed first in 1d5498e1. Fixed in 0.1.7.

| finding | severity | expected? | fixed by |
|---|---|---|---|
| C1 requester text could add a block to an approved run's brief | high | no | every tag-opening `<` neutralised in brief text; checked with the intake's own parser |
| C2 two decisions at once ran a request twice | high | yes (X1) | `decide()` re-reads and claims the request before its first await |
| C3 a sign-in kept the tier it had at sign-in for as long as it refreshed | high | no (I expected only the 5-minute direct cache, X4) | Miadi asked again every 5 minutes per sign-in; tier drives miadi:approve; 90 days from sign-in |
| C4 any contributor could move another's record and forge a receipt | medium | no | author or write tier; no receipt on a request |
| C5 a decided request came back for the same key | medium | no | idempotency on current state, only while awaiting |
| C6 in-chat approval relied on host behaviour any client could claim | medium | no | miadi:approve only for clients returning to chatgpt.com; the page names the return host |
| C7 people with no API tier could write | medium | no | read tier required for every tool but get_capabilities |
| C8 ledger reads and the approval link showed operator details | medium | partly (X7) | redaction below write tier; approval page needs sign-in |
| C9 files grew and were re-read on every call | medium | yes (X5) | ledger cached by size and mtime; uploads expire after 24 h; idle clients pruned |
| C10 no timeouts; an outage looked like a wrong token | low | yes (X3) | timeouts on every outbound call; 503 when Miadi is down |
| C11 the forms taking a person token had no rate limit | low | yes (X2) | per-address limits on the forms and on failed /mcp authentication |
| C12 the page said Approved when the run failed | low | partly (X7) | heading follows the outcome |

X6 (oauth.json across processes) did not come up: one process holds it.

What the expectation missed clusters where data crosses a boundary I did not own:
the intake's parser (C1), the host's handling of `_meta` (C6), and the time between
sign-in and use (C3). Left open: the intake could also honour only the first block of
a queue file and ignore `launcher` there; that file belongs to the intake's keeper.
