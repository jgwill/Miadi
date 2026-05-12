# Notifications — Miadi Community Layer

> **RISE Framework Specification** | v1.0
>
> Layer: `community/notifications` | Signal layer: triggered by all other community specs
> Depends on: `01-authentication.rispec.md`, `04-community-circles.rispec.md`, `05-admin-panel.rispec.md`

---

## 🎯 Desired Outcome

A Miadi participant receives timely, ceremony-aware signals that something meaningful has occurred in their kinship network — without being interrupted when they are in a sacred-space mode. Notifications carry enough context to act on, but never so much that they replicate the original event. They are relational signals, not engagement bait.

---

## 🌊 Structural Tension Dynamics

### Current Reality

No notification system exists in Miadi. Community events (witnessing, circle invitations, admin actions, ceremony completions) happen silently. A member who shared a story and received fifteen witnesses will not know. An admin who changed a user's role will generate no signal to that user.

### Desired Outcome

A notification layer that:
- Is directionally themed (East/South/West/North color and language)
- Respects sacred-space mode (suppressible)
- Delivers in-app (notification center + optional toast)
- Supports optional email digest (future)
- Is configurable per notification type by each member

### Advancing Pattern

```
Community event fires (witnessing, circle invite, admin action, ceremony)
  → Notification service evaluates: is recipient in sacred-space mode?
  → If yes: queue for later delivery
  → If no: deliver to in-app notification center
  → If toast enabled for this type: show Sonner toast
  → Unread count badge updates
  → Member opens notification center → marks as read
```

---

## 📣 Notification Event Types

```typescript
type NotificationEventType =
  // Witnessing events
  | 'story_witnessed'          // Someone witnessed my story
  | 'journey_witnessed'        // A guide witnessed my journey milestone
  | 'story_reflected'          // Someone sent a reflection after witnessing

  // Circle events
  | 'circle_invited'           // I've been invited to join a circle
  | 'circle_invitation_accepted' // Someone accepted my circle invitation
  | 'circle_member_joined'     // A new member joined a circle I facilitate
  | 'circle_member_left'       // A member left a circle I facilitate
  | 'circle_ceremony_started'  // A PDE ceremony session has begun in my circle
  | 'circle_ceremony_completed'// A PDE ceremony session in my circle has ended
  | 'circle_health_alert'      // Circle bundle health dropped below threshold

  // Kinship / role events
  | 'role_elevated'            // My role has been elevated
  | 'ceremony_access_granted'  // Additional ceremony access granted to me
  | 'ceremony_access_revoked'  // Ceremony access revoked (with reason)

  // Admin events (admin/keeper receives these)
  | 'moderation_flag'          // Content has been flagged in my community
  | 'extraction_alert'         // Extraction pattern detected in a circle
  | 'rate_limit_alert'         // User or agent hit rate limit repeatedly
  | 'admin_action_required'    // Role elevation request pending approval

  // Agent events
  | 'agent_message'            // A Miadi agent has a message for me
  | 'pde_ceremony_ready'       // A PDE tree ceremony is ready for my review
  | 'pde_ceremony_blocked'     // A PDE ceremony hold is waiting on my input

  // System
  | 'platform_announcement'    // Keeper-issued community-wide announcement
  | 'invitation_code_expiring' // One of my issued codes expires in 24h (admin)
```

---

## 📐 Notification Shape

```typescript
interface MiadiNotification {
  id: string
  recipient_id: string          // Target user ID
  event_type: NotificationEventType
  direction?: 'east' | 'south' | 'west' | 'north'  // Directional theming

  title: string                 // Short, ceremony-aware title
  body: string                  // One-sentence context
  action_url?: string           // Deep link to relevant surface

  actor_id?: string             // Who triggered the event (user or agent)
  actor_display?: string        // Actor's name or glyph
  target_type?: string          // 'story' | 'circle' | 'user' | 'pde_tree' | etc.
  target_id?: string

  is_read: boolean
  is_suppressed: boolean        // True if delivered during sacred-space mode; queued
  delivered_at?: string         // When in-app delivery occurred

  created_at: string
}
```

---

## 🗂️ Notification Center

**Location**: Bell icon (🔔) in the top navigation bar

**Unread count badge**: Updates via polling or WebSocket (platform-configurable)

**Dropdown content** (shows last 20 unread + 5 recent read):

Each notification row shows:
- Direction-colored left border
- Actor glyph or Miadi mark for system events
- Title + body
- Relative timestamp (e.g., "3 minutes ago")
- "Mark read" button on hover
- Click navigates to `action_url`

**Actions**:
- Mark single notification read
- Mark all read
- Link to full notification history (`/profile/notifications`)

---

## 🌸 Example Notification Text (Ceremony-Aware Language)

| Event | Title | Body |
|-------|-------|------|
| `story_witnessed` | "Your story was witnessed" | "[Actor glyph] stood in witness of your story in [circle name]. 👁️" |
| `story_reflected` | "A reflection arrived" | "[Actor] wondered: \"[reflection excerpt]\"" |
| `circle_invited` | "You're invited to a circle" | "[Facilitator name] invites you to join [circle name] — a [type] gathering." |
| `role_elevated` | "Your kinship has deepened" | "Your role has been recognized as [new role]. Welcome to the [direction] of the wheel." |
| `ceremony_access_granted` | "A new ceremony door opens" | "You now have access to [ceremony_access name]. Enter when you're ready." |
| `pde_ceremony_ready` | "A ceremony awaits your presence" | "The PDE ceremony in [circle name] is ready for your review." |
| `moderation_flag` | "Community attention needed" | "Content in [circle/community] has been flagged. Review when you can." |
| `platform_announcement` | "From the Keepers" | "[announcement excerpt]" |

---

## 🔕 Sacred-Space Mode

When a participant is in an active PDE ceremony session or has manually activated sacred-space mode:

- Toast notifications are suppressed (not shown)
- In-app bell badge still updates (so they know signals arrived)
- Notifications marked `is_suppressed: true` in the record
- On sacred-space exit: suppressed notifications re-surface as a grouped summary toast: *"While you were in ceremony, 4 things arrived. Tap to see."*

**Sacred-space mode activation**:
- Automatically set when a PDE ceremony session is active (`pde_tree.ceremony_direction !== null`)
- Manually toggled via profile settings: "Enter Sacred Space Mode" (suppresses all toasts for a configured duration)

---

## ⚙️ Notification Preferences

Each member configures preferences per notification type at `/profile/notifications`.

**Per-type toggles**:

| Type Group | Default | Notes |
|------------|---------|-------|
| Witnessing events | ✅ Enabled | Always recommended; core relational signal |
| Circle events | ✅ Enabled | Important for community participation |
| Kinship/role events | ✅ Enabled | Cannot be disabled (accountability requirement) |
| Agent messages | ✅ Enabled | Can be suppressed during non-agent hours |
| Admin events | ✅ Enabled (admin only) | Cannot be disabled for admin/keeper roles |
| Platform announcements | ✅ Enabled | Cannot be disabled |

**Delivery preferences**:
- In-app center: always on (cannot be disabled)
- Toast: on/off per event type
- Email digest: off by default; if enabled, choice of daily/weekly; future feature

---

## 📡 Notification API

```
GET  /api/notifications                       — User's notification list (paginated)
GET  /api/notifications/unread-count          — Unread count (for badge)
POST /api/notifications/[id]/read             — Mark single as read
POST /api/notifications/read-all              — Mark all as read
GET  /api/notifications/preferences           — Current preferences
PATCH /api/notifications/preferences          — Update preferences

// Internal — not exposed to clients directly:
POST /api/internal/notifications/emit         — Emit notification event from any community service
```

**Notification delivery** is handled by a Miadi notification service that:
1. Receives emitted events via `POST /api/internal/notifications/emit`
2. Evaluates sacred-space status for the recipient
3. Creates the `MiadiNotification` record
4. Updates the unread count in Redis
5. (Optional) Pushes to WebSocket channel for real-time badge update

---

## 🤖 Agent Notification Behavior

AI agents (`agent_role: 'agent_ai'`) may receive notifications of type `admin_action_required`, `pde_ceremony_blocked`, and `circle_ceremony_started`. These are delivered to the agent's session context (not shown in a UI).

Agents may emit notifications of type `agent_message` and `pde_ceremony_ready` to human participants. These must include:
- `actor_id`: the agent's service token user_id
- `actor_display`: the agent's configured display name
- A meaningful `body` and `action_url`

---

## Implementation Evaluation Criterion

> *If another LLM read this spec, could they implement a Miadi notification system that feels like a relational signal layer — not a social media notification feed — where messages carry ceremony-aware language and respect the participant's attentional sovereignty?*

This spec succeeds when a participant can configure their notification experience to match their ceremony rhythm, and when a witnessed story delivers a notification that feels like an acknowledgment, not an alert.

---

🌸 *A notification in Miadi is not a ping — it is a gentle tap on the shoulder from someone who wanted you to know they were present. The bell does not demand attention; it invites it.*
