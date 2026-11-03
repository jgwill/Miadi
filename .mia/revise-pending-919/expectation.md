# What I expect the independent review of c48d244f to find (written before reading it)

Seat t8-merge-prep-screenwalk-261103-miadi-stuff-and-consolidate-2611031413, Claude Opus 5.5, 2026-11-03.

- E1. The version gate is optional: an approval-page POST or a /research decision that sends no `version` is decided without a stale check. /research's page does not send one yet.
- E2. Retired requests are stored as `approval_state: declined` with receipt decision `superseded`; surfaces that read `approval_state` alone (mission_status, /missions) will call them declined or cancelled.
- E3. `get_request_history` redacts every version's body with the standing request's actor, which is right only because supersede requires the same requester.
- E4. The card HTML shows the version only through the title suffix; nothing on the card says what changed from the previous version.
- E5. Revisions and the stale check are safe inside one connector process only; two processes on one ledger would race.
