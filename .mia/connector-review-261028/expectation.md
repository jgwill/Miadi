# What I expect the review of @miadi/connector 0.1.6 to find

Written before the reviewer is launched (seat chimera-miadi-mcp, 2026-10-28), so the
contrast with what it returns is measured, not remembered. Ref: jgwill/Miadi#877, #816.

Scope given to the reviewer: packages/connector (all of src and test), lib/session-view.ts,
app/api/session/route.ts, app/api/session/[id]/route.ts.

## Expected findings

- X1 Two clicks (card and approval page, or two cards) racing on one request can both pass
  the `awaiting_approval` check and run `executeApproved` twice. Only the run brief is
  protected (`wx`); a review operation or an episode link would run twice.
- X2 `/authorize/confirm`, `POST /approve/:id` and `POST /records/:id` take a person token
  with no rate limit, so a token can be guessed against them; the SDK limits only its own
  OAuth endpoints.
- X3 Calls to the review service and to GitHub in `get_context` have no timeout; a hung
  upstream holds the MCP request open.
- X4 The direct-token cache keeps a person for 5 minutes after Miadi deactivates them.
- X5 `Ledger.all()` re-reads the whole file on every tool call; fine today, linear later.
- X6 `oauth.json` read-modify-write is safe only within one process.
- X7 Small: the card's "What exactly is asked" can carry long bodies; some tool descriptions
  promise behaviour the code no longer has after the #879 changes.

## What I do not expect

- An auth bypass on `/mcp`, or the model reaching the decision token.
