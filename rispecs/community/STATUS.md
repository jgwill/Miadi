2026-09-18: **Not the source of truth.** These ten files were carried in from STPB-era work (jgwill/Miadi#318) before the community layer existed. The implementation that exists is elsewhere and is what to read first:

- the shape (people, roles, permission map, circles, memberships, invitations, credentials, audit, community config): `@medicine-wheel/community-identity` (jgwill/medicine-wheel `src/community-identity/`, 0.14.1);
- Miadi's doors: `lib/identity.ts`, `app/api/identity/**`, `app/api/circles/**`, `app/api/ceremony/[id]/**`; pages `/me`, `/register`, `/circles`, `/admin`; components under `components/community/` and `components/admin/`;
- the record: jgwill/Miadi#647 and episode miadi-chronicle://349 (`review-claude-1-260918.md` holds Guillaume's decisions).

Where a file here disagrees with the code, the code is current. Revise or archive these files (`_archived_*`) when the community layer's own rispec is written; do not implement from them.
