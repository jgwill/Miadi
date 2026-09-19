# WebKit review — NCP studio on an iPhone profile (commit 1dd87830)

Reviewer: independent lane, Claude Opus 5 (claude-opus-5, 1M context); did not read
review-predictions.md. Saved by the implementing session because the lane's harness refused the
write. Engine: Playwright 1.58.2 WebKit 26.0, headed under xvfb-run, devices["iPhone 14"]; Chromium
comparisons with the same profile. Scripts beside this file; logs and shots stay local.

| id | sev | finding | WebKit-only | resolution (commit after 1dd87830) |
|---|---|---|---|---|
| W1 | medium | The studio's try/catch did not keep the page up at WebKit's history limit: Next wraps history.replaceState and its HistoryUpdater writes a second time outside the catch; that throw renders Next's root error page "This page couldn't load" — the page in the phone report. Each studio write cost two native calls. | yes | The studio writes through History.prototype.replaceState, keeping Next's history state. G1 passes: page alive at the limit. |
| W2 | medium | Scrubbing in the beats view jumped the whole list on every crossing: WebKit RSS 235 → 1,408 MB (collected back each time). Graph view flat near 345 MB (windowing works). | yes | The list scrolls once when the thumb rests (250ms). Same sweep: 236 → 399 MB peak, plateau 300–400. |
| W3 | low | Each sheet open/close kept 2.5–3.6 MB in WebKit, not returned after 90 s idle. | yes | Sheet stylesheet mounted once, scrim blur removed: 236 → 323 MB over 8 rounds (was 234 → 465). Residual growth open; a device memory timeline is the next step. |
| W4 | low | Arrow keys stopped once the focused beat left the drawn window (focus fell to body). | no | A focused beat stays drawn (0.7.4). K1 passes. |
| W5 | low | A link to a beat painted an empty line before hydration. | no | The first screen is drawn with the linked window until measured (0.7.4). R1b passes. |
| W6 | low | A tall beat opened from a validation link began mid-paragraph under the sticky bar. | no | Beats taller than the room open at their top under the bar. T1 passes. |
| W7 | low | Landscape (844x340 inner): the line was not on the first screen. | no | Short screens: compact line, no stepper row, graph opens scrolled to the studio bar. Ring at y=163 of 283. |
| W8 | low | GET /api/identity/me answers 401 on every signed-out load. | no | Site chrome, outside the studio; not changed. |
| S1 | cosmetic | A smooth follow from beat 3 to 80 showed ~50 ms of frames with no beat drawn. | — | A follow over 6 beats cuts, and runs before paint (0.7.5, 0.7.6). S1 passes. |

Final run on production (0.7.6): walk.mjs 118/118 in WebKit; checks.mjs all pass except R1 (the
server now draws the first screen as well as the linked window, by design) and N1 (W8).
