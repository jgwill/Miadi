# Code review — commit 91c7b259 (jgwill/Miadi#361)

Reviewer: independent lane, Claude Opus 5 (claude-opus-5, 1M context). Did not read
review-predictions.md. Package suite 104/104. Live checks run after the dev CSS cache fix
(04:36). Saved by the implementing session because the lane's harness refused the write.
Repro scripts sit beside this file.

| id | sev | where | defect |
|---|---|---|---|
| C1 | medium | story-graph.tsx:127-144; studio-client.tsx:534-537 vs 293-297 | The graph follows only `focusedBeatId`; the scrubber and "read it" show `position`. Moving to the already-focused beat does nothing, so graph and scrubber disagree (swipe one right then Previous; or scroll beats to 31 then open graph → graph at old focus). Repro c1-graph-desync.mjs, c1b-enter-graph.mjs. Fix: a separate `centerBeatId` prop. |
| C2 | medium | beats-panel.tsx:142-167 | The list cannot centre its last beats; the IntersectionObserver then overwrites `position` with the mid-screen beat. End → URL beat_90, slider settles at 89; ArrowLeft → 88; dragging to the end snaps back. Repro c2-slider-ends.mjs. Fix: ignore observer reports during the panel's own scroll. |
| C3 | medium | studio-sheet.tsx:83; components/sheet/drag-sheet.tsx | role=dialog without dialog behaviour: focus stays behind, Shift+Tab walks the page, no aria-modal, no Escape. Repro c6-sheet-dialog.mjs. |
| C4 | medium | beat-scrubber.tsx:162 | `outline: 'none'` with no replacement: no visible keyboard focus (WCAG 2.4.7). Repro c7-focus-and-count.mjs. |
| C5 | low | story-graph.tsx:130-133 | Density toggle changes spacing but the follow effect early-returns: at beat_60, compact centres beat 68. Repro c3-density-toggle.mjs. |
| C6 | low | agent-panel.tsx:38-79 | The chat draft lives in StudioClient, so each keystroke re-renders the 90-beat list/graph (dev, 4x throttle: median 1416ms per key over beats vs 280ms over overview). |
| C7 | low | beats-panel.tsx:127-136, 480-485 | A search matching nothing reads "1 of 90 beats" — the pinned focused beat is counted; "nothing matches" never shows while a beat is focused. |
| C8 | low | studio-client.tsx:348-380 | The role=status region is inserted with its first message; many screen readers skip a region that arrives populated. Read-only confirmation. |
| C9 | low | graph/index.ts:184 | scrubIndex(90, Infinity) returns 0, not 89. |

Clean: nearestNodeIndex, scrollLeftForNode, use-media.ts, layout.tsx (sticky, viewport merge),
CARD_ACTIONS, elements-panel.tsx, credential field on phone, DragSheet gesture wiring.
Priority given by the lane: C1, C2, then C3, C4.
