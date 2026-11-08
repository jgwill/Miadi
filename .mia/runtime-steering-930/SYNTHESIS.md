# The independent review of #930 against what I expected

Reviewer: a fresh subagent (Opus 5.5 class) given the diffs and the issue, not my conclusion. Expectation committed first in 152abebb.

| expected | found | who saw it |
|---|---|---|
| E1 the race after Stop is narrow | F1: not narrow. The registry stays busy through the slowest Stop hook (median 3.4 s, p90 8.5 s over 1024 turns here), and a dead session read the same | I named it and rated it too low. The reviewer measured it |
| E2 a hook echoing the id could read as delivery | F13: the real record is `hook_success`, written about 3 ms before `hook_additional_context`, so my evidence named a record that only shows the hook exited | Both, the fixture half by the reviewer |
| E3 `expect_next_action` matches by accident | not raised | Mine alone, still true, and the field says what it matches |
| E4 `claimed/` refuses a repeat forever | not raised; F6 is the inverse: the duplicate check missed the typed route | The reviewer |
| E5 a grant marker contradicts a person's decision | F3: reproduced, and also the inherited expiry | Both |
| fake boundary: Stop's record, `agent_id` | `agent_id` confirmed in the binary; Stop's `hook_blocking_error` read correctly | The reviewer checked what I had only read |

What I did not expect, all from the reviewer:

- F2: a retry with the same key after the last attempt asked for a new approval of a steer already queued.
- F4: a steer revoked by id stayed approvable.
- F5: the receipt came after the 4 s settle, so a retry inside it sent the correction again by the other route.
- F7: `route` was set before the send.
- F8: an approved steer projected `completed` while queued.
- F9: read-tier records held a transcript path.
- F10: a hook on an interrupted tool claims and Claude Code drops the message.
- F11: grant-wide revocation omitted what was consumed.
- F12: a tool result quoting a typed steer read as delivered.
- F14: the fast path read all of stdin, 12 s at 50 MB, past the hook's timeout.

## Disposition

- F1: fixed, in two parts. `delivery.continuation` states what will carry it, and the factory runner's existing timer gives an idle seat one prompt (`wakeIdleSteers`).
- F2 to F7, F9 to F14: fixed, each with a test. With F1 that makes 13 fixed; F8 and F15 are partial.
- F8: half fixed. An approved steer now projects in progress, and a forwarded one says its delivery holds the truth. The ledger state still does not advance when the model reads it, because delivery is computed at read time from the runtime's evidence. Open.
- F15: the README states why hooks and not the socket. State names follow the mission's section D. `queued_at_runtime` plus `continuation` carries the issue's `awaiting_agent_continuation`. No real session has proved a changed decision yet: that is the live test.

## What this says about my reading

Every high finding was at a seam between two parts that each passed their own tests: the door and the session's receipt, the hook and the transcript, the person's decision and the grant. The same place the last review of mine found them.
