# Roles & Permissions — Miadi Community Layer

> **RISE Framework Specification** | v1.0
>
> Layer: `community/roles` | Depends on: `01-authentication.rispec.md`
> Required by: `04-community-circles.rispec.md`, `05-admin-panel.rispec.md`, `06-security-middleware.rispec.md`

---

## 🎯 Desired Outcome

A Miadi participant's role is a **living declaration of kinship depth** — not an access level assigned from above, but a recognition earned through demonstrated relational contribution. The role system makes advancement visible, provides natural aspiration, and ensures that governance power is held only by those who have demonstrated stewardship.

---

## 🌊 Structural Tension Dynamics

### Current Reality

Miadi has no persistent role system. Every agent session and human session appears equivalent at the API layer. There is no way to distinguish a first-time visitor from a long-standing facilitator. Governance actions (if any exist) have no relational legitimacy — they are not earned.

### Desired Outcome

Five Miadi-native roles arranged in the Four Directions spiral — each role unlocking new ceremony access and relational capabilities. Role elevation is itself a ceremony, not an automatic promotion. The system advances: roles accumulate, they do not reset.

### Advancing Pattern

```
community_guest (East — first inquiry)
  → community_member (South — entering the learning spiral)
  → circle_facilitator (West — holding space for others)
  → community_admin (North threshold — stewardship responsibility)
  → platform_keeper (North center — full governance authority)
```

---

## 👤 Role Definitions

```typescript
// types/roles.ts

type UserRole =
  | 'community_guest'     // Level 0 — East: First arrival, ceremony inquiry
  | 'community_member'    // Level 1 — South: Entered the learning circle
  | 'circle_facilitator'  // Level 2 — West: Holds space for others
  | 'community_admin'     // Level 3 — North threshold: Stewardship role
  | 'platform_keeper'     // Level 4 — North center: Full governance authority

// Special-purpose, non-hierarchical:
// 'agent_ai'             — AI agent sessions (see agent_role in auth spec)
// 'content_moderator'    — Parallel track at Level 3; moderation without full admin

const ROLE_LEVELS: Record<UserRole, number> = {
  community_guest: 0,
  community_member: 1,
  circle_facilitator: 2,
  community_admin: 3,
  platform_keeper: 4,
}
```

---

## 📋 Permission Matrix

| Permission | Guest | Member | Facilitator | Admin | Keeper |
|------------|:-----:|:------:|:-----------:|:-----:|:------:|
| View community circles (public) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Create personal story/beat | ❌ | ✅ | ✅ | ✅ | ✅ |
| Share story to community | ❌ | ✅ | ✅ | ✅ | ✅ |
| Join a circle | ❌ | ✅ | ✅ | ✅ | ✅ |
| Witness others' stories | ❌ | ✅ | ✅ | ✅ | ✅ |
| **East** ceremony access | ✅ | ✅ | ✅ | ✅ | ✅ |
| **South** ceremony access | ❌ | ✅ | ✅ | ✅ | ✅ |
| **West** ceremony access | ❌ | ❌ | ✅ | ✅ | ✅ |
| Create a circle | ❌ | ❌ | ✅ | ✅ | ✅ |
| Invite to a circle | ❌ | ❌ | ✅ | ✅ | ✅ |
| Facilitate community ceremonies | ❌ | ❌ | ✅ | ✅ | ✅ |
| Spawn PDE tree for circle | ❌ | ❌ | ✅ | ✅ | ✅ |
| Flag content for moderation | ❌ | ✅ | ✅ | ✅ | ✅ |
| Moderate flagged content | ❌ | ❌ | ❌ | ✅ | ✅ |
| **North** ceremony access | ❌ | ❌ | ❌ | ✅ | ✅ |
| View community patterns/analytics | ❌ | ❌ | ❌ | ✅ | ✅ |
| Manage users (role change, deactivate) | ❌ | ❌ | ❌ | ✅ | ✅ |
| Create/revoke ceremony invitation codes | ❌ | ❌ | ❌ | ✅ | ✅ |
| View audit logs | ❌ | ❌ | ❌ | ✅ | ✅ |
| **Full wheel** ceremony access | ❌ | ❌ | ❌ | ❌ | ✅ |
| Manage platform configuration | ❌ | ❌ | ❌ | ❌ | ✅ |
| Issue API tokens (service accounts) | ❌ | ❌ | ❌ | ❌ | ✅ |
| Manage other admins | ❌ | ❌ | ❌ | ❌ | ✅ |

---

## 🔼 Role Elevation Ceremony

Role elevation is **not automatic**. It is a relational recognition event:

### community_guest → community_member

**Trigger**: Guest completes registration with a valid invitation code (or platform keeper grants membership directly).
**What changes**: `ceremony_access` gains `south_learning`; `kinship_level` increases to 1.
**Ceremony**: Auto-elevate on registration completion. Welcome notification sent.

### community_member → circle_facilitator

**Trigger**: Member has:
  - Participated in at least 3 circle gatherings (witnessed, shared, or facilitated)
  - Submitted a facilitation intention statement
  - Received nomination from an existing `circle_facilitator` or higher

**Process**:
1. Member submits facilitation intention via profile page.
2. Nominating facilitator confirms via admin notification.
3. Community admin or platform keeper approves in Admin Panel → Users tab.
4. Elevation triggers: role updated, `west_action` + `pde_facilitation` added to `ceremony_access`, `kinship_level` → 2.
5. Audit entry written. Notification sent to member.

### circle_facilitator → community_admin

**Trigger**: Facilitator has:
  - Actively facilitated at least 5 circles with positive community engagement
  - Demonstrated stewardship (no moderation actions against their content)
  - Nominated by a `platform_keeper`

**Process**: Platform keeper approves. `north_wisdom` added to `ceremony_access`. `kinship_level` → 3.

### community_admin → platform_keeper

**Reserved**: Platform owner designation only. Only existing `platform_keeper` can grant this role. Maximum 3 active platform keepers at any time.

---

## 🛠️ RBAC Middleware Helpers

```typescript
// lib/auth/rbac.ts

export function requireMinRole(required: UserRole) {
  return (session: MiadiSession | null) => {
    if (!session?.user) return false
    return ROLE_LEVELS[session.user.role] >= ROLE_LEVELS[required]
  }
}

export function hasCeremonyAccess(
  session: MiadiSession | null,
  gate: CeremonyAccess
): boolean {
  if (!session?.user) return false
  return session.user.ceremony_access.includes(gate) ||
         session.user.ceremony_access.includes('full_wheel')
}

export function isAgentSession(session: MiadiSession | null): boolean {
  return session?.user?.agent_role === 'agent_ai' ||
         session?.user?.agent_role === 'agent_observer'
}

export function canFacilitate(session: MiadiSession | null): boolean {
  return requireMinRole('circle_facilitator')(session)
}

export function canAdminister(session: MiadiSession | null): boolean {
  return requireMinRole('community_admin')(session)
}

export function isKeeper(session: MiadiSession | null): boolean {
  return session?.user?.role === 'platform_keeper'
}
```

---

## 🏛️ Default ceremony_access by Role

| Role | ceremony_access (default) |
|------|--------------------------|
| `community_guest` | `['east_inquiry']` |
| `community_member` | `['east_inquiry', 'south_learning']` |
| `circle_facilitator` | `['east_inquiry', 'south_learning', 'west_action', 'pde_facilitation']` |
| `community_admin` | `['east_inquiry', 'south_learning', 'west_action', 'pde_facilitation', 'north_wisdom', 'admin_ceremonies']` |
| `platform_keeper` | `['full_wheel']` |

Administrators may grant non-default ceremony access to individual users. This is recorded in audit.

---

## Implementation Evaluation Criterion

> *If another LLM read this spec, could they implement a role system for Miadi that feels earned rather than assigned, and that propagates ceremony access through the JWT without requiring a DB lookup at each gate?*

This spec succeeds when role elevation events create audit entries, notification signals, and JWT token refreshes without manual admin intervention beyond the approval step.

---

🌸 *A role in Miadi is not a rank — it is a story of what someone has been willing to hold for others. The elevation ceremony exists not to gatekeep, but to witness the readiness that is already there.*
