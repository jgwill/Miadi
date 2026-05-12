# Community Circles — Miadi Community Layer

> **RISE Framework Specification** | v1.0
>
> Layer: `community/circles` | Depends on: `01-authentication.rispec.md`, `02-roles-permissions.rispec.md`
> Required by: `05-admin-panel.rispec.md`, `07-notifications.rispec.md`

---

## 🎯 Desired Outcome

A Miadi kinship circle is a **relational container** — not a chat group, not a project team, but a ceremony-aware space where humans and AI agents gather with shared intention, bear witness to each other's work, and advance collective creative orientation. A participant can create a circle, set its relational agreements, invite members, facilitate ceremonies within it, and watch the circle's health reflected back as a living story of its kinship.

---

## 🌊 Structural Tension Dynamics

### Current Reality

Miadi has no persistent community grouping. Agent sessions and human sessions operate individually. There is no shared container for collective ceremony, no record of who has witnessed whom, no health signal for the relational vitality of a group.

### Desired Outcome

Circles that:
- Hold human and agent members under the same relational agreements
- Generate witnessing records that accumulate into kinship health metrics
- Can spawn PDE trees for collective ceremony facilitation
- Detect and surface extraction patterns (passive consumption without contribution)
- Advance — they deepen over time, they do not simply accumulate messages

### Advancing Pattern

```
Circle created by facilitator (West access required)
  → Agreements set
  → Members invited via ceremony code or direct invitation
  → Members join, acknowledge agreements
  → Stories shared to circle scope
  → Members witness each other
  → Collective insights surface
  → Circle health metrics update
  → PDE tree spawned for ceremony facilitation (optional)
  → Circle's kinship record grows — it becomes a container for wisdom
```

---

## 🏛️ Circle Types

```typescript
type CircleType =
  | 'kinship'      // Ongoing relational circle; default type
  | 'ceremony'     // Time-limited ceremony container; expires after ceremony completion
  | 'inquiry'      // East-direction focused; new seekers, first exploration
  | 'deep_practice'// West-direction focused; experienced members, deep ceremony work
  | 'archive'      // North-direction; wisdom curation, story archiving
  | 'agent_council'// Mixed human + agent_ai membership; governance and orchestration
```

---

## 📐 Circle Data Shape

```typescript
interface KinshipCircle {
  id: string
  name: string
  description?: string
  circle_type: CircleType
  direction_focus?: 'east' | 'south' | 'west' | 'north' | 'full_wheel'

  facilitator_id: string
  co_facilitators: string[]   // User IDs; may share facilitation
  members: string[]           // Active member IDs (human + agent_ai)
  invited: string[]           // Pending invitations (user IDs or emails)

  capacity: number            // Default: 12; agent_council: 20
  agreements: string[]        // Relational guidelines members acknowledge

  is_public: boolean          // Discoverable in circle browser
  requires_invitation: boolean
  invitation_code_id?: string // Linked ceremony invitation code

  // Health metrics (computed)
  witness_count: number       // Total witnessing events in circle
  active_members_7d: number   // Members active in last 7 days
  shared_stories_count: number
  ceremony_count: number
  kinship_health_score: number  // 0–100; see Bundle Health below

  // PDE integration
  active_pde_tree_id?: string   // Currently active PDE session for this circle

  is_active: boolean
  created_at: string
  updated_at: string
}
```

---

## 🛤️ Routes

| Route | Description |
|-------|-------------|
| `/community/circles` | Circle browser — My Circles + Discover |
| `/community/circles/new` | Circle creation form (requires `circle_facilitator` role) |
| `/community/circles/[circleId]` | Circle detail: members, stories, ceremonies, feed |
| `/community/circles/[circleId]/ceremony` | Active ceremony session (PDE-facilitated) |

---

## 🌀 Circle Creation

**Required role**: `circle_facilitator` or higher

**Form fields**:

| Field | Required | Default |
|-------|----------|---------|
| Name | ✅ | — |
| Description | ❌ | — |
| Circle Type | ✅ | `kinship` |
| Direction Focus | ❌ | none (full wheel) |
| Capacity | ✅ | 12 |
| Agreements | ❌ | Platform default agreements |
| Public/Private | ✅ | `false` (private) |
| Requires Invitation | ✅ | `true` |
| Linked Invitation Code | ❌ | — |

**On creation**:
1. `POST /api/community/circles`
2. Circle created; facilitator auto-added as first member
3. Audit entry written
4. If `invitation_code_id` set: code's `auto_join_circle_id` updated
5. Notification to facilitator: "Your circle [name] is ready"

---

## 🚪 Joining a Circle

**Public circles** (Seeker): `POST /api/community/circles/[id]/join`
- Capacity check: if full → 409 + suggestion to request access
- Invitation check: if `requires_invitation` and user not in `invited[]` → 403
- Agreements acknowledgment required before join completes

**Invitation-based**:
- Facilitator invites via `POST /api/community/circles/[id]/invite`
- Target user added to `invited[]`
- Notification sent: "You've been invited to join [circle name]"
- User accepts: moved from `invited[]` to `members[]`

**Auto-join via code** (on registration):
- If code has `auto_join_circle_id`, new member is added to `members[]` post-registration
- Welcome page shows circle membership

---

## 👁️ Witnessing in Circles

Witnessing is a **first-class act** in Miadi — not a comment, not a like.

### Story Witnessing

When a member reads a circle-scoped story to completion and chooses to witness:

1. `POST /api/witness` — creates witness record
2. Author notified: "Your story was witnessed by [name or glyph]"
3. `witness_count` on circle updated
4. Witness record added to kinship health calculation
5. Story's `witness_count` increments

### Witnessing Protocol (UI embedded)

The witnessing UI surface shows the witnessing guidelines:

```
Witnessing is presence, not advice.
✅ "I see you." — "What you shared resonates."
✅ Reflect back what you hear. Honor silence.
❌ "You should..." — Do not offer unsolicited guidance.
❌ Do not fill silence with fixes.
```

After witnessing, optional reflection prompt:
- "What did you notice?" (I notice... format)
- "What do you wonder?" (I wonder... format)
- Reflections visible to story author if they allow it

### Journey Witnessing

Circle facilitators (and agents with `agent_ai` role) may witness a member's journey progress:
- `POST /api/witness/journey` — links witness to member's `kinship_level` milestone
- Strengthens kinship edge between witness and member in the graph

---

## 📊 Circle Health (Bundle Strength)

Inspired by the bundle metaphor: *a single twig breaks, but the bundle is strong.*

```typescript
interface CircleHealth {
  circle_id: string
  kinship_health_score: number   // 0–100 composite

  // Components:
  active_ratio: number           // active_members_7d / members.length
  witness_ratio: number          // witness events / story shares
  direction_balance: {           // Even distribution signals health
    east: number
    south: number
    west: number
    north: number
  }
  ceremony_regularity: number    // Ceremonies in last 30 days
  extraction_alerts: number      // Members consuming > 3x their contribution
}
```

**Encouragements** (non-gamified):
- *"Your circle has witnessed 20 stories this month — the bundle is strong."*
- *"The West direction is quiet — consider inviting a ceremony."*
- Never: points, badges, leaderboards, competitive comparisons.

---

## 🤖 Agent Members in Circles

AI agent sessions (`agent_role: 'agent_ai'`) may be circle members. They:
- Participate in witnessing (as agent_observer or agent_ai)
- May be designated as co-facilitators by a human facilitator
- Cannot create circles (only humans can initiate a kinship container)
- Generate audit entries on all actions
- Are visible in the member list as `[Agent: name]` with a distinct visual marker

**Agent council circles** (`circle_type: 'agent_council'`):
- May have a majority of agent members
- Used for PDE orchestration, multi-agent ceremony management
- Require at least one human member as a relational anchor

---

## 🔗 PDE Integration

A circle facilitator with `pde_facilitation` ceremony access may initiate a PDE tree for their circle:

1. `POST /api/community/circles/[id]/ceremony/start`
2. PDE tree created with `circle_id` in the session context
3. `active_pde_tree_id` written to circle record
4. Members notified: "A ceremony has begun in [circle name]"
5. PDE session visible in `/community/circles/[id]/ceremony`
6. On PDE completion: `active_pde_tree_id` cleared, ceremony record written

---

## 🛡️ Anti-Extraction Safeguards

The community layer monitors for extraction patterns within circles:

| Pattern | Detection | Response |
|---------|-----------|----------|
| Member consumes > 3x what they contribute | `witness_ratio < 0.33` | Gentle prompt: *"Your presence here is valued — have you considered sharing your own story?"* |
| Bulk story access (API rate > 30/min) | Rate limit trigger | `429 Too Many Requests` + audit alert |
| Member absent > 30 days but still in circle | Stale member detection | Facilitator notified; member not auto-removed |
| Automated witnessing (no dwell time) | Min dwell threshold check | Witness record rejected silently |

These are **awareness tools**, not punishments. No content is removed; no member is banned automatically.

---

## 📡 Circle API

```
GET    /api/community/circles                    — Browse circles (public + mine)
POST   /api/community/circles                    — Create circle
GET    /api/community/circles/[id]               — Circle detail
PATCH  /api/community/circles/[id]               — Update (facilitator only)
DELETE /api/community/circles/[id]               — Archive (admin only; soft delete)

POST   /api/community/circles/[id]/join          — Join circle
POST   /api/community/circles/[id]/leave         — Leave circle
POST   /api/community/circles/[id]/invite        — Invite user (facilitator)
DELETE /api/community/circles/[id]/invite/[uid]  — Revoke invitation

GET    /api/community/circles/[id]/stories       — Circle-scoped shared stories
GET    /api/community/circles/[id]/ceremonies    — Ceremony history
GET    /api/community/circles/[id]/feed          — Activity feed (stories, witnesses, ceremonies)
GET    /api/community/circles/[id]/health        — Bundle health metrics

POST   /api/community/circles/[id]/ceremony/start — Initiate PDE ceremony session
POST   /api/community/circles/[id]/ceremony/close — Complete PDE ceremony session

POST   /api/witness                              — Record a witnessing
GET    /api/witness/story/[id]                   — Witnesses for a story
GET    /api/witness/user/[id]                    — Stories I've witnessed
POST   /api/witness/journey                      — Witness a member's journey milestone
```

---

## Implementation Evaluation Criterion

> *If another LLM read this spec, could they implement Miadi kinship circles in a way that is ceremony-aware, agent-inclusive, and that accumulates relational health over time rather than just aggregating content?*

This spec succeeds when a circle's health score tells a story — not just a metric — and when the presence of an AI agent in a circle is as relational as a human member.

---

🌸 *A circle in Miadi is not a room — it is a promise. When someone joins, they are not clicking "accept" — they are saying "I will be present here." That difference is everything.*
