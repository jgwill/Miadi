# A person's profile

A person in Miadi is a node on the chronicle wheel: a `human` node, or an
`agent` node when software holds the seat. The fields of a profile are read
from that node by `personFromNode` in `@medicine-wheel/community-identity`.
Miadi never keeps a second copy. Ref: jgwill/Miadi#874, jgwill/medicine-wheel#170.

## Fields

| field | stored at | who edits it | where |
|---|---|---|---|
| `name` | `node.name` | the person, an admin | `/me`, `/admin` person editor |
| `email` | `metadata.email` | the person, an admin | `/me`, `/admin`. One address is one person (jgwill/Miadi#705) |
| `github_handle` | `metadata.github_handle` | the person, an admin | `/me`, `/admin`. One handle is one person, compared without case. Since suite 0.27.1 |
| `role` | `metadata.role` | an admin | `/admin` |
| `status` | `metadata.status` | an admin | `/admin` (deactivate, reactivate) |
| `api_access` | `metadata.api_access` | an admin | `/admin` |
| `grants` | `metadata.grants` | an admin | `/admin`. Miadi's own field, read by `personGrantsOf` (`lib/community/permissions.ts`) |
| `being` | `node.type` (`human` or `agent`) | an admin | `/admin` |
| `direction` | `node.direction` | at creation | no form |

Tokens are never on the wheel. They live in `/srv/miadi/identity/credentials.jsonl`.

## The GitHub handle

The GitHub login the seat answers to, stored without the `@`.
`normalizeGithubHandle` accepts what GitHub accepts as a login: letters, digits
and single hyphens inside, at most 39 characters. A leading `@` is dropped.
The handle is kept as typed and compared without case, because GitHub logins
are case-insensitive.

| request | body | answer |
|---|---|---|
| `GET /api/identity/me` | | `person.github_handle` when set |
| `PATCH /api/identity/me` | `{ "github_handle": "miadisabelle" }`, or `null` / `""` to remove | `{ person }` |
| `GET /api/identity/people/<id>` (admin) | | `person.github_handle` when set |
| `PATCH /api/identity/people/<id>` (admin) | `{ "github_handle": "miadisabelle" }`, or `""` / `null` to remove | `{ person }` |
| `POST /api/identity/people` (admin) | `{ "name", "role", "github_handle" }` | `201 { person, token }` |

A value that is not a login answers `400`. A handle another person holds answers
`409`. Every change writes a `person.updated` audit entry with `github_handle`
(`null` when removed).

To find who holds a handle on the server, `personByGithubHandle(handle)` in
`lib/identity.ts`.

## Adding a field

A field that describes the person goes upstream first, so every host that
reads the wheel reads it the same way (`skills/medicine-wheel-upstream-delivery`).

1. jgwill/medicine-wheel `src/community-identity/src/people.ts`: the field on
   `Person`, in `NewPersonSchema`, written by `personNode`, read by
   `personFromNode`, and a `<field>Patch(value | null, metadata)` that sets or
   removes it. Tests in `tests/community-identity.test.ts`, a README paragraph,
   a suite release.
2. Miadi: the type in `lib/community/client.ts`, the `PATCH` of
   `app/api/identity/me/route.ts` (when the person may edit it) and of
   `app/api/identity/people/[id]/route.ts`, and `POST /api/identity/people`.
   A field that names one person (an address, a handle) gets a
   `personBy<Field>` lookup in `lib/identity.ts` and a `409` on a duplicate.
3. The form in `app/me/page.tsx` and `components/admin/person-detail.tsx`.
4. A row in the table above.

A field only Miadi reads (as `grants` is) may stay in Miadi, in
`node.metadata`, read where it is used.
