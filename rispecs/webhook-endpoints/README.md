# webhook-endpoints

Every push the factory receives from an outside sender arrives at `POST /api/webhooks/<provider>/<source>[/<scope>]`, one door per source, and is recorded in the factory event ledger as `<provider>.<source>.<native event>`.

**Status:** 📋 Proposed. The Anthropic door follows it, and the other doors are mapped and wait on H1 to H5. Tracking: jgwill/Miadi#1111.

| Read | File | RISE |
|---|---|---|
| 1 | `01-reverse-engineer.md`: the twelve doors and three look-alikes found on 2026-11-27 | R |
| 2 | `02-intent.md`: desired outcome, current reality, tension, beloved qualities | I |
| 3 | `webhook-endpoints.spec.md`: the path, one door per source, what a door does, ledger names, secrets, the registry, moving a registered door, the mapping, held decisions | S |
| — | `webhook-endpoints.kin.md`: relatives | I |

The registry the spec asks for is `app/api/webhooks/README.md`.
