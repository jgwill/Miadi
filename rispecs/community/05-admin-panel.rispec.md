# Admin Panel — Miadi Community Layer

> **RISE Framework Specification** | v1.0
>
> Layer: `community/admin` | Required roles: `community_admin`, `platform_keeper`
> Depends on: all other community layer specs

---

## 🎯 Desired Outcome

A `community_admin` or `platform_keeper` can perform every governance action for the Miadi community in a single, ceremony-aware tabbed interface. Every action is tracked, every significant change generates an audit entry, and the interface communicates governance as **relational stewardship** — not system control.

---

## 🌊 Structural Tension Dynamics

### Current Reality

No admin surface exists for Miadi's community layer. Governance actions (if needed) would require direct database manipulation or one-off API calls. There is no single place to understand the community's health, respond to moderation flags, or manage invitation codes.

### Desired Outcome

An admin panel that feels native to Miadi — ceremony-aware language, Four Directions orientation, kinship framing. Tabs are organized by the governance concern (people, spaces, access, accountability, configuration, insight), not by technical function.

### Advancing Pattern

```
Admin logs in → directed to /admin
  → Overview tab: understand community health at a glance
  → Users tab: act on members (role changes, deactivation, elevation)
  → Circles tab: review circle health, moderate if needed
  → Invitations tab: create and manage invitation codes
  → Audit tab: review the community's accountability record
  → Config tab: set platform parameters
  → Analytics tab: understand patterns and advancing direction
```

---

## 🔒 Access Control

**Route**: `/admin`

All `/admin` routes require `community_admin` or `platform_keeper` role. Middleware redirects insufficiently privileged users to `/community?reason=insufficient_role`.

Every API call to `/api/admin/*` performs server-side role verification — client-side role display is never the final gate.

---

## 📑 Tab Architecture

### Tab 1: Overview (🌊 Collective Lighthouse)

**Purpose**: Understand community health at a glance.

**Displays**:
- Active members: 24h / 7d / 30d counts
- Stories shared this period
- Ceremonies held this period
- Circles active this period
- Direction balance chart (stories/ceremonies by East/South/West/North)
- Bundle strength score (aggregate kinship health across all circles)
- Recent audit log entries (last 10, with links to full audit)
- Flagged content count (moderation queue size)

---

### Tab 2: Users (👤 Community Stewardship)

**Component**: `<AdminMemberTable />`

**Columns**: Name, Email, Role, Kinship Level, Agent Role, Joined, Last Active, Status, Actions

**Actions per user**:

| Action | Available to | Requires Reason |
|--------|-------------|-----------------|
| Change role | admin, keeper | ✅ |
| Grant additional ceremony access | admin, keeper | ✅ |
| Revoke ceremony access | admin, keeper | ✅ |
| Deactivate (soft) | admin, keeper | ✅ |
| Reactivate | admin, keeper | ✅ |
| Issue API token | keeper only | ✅ |
| View profile detail | admin, keeper | ❌ |

**User detail view** (expandable row or modal):
- Full profile
- Role elevation history
- Active circle memberships
- Recent witnessing events
- API tokens (metadata only; token values never re-shown)
- Audit entries targeting this user

**Admin cannot self-modify** their own role or deactivate their own account (prevents lockout).

---

### Tab 3: Circles (🔥 Circle Stewardship)

**Component**: `<AdminCircleManager />`

**Shows**: All circles (including private) with facilitator, member count, health score, circle type, direction focus, status.

**Actions**:

| Action | Available to | Notes |
|--------|-------------|-------|
| View circle detail | admin, keeper | Full member list visible |
| Change facilitator | admin, keeper | Requires reason; notification sent |
| Deactivate circle | admin, keeper | Soft archive; members notified |
| Restore circle | keeper only | Reactivation with audit entry |
| View bundle health | admin, keeper | Full health metrics breakdown |
| Remove member from circle | admin, keeper | Requires reason; notification sent |

**Circle health dashboard** shows the four-component health score per circle, with direction balance visualization.

---

### Tab 4: Invitations (🌱 Entry Ceremony Management)

**Component**: `<AdminInvitationManager />`

**Shows**: All invitation codes with:
- Code string, name, direction theming
- Validity window (valid_from → valid_until)
- Capacity (current_uses / max_uses)
- Linked circle (if any)
- Active/deactivated status

**Actions**:
- **Create Code**: Full form (see `03-registration-invitations.rispec.md` — Code Creation)
- **Deactivate Code**: Requires deactivation reason; any in-progress registrations using this code are still completed
- **Extend Validity**: Change `valid_until` date
- **Increase Capacity**: Change `max_uses`
- **View Usage Log**: List of registrations that used this code (user IDs, timestamps)

**Bulk actions**:
- Deactivate all expired codes (cleanup)
- Export code list as CSV

---

### Tab 5: Audit (❄️ Accountability Record)

**Component**: `<AdminAuditLogViewer />`

**The audit log is immutable**. Entries cannot be deleted or modified. It is the community's accountability ledger.

**Columns**: Timestamp, Category, Actor (name + role), Action, Target (type + ID), Reason

**Filters**:
- Category: `admin` | `user` | `system` | `auth`
- Action type (multi-select)
- Actor (search by name or ID)
- Target type (`user`, `circle`, `invitation`, `story`, `config`)
- Date range

**Export**: CSV / JSON

**Retention**: 2 years (Miadi default). Keeper may extend per platform policy.

**Audit event categories**:

| Category | Examples |
|----------|---------|
| `auth` | login_success, login_failure, logout, token_issued, token_revoked |
| `admin` | role_change, user_deactivate, user_reactivate, circle_archive, code_create, code_deactivate, config_change |
| `user` | registration, story_shared, circle_created, circle_joined, circle_left, witnessing |
| `system` | auth_failure_burst, rate_limit_exceeded, extraction_alert, pde_ceremony_started, pde_ceremony_completed |

---

### Tab 6: Config (⚙️ Platform Parameters)

**Component**: `<AdminConfigPanel />` — `platform_keeper` only

**Settings**:

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `COMMUNITY_INVITE_ONLY` | boolean | `false` | Require invitation code for registration |
| `MAX_CIRCLES_PER_MEMBER` | number | `10` | Max circles a member may join |
| `MAX_CIRCLE_CAPACITY` | number | `40` | Upper bound on circle capacity |
| `WITNESSING_MIN_DWELL_SECONDS` | number | `30` | Minimum time before witnessing is valid |
| `EXTRACTION_ALERT_RATIO` | number | `3.0` | Trigger alert at consume/contribute ratio |
| `CEREMONY_CODE_REQUIRED` | boolean | `false` | Alias for COMMUNITY_INVITE_ONLY with ceremony language |
| `AGENT_SESSIONS_ENABLED` | boolean | `true` | Allow agent_ai role sessions |
| `PDE_FACILITATION_ENABLED` | boolean | `true` | Allow circles to spawn PDE trees |

**Feature toggles**:
- Enable/disable specific ceremony types
- Enable/disable bundle health display to members
- Enable/disable public circle browser

All config changes generate audit entries: `{action: 'config_change', detail: {key, old_value, new_value}}`.

---

### Tab 7: Analytics (📊 Pattern Reading)

**Component**: `<AdminAnalytics />`

**Charts and metrics**:
- Member growth curve (new registrations by week)
- Role distribution over time
- Direction activity heatmap (which directions are most active)
- Circle creation and archiving trends
- Witnessing events per week (community presence indicator)
- Invitation code conversion rate (invites issued vs. registrations)
- Bundle health history (aggregate kinship health score over time)
- Extraction alert frequency

**Export**: Data tables as CSV.

**Philosophy**: Analytics are read by stewards to understand where the community needs support — not to optimize for engagement metrics.

---

## 🛠️ Admin Action API

```
GET  /api/admin/stats                           — Overview metrics
GET  /api/admin/users                           — User list (with filters/pagination)
GET  /api/admin/users/[id]                      — User detail
POST /api/admin/users/role                      — Change role
POST /api/admin/users/ceremony-access           — Grant/revoke ceremony access
POST /api/admin/users/deactivate                — Deactivate user
POST /api/admin/users/reactivate                — Reactivate user
POST /api/admin/users/elevate                   — Admin-granted elevation

GET  /api/admin/circles                         — All circles
GET  /api/admin/circles/[id]/health             — Circle health detail
PATCH /api/admin/circles/[id]                   — Modify circle (facilitator, status)
POST /api/admin/circles/[id]/remove-member      — Remove member from circle

GET  /api/admin/invitations                     — All invitation codes
POST /api/admin/invitations                     — Create code
PATCH /api/admin/invitations/[code]             — Update code
DELETE /api/admin/invitations/[code]            — Deactivate code

GET  /api/admin/audit/logs                      — Query audit log
GET  /api/admin/audit/logs/export               — Export as CSV/JSON

GET  /api/admin/config                          — Current config (keeper only)
PATCH /api/admin/config                         — Update config (keeper only)

GET  /api/admin/analytics                       — Analytics data
GET  /api/admin/moderation                      — Moderation queue
POST /api/admin/moderation/[id]/action          — Take moderation action
```

---

## 🏛️ Moderation Philosophy

Content moderation in Miadi follows the **Ceremony Eye** principle:
- **Not punishment** — relational accountability
- **Not censorship** — boundary protection
- **Not control** — community care

Moderation actions:

| Action | Description |
|--------|-------------|
| `review` | Flag for human review; content remains visible while under review |
| `restrict` | Change story scope to `private`; author notified with reason |
| `archive` | Remove from community view; author notified; content not deleted |
| `restore` | Restore from restriction or archive |
| `educate` | Send a community agreement reminder to the author; no content change |

All moderation actions require a reason. All are logged. Authors receive a notification when their content is acted upon (action + reason visible; moderator identity is admin-configurable to show or anonymize).

---

## Implementation Evaluation Criterion

> *If another LLM read this spec, could they implement a Miadi admin panel that feels like stewardship rather than system management — where every tab advances accountability rather than just exposing database tables?*

This spec succeeds when an admin can complete any governance action in under 3 clicks, every action is traceable, and the interface communicates that governance is a relational responsibility.

---

🌸 *The admin panel is not the control room — it is the North tower of the medicine wheel. The keeper who sits here does not command the community; they hold the accountability that makes community trust possible.*
