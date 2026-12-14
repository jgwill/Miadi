# @miadi/factory-gate

Admit a write in a service outside the Miadi factory on the factory's own answer.

A service that is not the factory (a studio on a phone, an episode room) holds one secret of its own, the writer token. A person holds a token the factory issued, and only the factory knows whose it is. This gate:

- admits the **writer token** (`MIADI_API_TOKEN_WRITER`) by comparing it locally. It is never sent anywhere.
- admits **any other token** only when the factory, asked at `GET <factory>/api/identity/me` with that token as Bearer, names a person whose API tier is `write`.
- keeps the factory's answer briefly under a SHA-256 of the token, never the token itself: an admission for 60 s, a refusal for 15 s.
- **refuses** when the factory cannot be reached, and keeps nothing, so the next request asks again.
- sends a token only over HTTPS, or over plain HTTP to loopback or a tailnet address (`100.64.0.0/10`). A redirect from the factory is refused.

No dependencies. Node 20.19 or later, or any runtime with `fetch`, `Request` and Web Crypto.

## Use

```ts
import { createFactoryGate } from "@miadi/factory-gate"

// One per process, at module scope: it keeps the answers.
const gate = createFactoryGate()

export async function POST(request: Request) {
  const admission = await gate.admit(request)
  if (!admission.write) return Response.json({ error: "Unauthorized", reason: admission.reason }, { status: 401 })
  // admission.via is "writer" or "person"; admission.person names who, with their role.
}
```

A sign-in form that posts a token checks it with `await gate.admitToken(token)`.

### The admission

| field | meaning |
|---|---|
| `write` | the caller may write |
| `via` | `"writer"` (this host's writer token), `"person"` (a person the factory vouches for), or `null` |
| `tier` | the factory's API tier for the token: `"write"`, `"read"` or `null` |
| `person` | `{ id, name, role }` when the factory named a person |
| `reason` | why not: `no-token`, `not-a-person`, `read-tier`, `factory-unreachable`, `insecure-factory-url`; `null` when admitted |

### Carriers

The token is read from `Authorization: Bearer <t>`, then `x-miadi-token: <t>`, then `?token=<t>`, then the `miadi_identity` cookie (`IDENTITY_COOKIE`). `presentedToken(request)` returns it.

## Configuration

| option | environment | default |
|---|---|---|
| `writerToken` | `MIADI_API_TOKEN_WRITER` | none: only persons are admitted |
| `factoryUrl` | `MIADI_URL`, then `MIADI_URL_BASE` | `https://miadi.sanctuaireagentique.com` |
| `admitMs` | | `60000` |
| `refuseMs` | | `15000` |
| `timeoutMs` | | `10000`, one question to the factory |
| `maxEntries` | | `500` answers kept |
| `fetch`, `now` | | the global `fetch`, `Date.now` (for tests) |

The environment is read at each call, so a service started before its variables were set picks them up. Passing `null` for an option means "none", not "read the environment".

A person whose role changes in the factory is seen at the next question, within `admitMs`. `gate.clear()` forgets every kept answer.

## License

MIT
