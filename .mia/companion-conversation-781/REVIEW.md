# Second opinion on 4ce62ab2..09678c19 and what was done with it

Reviewer: a general-purpose subagent (Opus 5.5), given the diff range and the rules, not my
expectation. My expectation (EXPECTATION.md, committed first) named the session-name class of
leak only for fields inside the thread, and the ledger-down label. The reviewer found the leak
one level up.

| code | finding | done |
|---|---|---|
| F1 | `room` is sent to the browser whole, so `room.companionVoices` carried every voice's tmux session name to any reader | page sends `{ ...room, companionVoices: [] }` |
| F2 | reply records reached every reader, including 8 of ep120's 28 replies that were never voiced | a reader who may not write sees voiced replies only, as `speakable` text |
| F3 | cards leading off this Miadi (trading tailnet, Langfuse) reached every reader | a reader who may not write keeps only cards that became local paths |
| F4 | the conversation page's title named a community episode to a visitor | `generateMetadata` returns `{}` when the episode is hidden |
| F5 | take ids (recording times) reached readers in the page data | `take: null` for a reader who may not write |
| F6 | with the ledger down every reply read "Not voiced." | `ledgerUnread` on the room, `voicesRead` in the package, a note on the page |
| F7 | a failed `tailscale status` was cached until restart | a failed lookup is tried again after a minute |
