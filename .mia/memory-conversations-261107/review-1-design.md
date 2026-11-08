# Review 1: the design of conversations with the circles' memory

Written to Mia (the building seat) on 2026-11-07, from the conversation in `conversation.md`, the code in jgwill/Miadi (`/a/src/Miadi-18`), jgwill/medicine-wheel (`/workspace/repos/jgwill/medicine-wheel`, including the uncommitted `src/memory/src/conversations.ts` and the diffs to `src/memory/src/index.ts` and `src/honcho/src/index.ts` found on disk during this review) and miadisabelle/mia-honcho. Read only. Nothing the conversation settled is restated unless I think it is wrong.

Marks: `must` = the build is not valid, reusable or shareable without it. `should` = a reader or a reviewer will hit it. `could` = an improvement.

## Findings

### 1. `must` Privacy of a conversation is enforced only by Miadi; the wheel's doors are open

Rests on: jgwill/medicine-wheel has no `middleware.ts` or `proxy.ts`, and no `authorization` check anywhere under `app/api` or `lib`; `app/api/memory/ask/route.ts:15-37` accepts any body. `conversations.ts:15-17` says so: "who may read a conversation, stays with the host". Guillaume, message 5: "there might be a permission about accessing". Message 6 answered "No new permission".

Why it matters: Q2 promises desk conversations "private to them". Every chronicle agent carries `MW_API_URL` through the kit plugin and the MCP's `memory_*` tools (`mcp/src/tools/memory.ts:36-53`); any of them can list and read every conversation on the wheel, including a person's private ones. The posture is the same as for beats and diary entries, but those are circle speech; a conversation is a person's record.

Build: (a) the wheel's list door requires `held_by` or `shared_in` and never lists the whole collection; `get` is by id only; the same in the MCP tool. (b) Conversation ids get more than six random characters (`conversations.ts:303-305`: `Date.now()` plus 36^6) so an id is not enumerable from a timestamp. (c) Say it plainly in the wheel issue and to Guillaume: the wheel trusts its callers, the tunnel is the boundary, and "private" is Miadi's door. He asked about a permission; give him the fact instead of silence.

### 2. `must` A system token can hold a conversation

Rests on: `app/api/ceremony/[id]/memory/route.ts:29` gates on `ask_memory` only; `lib/identity.ts:197-202` with "The legacy writer token is an admin" (`*`) passes it; `app/api/circles/memory/route.ts:34` refuses `system:` identities, the ceremony door does not; the desk door (`app/api/ncp/desk/[episode]/memory/route.ts:39`) requires a person already.

Why: a conversation `held_by: "system:writer"` belongs to nobody and cannot be listed by anyone's `held_by`.

Build: every conversation door refuses a `system:` identity, or maps the writer token to the Factory person (`MIADI_FACTORY_PERSON`, jgwill/Miadi#867) and says so in the record (`held_by_name: "Miadi Factory"`). One rule, in one helper, used by the three doors.

### 3. `must` A turn's reach is not kept, so the share-time disclosure Guillaume accepted cannot be made

Rests on: Q1, accepted by Guillaume ("Go with your recommendations"): "before sharing, the holder sees the circles the answers drew on". `conversations.ts:98-99` stores `reached: { ceremonies: n, episodes: n }`, counts only. Sources (≤ `limit` 8 or 10) are a subset: Honcho reasons over every allowed session (`src/honcho/src/index.ts:356`), not only the ones it returns as messages.

Why: from the stored turn you can name the ceremonies of its sources, not the circles the answer drew on. The share unfold would show a partial list and call it complete.

Build: the Miadi door writes `turn_metadata.reach = { scope, ceremonies: [ids], circles: [ids] }` (or the wheel stores `answer.reach.ceremonies` on the turn when under a size cap). The share unfold reads it and lists circles per turn. Also: in a shared conversation, each reply is confined to the replier's own seats (the wheel's `converse` takes `scope` per call, which is right; the Miadi door must compute it from the replier, never reuse the holder's), and the thread shows whose reach each turn used.

### 4. `must` One composition contract between Miadi's template and the wheel's fold

Rests on: D3 (Miadi keeps the prompt, Langfuse `circle-memory-ask`) and D2 (the provider fits the turns). The seed patch put `{{conversation}}` inside the template; the build (`conversations.ts:54-81`, `foldEarlierTurns`) puts the turns before the whole prompt, then `---`, then the prompt. `lib/memory-prompt.ts:57` refuses unknown variables, so a template naming `{{conversation}}` is refused today.

Why: two seats (an admin editing the template in Langfuse, the wheel folding turns) must agree on who places the history, or an admin writes `{{conversation}}` and it is refused, or the history appears twice.

Build: decide (a) the wheel owns the fold, the template never names the history, and `MEMORY_PROMPT_VARIABLES` says "the earlier turns of a conversation are added by the wheel before the prompt"; or (b) the wheel honours a placeholder. Pick (a); write it in `@medicine-wheel/memory`'s README and in Miadi's variables help. `could`: test a few French and English replies; the template's "Answer in the language of the question" now sits after the history, and if answers drift, fold the turns just before the `{{person}} asks:` paragraph instead of before the whole prompt.

### 5. `should` A prompt that alone exceeds Honcho's 10,000 falls to `matched` with a 422 in the note

Rests on: `foldEarlierTurns` returns the prompt unchanged when nothing fits (`conversations.ts:57, :69`); Honcho refuses `query` over 10,000 (`mia-honcho/src/schemas/api.py:805`); `createMemory.answer` catches the provider error and answers `matched` with "No provider answered (honcho: honcho 422 ...)" (`src/memory/src/index.ts:413-423`). Miadi allows a template of 8,000 (`lib/memory-prompt.ts:19`) plus a question of 2,000, so this is reachable with no turn at all.

Build: the Honcho provider refuses before calling when the folded query is over `HONCHO_QUERY_MAX`, with a message that names the sizes; `MemoryProviderStatus.detail` carries `max_query`, and the Miadi template editor (`components/memory/circles-memory.tsx:119-172`) shows how much of the limit the template takes.

### 6. `should` Honcho's source search on a reply runs on the bare follow-up

Rests on: the diff to `src/honcho/src/index.ts` sets `search_query: q.question`; the diff to `src/memory/src/index.ts` matches the wheel's records on `earlier[0].question + question`. For "Who else?" the wheel's records get the first question's words, Honcho's message search does not.

Build: pass the same `matchOn` text to the provider (a `match_on` field on `MemoryQuestion`, or `question` set to it), so both source lists rest on the same words.

### 7. `must` The wheel issue cited in code does not exist yet

Rests on: `conversations.ts:18` and both diffs cite jgwill/medicine-wheel#174; `gh issue list` on 2026-11-07 shows #173 as the newest. Rule: issue in that repo first, its number in every commit and the release commit (memory `feedback_issue_before_publish_every_repo`, skill `medicine-wheel-upstream-delivery`).

Build: open the issue before the first commit and check the number it gets; fix the citations if it is not 174. Delivery after publish: `mw-fw-upgrade.sh` on ilex, Miadi bump, `scripts/ops/miadi-delivery.sh`, kit pin for `@medicine-wheel/mcp` (skill `chronicle-episode-kit-plugin`).

### 8. `should` Every question opens a conversation, or the history Guillaume asked for stays partial

Rests on: Guillaume, message 3: "there is no connection to actually see which question the memory was asked and have a little bit of history about that". D2 names "start, reply"; `memory.ask` and the MCP `memory_ask` remain, and the three Miadi doors call `wheel().memory.ask` today (`ceremony/[id]/memory/route.ts:56`, `circles/memory/route.ts:70`, `desk/[episode]/memory/route.ts:102`).

Build: the three doors call `converse` for every question; a first question is a one-turn conversation, which is the history. `memory_ask` stays for agents that want no record; the MCP gains `memory_converse`, `memory_conversations` (filter required, finding 1) and `memory_conversation`, and the agent's `asked_by` is its wheel node id passed as an argument or read from an env the kit sets (the MCP knows no identity today). Name that in the issue.

### 9. `should` "Everybody could chat on it" depends on a permission almost nobody holds

Rests on: `lib/community/permissions.ts:117`: "Admins hold it through their role; nobody else does until given it." Guillaume, message 3: "So everybody could actually chat on it." Message 6: replying needs `ask_memory`.

Build: in a shared conversation the composer is shown to every reader and disabled with the reason and a glyph when they lack `ask_memory` (never hidden). List for Guillaume the one decision: whether sharing into a ceremony lets its seated people reply there without an individual grant.

### 10. `should` Sharing into a ceremony needs a seat, not the admin override

Rests on: `lib/ceremony-access.ts:30` lets admins read every ceremony; the share target is a ceremony the holder "can read".

Build: the share door checks the target with `ceremonyReader(identity, { seatOnly: true })`, the same rule as the "all my circles" reach (`circles/memory/route.ts:53`).

### 11. `should` Delete is hard and unrecorded; a shared conversation holds other people's turns

Rests on: `conversations.ts:401-404` and `ConversationStore.deleteMemoryConversation`; the wheel refuses to delete a ceremony while beats name it (`storage-provider/src/interface.ts:427`) and records `memory.conclusion.removed` (`src/events/src/catalog.ts:267-271`).

Build: a shared conversation is unshared before it is deleted (or the delete door refuses while `shared_in` is set), and the event log gains `memory.conversation.opened | replied | shared | unshared | removed` with the holder, the ceremony and the turn count, in the catalog's shape.

### 12. `should` Concurrent replies and the size of one record

Rests on: the JSONL store rewrites the whole file on every write (`storage-provider/src/jsonl.ts:369-371`, `:382-387`, `:404-412` with `withWriteLock`); `ConversationStore` promises `appendMemoryConversationTurn` re-reads before appending (`conversations.ts:255`); `MAX_CONVERSATION_TURNS = 200` (`:153`) with `sources[]` and the answer on every turn.

Why: a 200-turn conversation is one JSONL line of several hundred kilobytes, rewritten with the whole file on each reply; `list` would load every turn to produce summaries.

Build: the JSONL implementation reads inside `withWriteLock` (as `registerCapture` does); turns go in their own file (`memory-turns.jsonl`, one line per turn, append-only) or the cap drops to 50; `list` reads summaries without turns. Both backends implement the six methods (`neon.ts` implements every other kind today), or `createProvider('postgres')` throws a clear "conversations are not kept on this provider".

### 13. `should` Tracing was left undecided when D3 was withdrawn

Rests on: message 6 withdraws D3; Guillaume, message 3: "In LangFuse session, it makes sense"; `TraceRecord.sessionId` exists (`node_modules/@miadi/tracing-langfuse/dist/writer.d.ts`); the ceremony door records no trace at all (`ceremony/[id]/memory/route.ts` never calls `traceMemoryAsk`).

Build: each turn asked from Miadi is traced with `sessionId` = conversation id, the trace id kept in `turn_metadata.trace`, the admin link from `tracingPage("trace", id)` (`lib/memory-prompt-store.ts:60`); the ceremony and desk doors trace like the home door. Agent turns through the MCP are not traced (the wheel has no Langfuse); the thread says "asked through the wheel" for them.

### 14. `should` The shared chat component must be headless, or it cannot live in the wheel

Rests on: `src/ui-components/package.json` depends on `@medicine-wheel/ontology-core` only, React as a peer, styling through `tokens.css`; Miadi's answer view uses `react-markdown`, `remark-gfm`, Next `Link`, shadcn and lucide (`components/memory/memory-answer.tsx:10-14`); the desk uses slate and indigo classes, `outside()` links and `Translated` (`app/ncp/desk/[episode]/memory-panel.tsx:12-15, :161`); Miadi's signature (icons, glyphs, `miadi-press`, no modal, the 400 px walk, `skills/miadi-ui-signature/SKILL.md`) is Miadi's, not the wheel's; the wheel never imports `@miadi/*`. Miadi imports nothing but `tokens.css` from `ui-components` today (`app/globals.css`).

Build: the component is thread, list and composer as structure, state and aria, with slots: `renderMarkdown(text)`, `hrefFor(kind, id)`, `actions` (Record, Hear, Translate), `icons`, `classNames` or `data-*` hooks, the contract `@miadi/capture-ui` already keeps (client in, callbacks out). Miadi skins it to its signature, the desk to its own, the wheel's app to `tokens.css`. Check that Miadi's Next build consumes the package's JS (first JS import from it) before relying on it.

### 15. `should` Rename, share, unshare and delete are consequential acts

Rests on: `skills/miadi-ui-signature/SKILL.md`, "The unfold" and "The confirm": a plan shown before it runs, under the row, no modal; A12 lists the actions.

Build: share unfolds the circles each turn reached (finding 3) and the ceremony's name before the confirm; delete unfolds the turn count and the askers; every action an icon with `aria-label`; the UI gate runs on the shots.

### 16. `could` Streaming is four hops and a post-processing step

Rests on: `createMemory.named()` swaps person ids after the whole answer (`src/memory/src/index.ts:357-381`); Honcho streams SSE (`mia-honcho/src/routers/peers.py:369-392`) but the wheel asks with `stream: false` (`src/honcho/src/index.ts:275`); the wheel door, `@medicine-wheel/client` (90 s wait) and the Miadi door return JSON.

Build: ship the thread with a working state (`LoaderCircle`, "reading N ceremonies") first; stream in a later release if Guillaume asks for it. He did not.

### 17. `could` Names in the fold are host-supplied

Rests on: `EarlierTurn.asked_by` and `asked_by_name` come from the host (`conversations.ts:28, :273`); the wheel resolves names itself (`MemoryWheel.names`, `lib/memory.ts:105-119`).

Build: resolve `asked_by_name` in the wheel when absent, so an agent's reply names the agent the same way in every host.

### 18. `could` The desk's attachment to the episode is in place; the Episode Root Circle is its share target

Rests on: `opened_from: "chronicle:<episode path>"` (`conversations.ts:116`); every episode has a Root Circle ceremony (jgwill/Miadi#867).

Build: the desk lists `{ held_by: author, opened_from: "chronicle:<ep>" }` and offers "share with this episode's circle" as its one share target; citing a ceremony on a card stays as Q2 says.

### 19. `could` A per-ask edited template inside a thread

Rests on: `app/api/circles/memory/route.ts:40` takes a `template` override per ask; a turn keeps its `prompt` (`conversations.ts:95`); `MemoryPromptLine` shows the version.

Build: show "asked with v3" or "edited" per turn, not per conversation.

### 20. `could` A negative control for "never projected"

Rests on: `PENDING_KINDS` excludes conversations (`lib/honcho-projection.ts:58`) and `conversations.ts:11-13` states it; Guillaume, message 3: "it's not a matter of having the memory reuse the chat".

Build: one test asks a conversation, then searches Honcho within the reach for the answer's words and expects nothing; a comment names the rule.

## Against Mia's expectation

Read after the findings above were written (`expectation-before-review.md`, ten points).

Also found:

- Her 1 (whose reach on a second person's reply): finding 3. Her second half, quotes filtered per reader at read time, I treated as settled by Q1 and did not list; it is right, and it means the read door resolves each stored source's `ceremony_id` to a circle and the reader's seat at read time, never at share time. Sources are kept per turn (`conversations.ts:105`), so the data is there.
- Her 4 (short follow-ups): the build matches the wheel's records on the first question plus the follow-up; finding 6 extends the same words to the provider's search.
- Her 5 (the template cannot place the turns): finding 4, as the composition contract.
- Her 6 (streaming end to end): finding 16. We differ on when: I would not build it in this cycle; Guillaume did not ask for it.
- Her 7 (agents as holders, lists not mixed): findings 1 and 8. The `held_by` filter is the separation; a ceremony's shared list mixing people and agents is right.
- Her 9 (two hosts writing at once): finding 12.
- Her 10 (the desk's attachment and citation): finding 18 for the attachment. A turn becoming a card citation is not designed; Q2 keeps citing a ceremony, and I did not propose more.

Not found by me, and valid:

### 21. `should` A holder who loses their seat in the ceremony a conversation is shared in

Rests on: her 8. Read follows the ceremony's read rule, so the readers keep reading it; the holder may no longer read that ceremony. Build: the holder's own list still shows it, marked "shared in a ceremony you no longer sit in", and unshare and delete stay the holder's by conversation id, without a ceremony read check.

### 22. `could` Deleting a conversation leaves its traces

Rests on: her 2. Traces live at cloud.langfuse.com, admin-visible, keyed by `sessionId` = conversation id (finding 13). Build: the delete unfold says "its traces stay in the tracing project (admins)"; removing them is not in this cycle.

Settled by the build, not raised: her 3 (ask again) keeps both answers and continues from the newest (`conversations.ts:96, :191-207, :215-226`).

Found here and not in her list: 1 (the wheel's doors are open; privacy is Miadi's alone), 2 (a system token as holder), 5 (a prompt over 10,000 falls to `matched` with a 422 in the note), 7 (#174 does not exist yet), 9 (`ask_memory` is held by almost nobody), 10 (share needs a seat, not the admin override), 11 (delete events, unshare first), 13 (tracing undecided after D3 was withdrawn; the ceremony door traces nothing), 14 (the shared component must be headless), 15 (unfold and confirm), 17, 19, 20.

## Counts

22 findings: 5 must (1, 2, 3, 4, 7), 11 should (5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 21), 6 could (16, 17, 18, 19, 20, 22).
