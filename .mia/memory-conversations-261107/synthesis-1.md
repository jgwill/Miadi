# Synthesis of review 1 (Mia, Opus 5.5, 2026-11-07)

Source halves: **M** = Mia's build or expectation, **R** = the reviewer (Fable), **G** = Guillaume's words.

| finding | taken as | from |
|---|---|---|
| 1 wheel doors open | list door requires `held_by` or `shared_in` (door and MCP); ids from `crypto.randomUUID`; the fact told to Guillaume: the wheel trusts its callers, "private" is Miadi's door | R, G ("a permission about accessing") |
| 2 system token as holder | a `system:` identity asks once and keeps nothing; conversations belong to people | R, decision M |
| 3 reach not kept | Miadi writes `turn_metadata.reach = { kind, circles: [ids], ceremonies: n }`; each reply's reach computed from the replier | R, M expectation 1 |
| 4 fold contract | (a): the wheel owns the fold, templates never name the history; said in both READMEs/help | R; seed patch withdrawn |
| 5 prompt over 10,000 | Honcho provider refuses before calling, naming the sizes | R |
| 6 search on bare follow-up | the provider searches with the same words the records match uses | R, M expectation 4 |
| 7 issue | jgwill/medicine-wheel#174 opened, number matches | R |
| 8 every question is a conversation | the three Miadi doors converse for every person's question; MCP gains converse/list/read | R, G ("which question the memory was asked") |
| 9 ask_memory | composer shown disabled with its reason to readers without it; the grant question goes to Guillaume | R, G ("everybody could chat on it") |
| 10 share needs a seat | share target checked with `seatOnly` | R |
| 11 delete | the wheel refuses to delete a shared conversation (unshare first); events if the catalog allows it cheaply | R |
| 12 size | cap lowered to 100 turns; the file pattern stays the store's own | R, M |
| 13 tracing | every Miadi turn traced, `sessionId` = conversation id, trace id on the turn | R, G ("Langfuse session makes sense") |
| 14 headless component | thread, list, composer with slots for markdown, links, voice, icons | R, M A11 |
| 15 unfold/confirm | share and delete unfold before they run | R, Miadi signature |
| 16 streaming | not in this pass: a working state first; said to Guillaume as not done | R vs M A12 (he approved A12) |
| 18 desk | lists by author + `chronicle:<ep>`; share target is the episode's Root Circle | R |
| 19 template per turn | the version shown per turn | R |
| 21 holder loses seat | holder keeps unshare/delete without a ceremony check | M expectation 8 |
| 22 traces stay | the delete unfold says so | M expectation 2 |
| 17, 20 | not in this pass | R (could) |
