# Critic pass 2 — /pde/<uuid>, 2026-11-22 (miadi-ui-critic, sonnet, narrow)

No finding rated breaks. Confirmed fixed in the shots: U1, U2, U15, U4, U7, U8, U10, U11, U16, U21; U9 and U5 from the thumbnail and walk.log; U3, U6, U12, U13, U20, U22 from the source.

| code | rating | finding | answered by |
|---|---|---|---|
| U18 | degrades | `unicode-bidi: plaintext` undid the rtl cut, so paths would lose their file names | plaintext removed, text wrapped in left-to-right marks; 12 chips cut at their start at 400 px |
| U23 | degrades | evidence that opens nothing clipped to one line, whole text only in a tooltip | such evidence wraps whole; link labels never clipped |
| U24 | degrades | validation kind label `opacity-70` (2.7:1 light) | muted token, no opacity |
| U14/U19 | polish | shadcn cards inset 24 px vs 16 px, sizes not in a column | left (app cards, not the reading) |
| U17 | polish | Reactive Score track bare `bg-muted` | 1px muted inset ring |
| U25 | polish | facts dot at a wrapped row's start | left: the site-wide `.miadi-facts` pattern |
| U26 | polish | uneven space around the dot before "confidence" | dot on a wrapper span |
| U27 | polish | open action `Circle` vs dashed elsewhere | left: an open action is not awaiting a decision |
| U28 | polish | east yellow and link gold on one page | left: both from the specified tokens |
| U29 | polish | 17 screens at 400 px, no jump | left for Phase 2 |
