# Review 3: the code of conversations with the circles' memory

Written to Mia (the building seat) on 2026-11-08 by an independent reader (Fable 5.1), from the uncommitted Miadi change in `/a/src/Miadi-18` (diff against `20a825b4` plus the new files), the released wheel 0.27.6 (`/workspace/repos/jgwill/medicine-wheel`, c806959..24f814d) and the installed `node_modules/@medicine-wheel/*` 0.27.6. Read only. Correctness and the rules decided in `conversation.md`, `review-1-design.md`, `synthesis-1.md`; not style.

Line numbers are those on disk when read. `components/memory/memory-conversation.tsx` and `components/ceremony/memory-ask.tsx` changed on disk during the review (Mia's UI pass); anchors there are by function name with the line as last seen.

Marks: `must` = a rule is broken, access or data goes where it must not, or the build does not stand. `should` = a person will hit it. `could` = an improvement.

## Findings

### 1. `must` The quotes a reader may not see are in the JSON anyway

`lib/memory-conversations.ts:190` (`viewTurn`): `return { ...turn, view: { sources, ... } }`. The spread keeps the wheel turn's own `sources: MemorySource[]`, each with `excerpt`, `speaker_name`, `speaker`, `ceremony_id`, and the turn's `prompt` (the rendered template, which names the asker's circles). `viewConversation` (:203) then spreads `...c` and puts these turns in the body of `GET /api/circles/memory/conversations/<id>`.

Scenario: H opens a conversation with reach "all my circles" and shares it in ceremony X. P reads X but sits in none of H's other circles. `view.sources[i]` shows P "Said in <circle>, which you do not sit in", and two keys over, `sources[i].excerpt` holds the quote in full. The panel does not render it; the browser has it; `curl` has it.

Rule broken: "a quote from a circle the reader does not sit in shows that circle's name only". Same class as memory `feedback_server_object_to_client_prop_leaks`.

Fix: `viewTurn` returns `{ ...turn, sources: undefined, prompt: opts.holder ? turn.prompt : undefined, view }` (or builds the turn from named fields). Prove it: as P, `GET` the shared conversation and grep the body for a hidden excerpt's words; expect nothing. Note the type `ViewTurn extends MemoryConversationTurn` promises `sources`; make it `Omit<MemoryConversationTurn, "sources" | "prompt">`.

### 2. `must` The writing host cannot list, open, rename or delete a conversation

`components/memory/memory-conversation.tsx:63`: `const LIST = "/api/circles/memory/conversations"`, used by every adapter call but `ask`. `lib/writing-host.mjs` `REACHES` (lines 19-32) names `api/ncp/desk/...`, `api/ncp/session`, `api/identity/(me|login|tokens)` and nothing under `api/circles/`; `restrictedHostRewrites` (`lib/restricted-host.mjs:45`) sends every other path to the 404 page.

Scenario: on ecrire.sanctuaireagentique.com the desk's memory panel mounts; `list()` gets the HTML 404, `api()` reads `{}`, the panel shows "HTTP 404"; `get(id)` returns null for 404 so a `?conversation=` link says "This conversation is no longer there"; `ask` still works through the desk door, so the first answer renders and the conversation exists on the wheel, and it can never be reopened, renamed or deleted from the host it was made on. The `.mia/memory-conversations-261107/walk-desk.mjs` walk ran on the factory host, where every path answers, so it did not see this.

Fix: either add `"api/circles/memory/conversations(?:/|$)"` to `REACHES` (and the writing-host test that lists what the host reaches), or give the panel a `listBase` prop and let the desk route conversations under `api/ncp/desk/<episode>/memory/conversations`, which the host already reaches. Prove it with one request on the writing host.

### 3. `must` A reader of the ceremony who lacks `ask_memory` never sees a conversation shared with them

`app/ceremony/[id]/page.tsx:163`: `{can.ask && <MemoryAsk .../>}`; `can.ask` is `may(who, "ask_memory")` (`app/api/ceremony/[id]/route.ts:72, :100`). The same on home: `components/wall/wall.tsx:112, :148` gate `CirclesMemory` on `data.can.ask` (`app/api/wall/route.ts:114, :164`).

Scenario: H shares a conversation in X; P sits in X and holds no `ask_memory` (the permission "nobody else holds until given it", `lib/community/permissions.ts:117`). `GET /api/circles/memory/conversations?ceremony=X` answers P the row and `GET .../<id>` the thread with `can.reply=false` and `reply_refused` set; the room never mounts the panel, so P sees nothing. The composer "shown disabled with its reason" (synthesis 9) cannot be reached by the one person it was written for.

Rule broken: "shared in a ceremony: read by whoever may read that ceremony".

Fix: mount `MemoryAsk` for every reader of the room (the page already knows the reader may read it) and pass `canAsk={can.ask}`; inside, show the reach radios and allow a new conversation only when `canAsk`, otherwise the list of shared conversations and the thread, with the composer disabled by `can.reply_refused` as built. Home may stay gated on `ask_memory` (nothing is shared there).

### 4. `must` The build does not stand as the file is on disk

`components/memory/memory-conversation.tsx:446` (`TurnFacts`): `<RefreshCw .../>` while the lucide import (lines 18-44) now carries `RotateCcw` and no `RefreshCw`. `tsc --noEmit -p tsconfig.json` on 2026-11-08: `error TS2304: Cannot find name 'RefreshCw'` (the only error in the changed files; the other 73 lines are pre-existing, in `app/admin/ai-models`, `components/ui/chart.tsx`, workflow routes and others). The file was being edited during this review; run `tsc` again before `miadi-refresh` builds.

Fix: import `RefreshCw` or use `RotateCcw` at :446.

### 5. `should` Rename and Delete are offered on conversations the reader does not hold

Wheel `src/ui-components/src/MemoryConversation.tsx:488-491` (`ConversationList`): the Rename and Delete buttons show when `state.adapter.rename` / `state.adapter.remove` exist; Miadi's adapter (`memory-conversation.tsx:196-232`) always defines both. The door refuses with 403 ("Only the one who holds this conversation changes it", `[id]/route.ts:51, :77`).

Scenario: in X's list P sees Rename and Delete on H's shared conversation, opens the delete unfold, presses Delete, gets the refusal as an error line. Nothing is lost; the affordance lies, and the unfold promised a plan that cannot run.

Fix (upstream, a 0.27.7 patch): `ConversationList` takes `canFor?: (s) => { rename?: boolean; remove?: boolean }`; Miadi passes `(s) => (s as Row).can ?? {}` (the rows already carry `can`). Until then no Miadi-only fix exists, since the adapter is per panel and the list has no per-row hook.

### 6. `should` "Ask again" is offered to readers who may not reply

Wheel `MemoryConversation.tsx:600`: the button shows for the latest group whenever `!state.pending`, disabled only while busy. Miadi disables the composer with `can.reply_refused` (`memory-conversation.tsx:346`) but cannot reach this button.

Scenario: P (no `ask_memory`, or the holder who opened the conversation elsewhere, see 9) presses Ask again, the door answers 403 or 409, the thread shows the error.

Fix (upstream, same patch as 5): `ConversationThread` takes `canAskAgain?: boolean`; Miadi passes `can?.reply ?? false`.

### 7. `should` The desk's empty reach is turned into a wrong error and the question is not kept

`app/api/ncp/desk/[episode]/memory/route.ts:108-110` answers `{ mode: "empty", note: "No ceremony you may read is held there yet." }` without `conversation`/`turn`. The adapter (`memory-conversation.tsx:213`) then throws "The memory answered, but this sign-in keeps no conversation."

Scenario: the author's "episode" reach was 1 ceremony at panel load; it is closed or they lose the seat; they reply: the note never shows, the thread shows the sign-in message, and the turn is not kept, while the home and ceremony doors keep an "empty" turn for the same case (`askAndKeep` runs with `scope.ceremonies = []`).

Fix: drop the early return and let `askAndKeep` keep the empty turn like the other two doors; the thread already renders `note` for a non-dialectic turn.

### 8. `should` A legacy writer-token sign-in sees the card and every ask ends in an error after the memory was asked

`lib/identity.ts:197-202`: the writer token is an admin, so it passes `ask_memory` (`*`) and `can.ask`; `holderOf` (`lib/memory-conversations.ts:60-63`) returns null, `askAndKeep` asks once with `wheel().memory.ask` (:268) and answers without `conversation`; the adapter throws (:213) and the answer is dropped. The list door answers `{ conversations: [] }` without `me` (`conversations/route.ts:27`), so the panel cannot tell this sign-in from a person whose list is empty.

Fix: the list door answers `me: null` for a system identity; the panel keeps `me` as `string | null | undefined` and, when `null`, disables the composer with "Sign in as a person to keep conversations; this token asks nothing here" (never asks). The rule "asks once and keeps nothing" stays true for `curl` callers.

### 9. `should` `can.reply` is true where the reply will be refused

`canOf` (`lib/memory-conversations.ts:151-162`) knows the holder and `shared_in`, not the place; `conversationToContinue` (:76-86) refuses 409 when the place differs from `opened_from` and the conversation is not shared here.

Scenario: the holder follows `/?conversation=<id opened in ceremony X>` (or pastes it on ceremony Y's page); `GET <id>` answers `can.reply: true`; the composer is live; the reply answers 409 "This conversation is continued where it was opened." The list's `hrefFor` (`memory-conversation.tsx:269`) avoids this only for rows clicked in the home list.

Fix: `GET <id>` takes `?ceremony=` / `?desk=` like the list door and computes `can.reply` with the place (`opened_from === here || shared_in === here`), setting `reply_refused` to where it is continued, with the `opened.href` the list already builds.

### 10. `should` Place-relative reach kinds are re-anchored to the ceremony a conversation is shared in

`app/api/ceremony/[id]/memory/route.ts:51-53`: `asked = reachKindOf(conversation, …)`; a kind not in `SCOPES` falls to `"ceremony"`; kinds `ceremony`, `circle`, `subject` are then computed from `ceremony` = the room the reply is typed in (:55-63), not the room the conversation was opened in. `PATCH` (`[id]/route.ts:56-63`) accepts any ceremony the holder sits in as `shared_in`, and `conversationToContinue` admits `sharedHere` for any kind.

Scenario (API, not the UI, which shares only into `opened_from`): H opens a conversation in X with "this ceremony", shares it in Y; P replies from Y: the reply reaches Y, `turn_metadata.reach.kind = "ceremony"`, the thread's first turn says "this ceremony" meaning X and the reply means Y. A desk conversation (`episode`) shared into Y is continued with "ceremony" reach while `metadata.reach_kind` still says `episode` and `ReachLine` says "Replies reach this episode".

Rule bent: "a conversation keeps the reach kind it was opened with".

Fix: in the ceremony door, when the conversation's `opened_from` is a ceremony other than this one, compute `ceremony|circle|subject` from the opened ceremony (`wheel().ceremonies.get(c.opened_from)`), and refuse 409 for `episode|circle-of-desk` kinds ("This conversation reaches its episode; continue it at the desk") instead of falling back. One helper for the three doors: `reachFor(conversation, replier, place)`.

### 11. `should` A narrowed home conversation widens when continued from the ceremony it is shared in

`app/api/circles/memory/route.ts:57` honours `metadata.circle_ids` on a reply; the ceremony door's `mine` branch (`ceremony/[id]/memory/route.ts:62`) does not.

Scenario (API, `circle_ids` is no longer sent by the home UI): H opens at home narrowed to circles A and B, shares in X; P replies from X with every circle P sits in. Fix: the `mine` branch filters by `conversation.metadata.circle_ids` when present (the same helper as 10).

### 12. `should` Two memory panels open at once on home from a conversation link

`components/memory/circles-memory.tsx:134`: `useEffect` opens the card when `?conversation=` is in the address. `components/wall/wall.tsx:112, :148` render `CirclesMemory` twice (`lg:hidden` line, `hidden lg:block` panel); the Drawer and the Sheet render in portals, so the parent's `hidden` class does not hide them.

Scenario: a person follows a home conversation link from the ceremony list; on a phone the Drawer and the Sheet both open, two `useMemoryConversations` mount, two list reads, two `GET <id>`, both write the URL. Fix: open only the instance whose layout matches `window.matchMedia("(min-width: 1024px)")`, or render one `CirclesMemory` that chooses Drawer or Sheet itself.

### 13. `should` Every Search Center question now opens a conversation the person did not choose to keep

`components/search/search-center.tsx:185` posts `{ question }` to `/api/circles/memory`; the home door now converses for every person (`circles/memory/route.ts:63`). The result view there shows the answer and nothing of the conversation.

Scenario: a person tries five searches with the memory button; home's list gains five one-turn conversations titled by the search strings, with no way back from the search page. Fix: the Search Center's result links to the conversation it opened (`/?conversation=<id>`, the response carries `conversation.id`), so the record is reachable and the behaviour is the one decided (synthesis 8); or the home door takes `keep: false` for that caller. Say which to Guillaume in one line; the first keeps the decision.

### 14. `could` The trace id is not on the turn

`askAndKeep` (`lib/memory-conversations.ts:272-283`) traces after `converse` and never writes `turn_metadata.trace`; synthesis 13 says "trace id on the turn". The session link works through `sessionId` = conversation id. Fix: `recordTrace` with an id made first (`crypto.randomUUID()`) if `TraceRecord` accepts one, else `conversations.update(id, { metadata })` is the wrong level (metadata is per conversation); add a wheel door to patch a turn's metadata in a later release.

### 15. `could` A hidden source still names its record and time

`viewTurn` (:175, :180) keeps `id: provider:wheel_id` and `created_at` for a hidden source. The beat id of a circle the reader does not sit in is not a quote, and no Miadi door opens a beat by id without its ceremony's read check that I found; it is still more than "the circle's name only". Fix: omit both when hidden.

### 16. `could` An admin who does not sit in the shared ceremony reads the room but not the quotes

`mayRead` (:214-220) admits admins through `ceremonyReader(identity)` (admin override, `lib/ceremony-access.ts:30`); `viewTurn` hides with `seated` = `seatOnly`. The admin reads every turn of X on its page and "Said in <circle>, which you do not sit in" in the conversation. Consistent with "sit in", inconsistent with what the admin can open one scroll away. Fix: decide one rule and name it in the file header; if "may read the ceremony" is the rule, pass `ceremonyReader(identity)` to `viewTurn` for the shared ceremony's own sources.

### 17. `could` Share from a room while shared elsewhere moves the share silently

`ActiveBar` (`memory-conversation.tsx`, `holds && shareIn && !sharedHere`) offers Share when `shared_in` names another ceremony (API-made state); confirming overwrites it. Fix: show "Shared in <other ceremony>; unshare there first" (the view already carries `shared_ceremony`).

### 18. `could` Unshare runs on the press

`ActiveBar`: the UserMinus button calls `onShare(null)` without the unfold that share and delete have; readers lose the thread at once. Fix: the same unfold with one line, "Readers of <ceremony> lose it now; your copy stays".

## Checked and standing

- Rules held: a legacy token keeps nothing (home 403, ceremony and desk ask once); a conversation shared nowhere is continued by its holder only (`conversationToContinue` :84 and the wheel :287-289); share needs a seat (`[id]/route.ts:59`, `seatOnly`); unshare before delete (wheel refuses 409, the list hides the confirm); each turn's reach is computed from the replier in all three doors; the holder keeps rename, share, unshare and delete without a ceremony check (:158-160); every person's turn is traced with `sessionId` = conversation id (:271-283); 404 for a conversation the reader may not read (`[id]/route.ts:26`); the retry path asks the group's first question with the replier's reach, and the wheel keeps both answers.
- The hook: `settle` keeps the earlier `ViewTurn`s and appends the new one; `change` after remove clears the active and the URL; `open` on a missing id shows the message and clears the URL; `refresh`/`open` busy states do not mask each other.
- Older callers: the ceremony door's only caller is the new `MemoryAsk`; the home door's other caller is the Search Center (13), whose `MemoryAnswer` fields all remain in `askAndKeep`'s answer; the desk door's only caller is the new panel. The response shapes are supersets.
- Installed packages: `@medicine-wheel/{client,memory,ui-components,community-identity}` 0.27.6; `ui-components/dist/index.d.ts:16-17` exports what Miadi imports; `MemoryConversation.js` carries `'use client'`.

## Against Mia's expectation

Read after the findings above were written (`expectation-before-review-2.md`, "Code review", five points).

- Her 1 (every ceremony and circle listed on each GET): true, and I left it out as performance, not correctness. It is three wheel reads per `GET <id>` plus one edge scan, and `circlesById()` on every ask; the list door adds one `ceremonies.get` per distinct `opened_from`, in sequence (`conversations/route.ts:48-51`). Worth one cache keyed by the wheel's `updated_at` later; not a blocker.
- Her 2 (an admin reader sees quotes hidden by `seatOnly`): finding 16, as `could`. We agree on the fact; I did not pick the rule for her.
- Her 3 (narrowing kept only when `metadata.circle_ids` was written): the home door writes it on every narrowed new conversation (`circles/memory/route.ts:76`), so that half holds. The half she did not name is finding 11: the ceremony door ignores it when the shared conversation is continued there.
- Her 4 (a system token on the ceremony door gets an answer and the panel shows an error): finding 8, with the cause the panel cannot see (`me` absent, not null) and the fix on the list door.
- Her 5 (ask() during a list refresh): read and found standing. `refresh` sets busy only when nothing else is busy and clears only its own mark; `ask` works on `activeRef`, and `settle` upserts the summary into whatever list `refresh` lands after it. The one order that bites is `refresh` landing after `settle` with a list read before the ask: `setConversations(await list())` then replaces the upserted row with the older list, so the new conversation is missing from the list until the next refresh, while the thread shows it. Narrow; `could`. Fix: `refresh` merges by id with the newer `updated_at` instead of replacing.

Found here and not in her list: 1 (the hidden quotes travel in `turn.sources` and `turn.prompt`), 2 (the writing host does not reach the conversations door), 3 (readers without `ask_memory` never see a shared conversation), 4 (`RefreshCw` not imported), 5 and 6 (rename, delete and ask-again offered to readers who may not), 7 (the desk's empty reach), 9 (`can.reply` without the place), 10 (place-relative kinds re-anchored), 12 (two panels open on home), 13 (Search Center conversations), 14, 15, 17, 18.

Her five were the quiet ones: performance, an admin edge, a metadata detail, the system token, a race. The four `must`s are each a boundary the walk did not cross: a second person's browser reading the JSON, the second host, a reader without the permission, and the compiler.

## Counts

18 findings: 4 must (1, 2, 3, 4), 9 should (5, 6, 7, 8, 9, 10, 11, 12, 13), 5 could (14, 15, 16, 17, 18).
