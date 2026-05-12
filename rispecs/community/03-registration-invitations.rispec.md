# Registration & Invitations — Miadi Community Layer

> **RISE Framework Specification** | v1.0
>
> Layer: `community/registration` | Depends on: `01-authentication.rispec.md`, `02-roles-permissions.rispec.md`
> Required by: `05-admin-panel.rispec.md`

---

## 🎯 Desired Outcome

Arrival into Miadi is itself a ceremony. Whether a new participant arrives through an invitation code from a circle facilitator, through open registration during a platform event, or through admin-granted access, they cross a threshold — and that crossing is witnessed, named, and recorded. No one simply "signs up." They are welcomed.

---

## 🌊 Structural Tension Dynamics

### Current Reality

Miadi has no defined registration or invitation surface. New users appear without ceremony context, without a named entry point, and without a kinship record of how they arrived. This creates an invisible first interaction — the opposite of what a ceremony-first platform should offer.

### Desired Outcome

Every new participant arrives with:
- A known entry path (invitation code, open registration event, or admin grant)
- An initial `kinship_level` of 0 (guest) or 1 (member, if code validates)
- A welcome ceremony moment that orients them to the Four Directions
- An audit record of their arrival, linked to the invitation or event that opened the door

### Advancing Pattern

```
Invitation issued by facilitator/admin
  → Prospective participant receives code
  → Navigates to /auth/sign-up
  → Completes registration form
  → Code validated → role and ceremony_access assigned
  → Welcome ceremony displayed
  → Participant's first presence in community feed
```

---

## 📋 Registration Form

**Route**: `/auth/sign-up`

**Fields**:

| Field | Required | Notes |
|-------|----------|-------|
| Name | ✅ | Display name, can be updated in profile |
| Email | ✅ | Unique; never shared with other community members without consent |
| Password | ✅ | Min 10 chars; verified with bcryptjs |
| Confirm Password | ✅ | Must match |
| Invitation Code | Conditional | Required when `COMMUNITY_INVITE_ONLY=true`; optional otherwise |

**Submission flow**:

1. Client-side validation (field presence, password match, email format)
2. `POST /api/auth/register`
   - If `invitation_code` provided: validate via `POST /api/invitations/validate`
   - If valid code: record code usage, assign role from code's `grants_role` field
   - If `COMMUNITY_INVITE_ONLY=true` and no code: return 403 with suggestion to contact a facilitator
   - Hash password, create user record
   - Write audit entry: `{action: 'registration', entry_path: 'invitation_code' | 'open' | 'admin_grant', code_used: code_id | null}`
3. Auto-login via NextAuth (Credentials provider)
4. Redirect to `/auth/welcome`

---

## 🎫 Invitation Code System

### Code Structure

```typescript
interface InvitationCode {
  code: string              // 8-char alphanumeric, human-readable, e.g., "EAST-2026"
  name: string              // Descriptive ceremony name
  created_by: string        // User ID of issuing admin or facilitator
  is_active: boolean

  valid_from: string        // ISO datetime — code not valid before this
  valid_until: string       // ISO datetime — code expires after this

  max_uses: number          // 0 = unlimited
  current_uses: number

  grants_role: UserRole     // Role assigned on successful registration
  grants_ceremony_access: CeremonyAccess[]  // Additional access beyond role default
  auto_join_circle_id?: string  // Auto-add registrant to this circle on arrival

  direction?: 'east' | 'south' | 'west' | 'north'  // Directional theming for welcome page
  welcome_message?: string  // Custom message shown on /auth/welcome when this code was used

  created_at: string
  deactivated_at?: string
  deactivation_reason?: string
}
```

### Code Validation

**Endpoint**: `POST /api/invitations/validate`

```
Request:  { "code": "EAST-2026" }

Success:  {
  "valid": true,
  "name": "East Circle Spring Opening",
  "direction": "east",
  "grants_role": "community_member",
  "remaining_uses": 4
}

Failure:  {
  "valid": false,
  "reason": "Code has expired" | "Code is at capacity" | "Code not found" | "Code is inactive"
}
```

**Validation rules** (all must pass):
1. Code exists in data store
2. `is_active === true`
3. Current timestamp is after `valid_from`
4. Current timestamp is before `valid_until`
5. `max_uses === 0` OR `current_uses < max_uses`

On validation pass: `current_uses` incremented atomically.

### Code Creation (Admin/Keeper only)

**Endpoint**: `POST /api/admin/invitations`

```typescript
{
  name: string
  valid_from: string        // ISO datetime
  valid_until: string       // ISO datetime
  max_uses: number          // 0 for unlimited
  grants_role: UserRole     // Default: 'community_member'
  grants_ceremony_access?: CeremonyAccess[]
  auto_join_circle_id?: string
  direction?: Direction
  welcome_message?: string
}
```

Returns: `{ code: "XXXX-XXXX", ...InvitationCode }`

### Code Management API

```
GET    /api/admin/invitations              — List all codes (with usage stats)
GET    /api/admin/invitations/[code]       — Code detail + usage history
POST   /api/admin/invitations              — Create code
PATCH  /api/admin/invitations/[code]       — Update (extend dates, change capacity)
DELETE /api/admin/invitations/[code]       — Deactivate (soft, with reason)
```

---

## 🌱 Self-Registration (Open Mode)

When `COMMUNITY_INVITE_ONLY=false`:

- Invitation code field is hidden (but still accepted if provided)
- New registrants receive `role: 'community_guest'`, `kinship_level: 0`
- `ceremony_access: ['east_inquiry']` — they may enter the East, but not proceed further without code or admin elevation
- A gentle prompt appears: *"To access the full Four Directions cycle, a circle facilitator can provide an invitation code."*

---

## 🔑 Admin-Granted Access

A `community_admin` or `platform_keeper` may elevate any existing guest to `community_member` directly:

**Endpoint**: `POST /api/admin/users/elevate`

```typescript
{
  userId: string
  target_role: UserRole
  reason: string             // Required for audit
  grants_ceremony_access?: CeremonyAccess[]
}
```

This creates:
- Role update in user record
- JWT invalidation (user must re-login to receive new token)
- Notification to user: "Your kinship level has been updated by [admin_name]. Welcome."
- Audit entry: `{action: 'admin_elevation', actor_id, target_user_id, from_role, to_role, reason}`

---

## 🎉 Welcome Ceremony Page

**Route**: `/auth/welcome`

Displayed immediately after first successful registration. Tailored by the invitation code used (if any).

**Contains**:
- Welcome message (from code's `welcome_message` or platform default)
- Direction-themed visual (East/South/West/North based on code's `direction` field)
- Brief orientation: the Four Directions of Miadi, how ceremony flows
- Active circle membership (if `auto_join_circle_id` was set by invitation code)
- CTA: "Enter the Community" → `/community`

The welcome page is shown **once only** (tracked via a `welcome_seen` flag on the user record). Subsequent visits to `/auth/welcome` redirect to `/community`.

---

## ⏱️ Code Expiry & Reuse Controls

| Scenario | Behavior |
|----------|----------|
| Code used after `valid_until` | Validation returns `{valid: false, reason: 'Code has expired'}` |
| Code at max capacity | Validation returns `{valid: false, reason: 'Code is at capacity'}` |
| Same user attempts to use code twice | Second validation returns error; `current_uses` not incremented |
| Admin deactivates code mid-event | All future validations fail; existing registrations unaffected |

---

## Implementation Evaluation Criterion

> *If another LLM read this spec, could they implement an invitation system that gates entry without creating a hostile experience for genuine seekers, and that makes every arrival a traceable relational event?*

This spec succeeds when every new member's first session carries the ceremony context from their invitation — and when that context is visible in both the JWT and the audit log.

---

🌸 *An invitation code in Miadi is not a password — it is someone saying "I vouch for your presence here." The code is the beginning of kinship, not just access.*
