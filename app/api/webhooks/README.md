# /api/webhooks/&lt;provider&gt;

Each folder here receives the webhooks of one outside provider: `POST /api/webhooks/<provider>`, in `app/api/webhooks/<provider>/route.ts`.

A provider's door verifies the delivery by the provider's signature, not by a Miadi token. It records the event in the factory event ledger (`MIADI_EVENTS_DIR`, `lib/factory-events.ts`) as `<provider>.<event type>` before anything reacts. A reaction is a line in `SUBSCRIPTIONS`.

| provider | route | package | ref |
|---|---|---|---|
| `claude-platform` (platform.claude.com) | `claude-platform/route.ts` | `@miadi/claude-platform-webhooks` | jgwill/Miadi#1108 |

Older doors are still at their first URLs, because those URLs are registered with their providers: `app/api/media-generation/elevenlabs/webhook`, `app/api/notion/webhook`, `app/api/ceremony/webhook/github`. Moving one means changing its URL with the provider at the same time.
