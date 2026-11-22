# Critic pass 1 — /pde/<uuid>, 2026-11-22 (miadi-ui-critic, opus)

Findings against `skills/miadi-ui-signature`, on the first walk (shots since replaced). Kept as the record of what the second version answers.

| code | rating | finding | answered by |
|---|---|---|---|
| U1 | breaks | "Questions for the author" card gold with no action, nothing says where an answer goes | card no longer gold; `CircleDashed` per question; a row to the issue the PDE's provenance names |
| U2 | degrades | two golds (card border and East) on one screen; same `#a07800` in light | gold removed from the card; gold is only the link |
| U3 | degrades | done checks and progress in the live green `#6cc28a` | dim (muted) |
| U4 | degrades | ~45 percentages with no word | "confidence" on meters, a column head, the word at 400 px |
| U5 | degrades | evidence dead text, whole UUIDs | links for URLs, issues, commits; UUIDs cut to 8 with title |
| U6 | degrades | flag in foreground, the answer muted | answer first, "from the flag" muted |
| U7 | degrades | selected direction count 4.0–4.3:1 on its wash | count in foreground |
| U8 | degrades | Tab reaches one button, arrows move sunwise against the drawing, aria-live re-reads the list | radiogroup; arrows move to the side drawn; Home east; aria-live on the heading only |
| U9 | degrades | ~1070 px empty column in the grid | two CSS columns |
| U10 | degrades | 48-character folder, orphan dots | folder cut to 20, facts nowrap |
| U11 | degrades | ragged item rows at 400 px | meta under text at ≤480 px |
| U12 | degrades | words-only `<summary>` | FileText icon, count in mono |
| U13 | degrades | `Quote` on inferred assumptions | plain list |
| U14 | degrades | ✓ and ? as icons, Tailwind green/amber in Structural Validation | CircleCheck, CircleDashed, tokens |
| U15 | polish | ListChecks twice, Target means missions, question glyph | Crosshair, GitFork, CircleDashed |
| U16 | polish | the compass hub looks pressable | removed |
| U17 | polish | meter tracks 1.09:1 | 1px muted outline |
| U18 | polish | paths and prose as chips that wrap anywhere | paths cut at start (rtl), prose as lists |
| U19 | polish | Artifacts card shape differs | same head: icon, title, mono count |
| U20 | polish | dependencies cut, unreadable on touch | wrap in full |
| U21 | polish | the page never names the decomposition | h2 "Decomposition 53973b5a" |
| U22 | polish | loading in words with an unguarded pulse | LoaderCircle, motion-safe spin |
