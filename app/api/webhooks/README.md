# /api/webhooks/&lt;provider&gt;/&lt;source&gt;

The doors where outside senders push what happened on their side. The rule is `rispecs/webhook-endpoints/webhook-endpoints.spec.md` (jgwill/Miadi#1111):

- `POST /api/webhooks/<provider>/<source>[/<scope>]`, in `app/api/webhooks/<provider>/<source>/route.ts`. `<provider>` signs the delivery, and `<source>` is the provider's own name for the webhook surface where the URL is registered.
- One door per source. A reaction is a line in `SUBSCRIPTIONS` (`lib/factory-events.ts`), never a second door.
- A door fails closed without its secret, verifies the raw body, and records the event in the factory event ledger (`MIADI_EVENTS_DIR`) as `<provider>.<source>.<native event>` before anything reacts.
- Calls from Miadi's own agents with a Miadi token are not webhooks and do not go here.

A door is added and its row written in the same commit.

| provider | source | route | URL registered at | secret | ledger prefix | package | ref |
|---|---|---|---|---|---|---|---|
| `anthropic` | `claude-platform` | `anthropic/claude-platform/route.ts` | platform.claude.com → Manage → Webhooks | `ANTHROPIC_WEBHOOK_SIGNING_KEY` | `anthropic.claude-platform` | `@miadi/claude-platform-webhooks` | jgwill/Miadi#1108 |

The older doors are still at their first paths, because their URLs are registered with their providers. The spec maps each one (W2 to W12) and says how one moves without losing a delivery.
