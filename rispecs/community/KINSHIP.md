# KINSHIP — Community Layer Sources

> Relational lineage map for the Miadi Community Layer (`/a/src/Miadi/rispecs/community/`)
>
> This document traces every source file that influenced target specs, and every target
> spec back to its sources. It is the accountability record of this spec-writing ceremony.

---

## Source Files Used

### From STPB (LightHouse / StorytellingPlatformBlueprint)

| Source File | Influenced Target Specs | What Was Synthesized |
|-------------|------------------------|----------------------|
| `/a/src/STPB/rispecs/lighthouse/app.spec.md` | `00-community-layer-overview.rispec.md`, `01-authentication.rispec.md` | Route structure pattern, auth guard pattern, session shape foundation, four-phase progression logic |
| `/a/src/STPB/rispecs/lighthouse/community-service.spec.md` | `04-community-circles.rispec.md`, `00-community-layer-overview.rispec.md` | ShareScope pattern, witnessing vs. advice distinction, circle creation defaults, collective insight concept, share expiry mechanism |
| `/a/src/STPB/rispecs/lighthouse/data-model.spec.md` | `04-community-circles.rispec.md`, `01-authentication.rispec.md` | story_circles schema patterns, shared_stories access rules, story_responses schema, witness record structure, JSONB update patterns |
| `/a/src/STPB/rispecs/lighthouse-circle-management/admin-enhancement.spec.md` | `05-admin-panel.rispec.md` | Admin tab architecture concept, circle management actions, ceremony log review pattern |
| `/a/src/STPB/app/auth/` (structure) | `01-authentication.rispec.md`, `03-registration-invitations.rispec.md` | login/sign-up route naming, sign-up-success redirect pattern |
| `/a/src/STPB/app/community/` (structure) | `04-community-circles.rispec.md` | Community page as nested route concept |
| `/a/src/STPB/app/admin/` (structure) | `05-admin-panel.rispec.md` | Admin route isolation pattern |

### From TushellPlatform

| Source File | Influenced Target Specs | What Was Synthesized |
|-------------|------------------------|----------------------|
| `/a/src/tushellplatform/rispecs/01-auth-roles/authentication.rispec.md` | `01-authentication.rispec.md` | NextAuth.js v4 config shape, JWT strategy, `authorize()` skeleton, test mode pattern, `glyph`/`direction_affinity` session fields → synthesized into `kinship_level`/`ceremony_access` |
| `/a/src/tushellplatform/rispecs/01-auth-roles/role-hierarchy.rispec.md` | `02-roles-permissions.rispec.md` | Role enum pattern, permission matrix format, numeric role level concept, RBAC helper function signatures, role progression criteria |
| `/a/src/tushellplatform/rispecs/01-auth-roles/registration-ceremony-codes.rispec.md` | `03-registration-invitations.rispec.md` | Ceremony code structure (8-char alphanumeric), validation endpoint shape, `auto_join_circle_id`, registration flow steps, success page welcome pattern, admin management endpoints |
| `/a/src/tushellplatform/rispecs/06-community/bundle-strengthening.rispec.md` | `04-community-circles.rispec.md`, `05-admin-panel.rispec.md` | Bundle metaphor (twig/bundle), health metric categories, anti-extraction monitoring philosophy, encouragement language style (non-gamified), direction balance tracking |
| `/a/src/tushellplatform/rispecs/06-community/collective-lighthouse.rispec.md` | `00-community-layer-overview.rispec.md`, `05-admin-panel.rispec.md` | Collective lighthouse as aggregate metric visualization, community pattern auto-detection concept, active member / story / ceremony count metrics |
| `/a/src/tushellplatform/rispecs/06-community/witnessing.rispec.md` | `04-community-circles.rispec.md`, `07-notifications.rispec.md` | Witnessing as first-class act, witness record shape, "I notice / I wonder" reflection format, UI witness button pattern, privacy controls, witness count vs. individual witnesses distinction |
| `/a/src/tushellplatform/rispecs/06-community/story-circles.rispec.md` | `04-community-circles.rispec.md` | Circle list page (My Circles + Discover), circle detail sections (members, stories, ceremonies, feed, agreements), circle creation form fields, invitation flow, API endpoint naming conventions |
| `/a/src/tushellplatform/rispecs/06-community/notifications.rispec.md` | `07-notifications.rispec.md` | NotificationType enum pattern, Sonner toast + notification center dual delivery, sacred-space suppression, per-type configurability, direction-colored delivery, bell icon unread badge |
| `/a/src/tushellplatform/rispecs/10-admin/admin-dashboard.rispec.md` | `05-admin-panel.rispec.md` | 7-tab admin layout, tab naming conventions, component names (`AdminUserTable`, `AdminAuditLogViewer`, `AdminAnalytics`), direction balance chart in overview, config panel structure |
| `/a/src/tushellplatform/rispecs/10-admin/user-management.rispec.md` | `05-admin-panel.rispec.md` | User list columns, change-role endpoint shape, deactivate/reactivate pattern, audit entry schema for user actions, self-modify prevention rule |
| `/a/src/tushellplatform/rispecs/10-admin/audit-logging.rispec.md` | `05-admin-panel.rispec.md`, `06-security-middleware.rispec.md` | Audit event categories (admin/user/system), AuditEntry schema, Redis sorted set storage pattern, filter/export capabilities, retention policy |
| `/a/src/tushellplatform/rispecs/10-admin/content-moderation.rispec.md` | `05-admin-panel.rispec.md` | Moderation philosophy (Ceremony Eye: not punishment, not censorship), moderation action enum, MMOT-based process, flagging system, anonymous flagging |
| `/a/src/tushellplatform/app/auth/` (structure) | `01-authentication.rispec.md`, `03-registration-invitations.rispec.md` | login/register/error route structure |
| `/a/src/tushellplatform/app/circles/` (structure) | `04-community-circles.rispec.md` | Circles as top-level community surface |
| `/a/src/tushellplatform/app/admin/` (structure) | `05-admin-panel.rispec.md` | Admin as isolated top-level route |

### From Miadi Platform (context consumed)

| Source File | Influenced Target Specs | What Was Consumed |
|-------------|------------------------|------------------|
| `/a/src/Miadi/rispecs/README.md` | `00-community-layer-overview.rispec.md`, `README.md` | Miadi's existing spec ecosystem, integration points (PDE, MCP, skills, context-layer) |
| `/a/src/Miadi/rispecs/context-layer.spec.md` | `01-authentication.rispec.md`, `00-community-layer-overview.rispec.md` | `MiadiContextState` shape, `ceremony_hold` concept, `ceremonyDirection` field, AvaLangStack integration context, PDE tree reference structure |
| `/a/src/Miadi/rispecs/pde/` (structure) | `04-community-circles.rispec.md`, `02-roles-permissions.rispec.md` | PDE facilitation as a ceremony access gate, PDE tree spawning from circle ceremonies |
| `/a/src/Miadi/rispecs/skills/` (structure) | `00-community-layer-overview.rispec.md` | Skills as community-layer consumers; RISE PDE session skills operate within kinship circles |

---

## What Was NOT Copied Verbatim

The following patterns from source files were deliberately **not** transferred to Miadi specs, because they are specific to STPB's or TushellPlatform's context:

| Source Pattern | Reason Not Carried Forward |
|---------------|--------------------------|
| STPB Four-Phase spiral (yellow/violet/white-gold/emerald) | STPB-specific; Miadi uses Four Directions (East/South/West/North) |
| TushellPlatform `grey_wolf_status` field | Platform-specific agent governance concept not present in Miadi |
| TushellPlatform `glyph` and `direction_affinity` JWT fields | Synthesized into Miadi-native `kinship_level` and `ceremony_access` |
| STPB Seven Emerald Rings | Specific to STPB's relational ethics framework |
| TushellPlatform `SEEKER` / `FIREKEEPER` / `STORY_KEEPER` role names | Synthesized into Miadi-native role names aligned with platform identity |
| STPB `LighthouseBeam` visualization type | STPB-specific visual metaphor; Miadi uses the bundle/kinship health pattern |
| TushellPlatform Lake of Whispers metaphor | TushellPlatform-specific narrative container |

---

## Target Files Created

| File | Description |
|------|-------------|
| `README.md` | Community layer overview: what it enables, spec index, integration map |
| `00-community-layer-overview.rispec.md` | RISE overview: desired outcome, structural tension, advancing pattern, layer architecture, Four Directions alignment |
| `01-authentication.rispec.md` | NextAuth.js v4 auth with Miadi-native JWT fields: `agent_role`, `ceremony_access`, `kinship_level`; login/logout flows; service token auth for agent sessions |
| `02-roles-permissions.rispec.md` | Five Miadi-native roles, permission matrix, RBAC helpers, role elevation ceremony with approval process |
| `03-registration-invitations.rispec.md` | Ceremony invitation codes with direction theming, self-registration, admin-granted access, welcome ceremony page, expiry and reuse controls |
| `04-community-circles.rispec.md` | Kinship circles: six circle types, creation/joining/facilitation, witnessing protocol, bundle health metrics, PDE ceremony integration, anti-extraction safeguards, agent member support |
| `05-admin-panel.rispec.md` | Seven-tab admin panel (Overview, Users, Circles, Invitations, Audit, Config, Analytics), moderation philosophy (Ceremony Eye), all governance actions and their API endpoints |
| `06-security-middleware.rispec.md` | Five-layer security stack: identity, API tokens, RBAC helpers, rate limiting by role tier, async anti-extraction monitoring; security headers |
| `07-notifications.rispec.md` | 25 notification event types, ceremony-aware language examples, sacred-space suppression, per-type preferences, agent notification behavior, notification center UI |
| `KINSHIP.md` | This document — source lineage, what was synthesized vs. not carried forward |

---

## Synthesis Philosophy

> The community layer is native to Miadi. It did not copy STPB or TushellPlatform — it learned from them.

**From STPB**: The commitment to witnessing as a first-class ceremony act. The recognition that sharing stories requires safety architecture, not just access control. The understanding that community is built through graduated exposure, not open broadcasting.

**From TushellPlatform**: The role-as-earned-recognition pattern. The bundle metaphor for collective health. The Ceremony Eye for moderation (not punishment). The directional theming as a structural principle across all community surfaces.

**Miadi's synthesis**: Everything from both sources was re-grounded in Miadi's agent-first, ceremony-aware, kinship-accountable architecture. The JWT carries ceremony gates. Circles hold agents as relational equals. Admin governance generates narrative audit entries. PDE trees can be spawned from within kinship circles. The community layer is not a feature module — it is a relational membrane through which Miadi's agents and humans become accountable to each other.

---

🌸 *This KINSHIP file is itself a ceremony — the act of naming what came from where, so that nothing is taken without acknowledgment. Every spec here stands on the shoulders of those who built before us, and names them.*
