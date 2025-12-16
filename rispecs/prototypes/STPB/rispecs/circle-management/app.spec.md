# Circle Management System - RISE Specification

**Version**: 1.0
**Created**: 2025-12-12
**System**: Story Circle Governance & Invitation Management
**Platform**: Lighthouse & Light - Ceremonial Storytelling Platform

---

## Desired Outcome Definition

### What Users Want to Create

**Facilitators** want to create **sacred ceremonial circles** where community members gather to share transformation journeys, witness each other's stories, and generate collective wisdom. They want to:

1. **Create circle containers** that honor ceremonial practices and relational integrity
2. **Invite specific individuals** whose presence will strengthen the circle's coherence
3. **Guide membership** with intentionality rather than algorithmic recommendations
4. **Maintain ceremonial boundaries** through clear invitation and capacity management

**Administrators** want to create **platform-wide circle health** by:

1. **Supporting facilitators** when circles need capacity adjustments or member additions
2. **Ensuring ceremonial integrity** by requiring facilitator training for circle creation
3. **Maintaining oversight** without controlling the ceremonial process

**Community Members** want to create **meaningful participation** by:

1. **Receiving invitations** to circles aligned with their journey
2. **Joining ceremonies** where they feel called to contribute
3. **Experiencing safety** through clear facilitator guidance

---

## Current Reality

### Structural State

**Circle Existence**: Platform has story circles with:
- Participants (current members)
- Invited users (pending invitations)
- Capacity limits (ceremonial container size)
- Facilitator ownership (single steward per circle)

**Access Patterns**:
- Public circles (discoverable, may require invitation)
- Private circles (invitation-only)
- Capacity constraints (natural container boundaries)

**Permission Landscape**:
- Any authenticated user can attempt circle creation
- Facilitators own their circles
- Admins have override capabilities
- No formal invitation system existed

---

## Natural Progression Through Structural Dynamics

### Structural Tension Dynamics

**Tension 1: Facilitator Circle Governance**

**Current Reality**: Facilitators create circles but cannot invite specific members; users must know circle exists and request to join.

**Desired Outcome**: Facilitators send invitations to individuals whose presence aligns with circle intention.

**Natural Progression**:
1. Facilitator identifies individual aligned with circle purpose
2. System enables facilitator to send invitation
3. Invited user receives notification with circle context
4. User accepts invitation and joins circle
5. Circle coherence strengthens through intentional composition

**Structural Resolution**: The invitation capability creates natural movement from facilitator vision → intentional membership → ceremonial coherence.

---

**Tension 2: Circle Creation Privileges**

**Current Reality**: Any participant can create circles, leading to potential misalignment with ceremonial practices.

**Desired Outcome**: Circle creators understand ceremonial principles and relational dynamics.

**Natural Progression**:
1. User develops interest in facilitating circles
2. Platform guides them toward facilitator training/role
3. User achieves ceremony_facilitator status
4. User creates circles from place of ceremonial understanding
5. Platform maintains integrity of ceremonial containers

**Structural Resolution**: Role requirement creates natural progression from participant → trained facilitator → circle creator, ensuring ceremonial integrity.

---

**Tension 3: Admin Circle Support**

**Current Reality**: Admins want to support circles but lack tools to bypass invitation requirements when needed.

**Desired Outcome**: Admins can add members to circles for legitimate reasons (testing, support, special circumstances) without disrupting facilitator authority.

**Natural Progression**:
1. Circle needs capacity adjustment or special member addition
2. Facilitator requests admin support OR admin identifies need
3. Admin uses bypass capability with audit logging
4. Action is transparent and traceable
5. Circle continues healthy operation

**Structural Resolution**: Admin bypass creates support pathway while preserving facilitator authority through transparency.

---

## Creative Advancement Scenarios

### Scenario 1: Facilitator Creates Invitation Ceremony

**User Intent**: Facilitator wants to create a healing circle and invite three specific community members whose journeys align.

**Current Structural Reality**: Facilitator has created "Grief to Wisdom Circle" (capacity: 8, participants: 1 - facilitator only).

**Natural Progression Steps**:

1. **Facilitator accesses circle management**
   - Structural dynamic: Platform provides facilitator-specific view of their circles
   - System responds: Displays "Grief to Wisdom Circle" with invitation capability highlighted

2. **Facilitator identifies first invitee**
   - Structural dynamic: Facilitator recalls user who shared grief story in community
   - User advances: Enters user email/ID into invitation interface

3. **System validates and sends invitation**
   - Structural dynamic: Platform verifies facilitator authority and circle capacity
   - System responds: Adds user to invited list, creates audit record
   - Notification advances: Invited user receives ceremonial invitation context

4. **Facilitator invites remaining members**
   - Structural dynamic: Same process for second and third invitees
   - System supports: Displays pending invitations list

5. **Invited users accept**
   - Structural dynamic: Users see invitation with circle intention
   - Natural movement: Users accept and join ceremony
   - Facilitator witnesses: Invitation list decreases, participant list increases

**Achieved Outcome**: Circle of 4 members (facilitator + 3 invited) assembled with intentionality and ceremonial alignment.

**Supporting Features**:
- CircleInvitationManager component (facilitator UI)
- CommunityService.inviteToCircle() (invitation creation)
- API endpoint POST /api/community/circles/[circleId]/invite
- Email/in-platform notification system
- Audit logging for transparency

---

### Scenario 2: Admin Supports Circle Capacity Expansion

**User Intent**: Admin wants to help facilitator add members to full circle for seasonal ceremony.

**Current Structural Reality**: "Four Directions Wisdom Circle" at 12/12 capacity, facilitator has 2 additional members waiting to join for winter solstice ceremony.

**Natural Progression Steps**:

1. **Facilitator contacts admin**
   - Structural dynamic: Facilitator recognizes capacity constraint
   - Communication advances: Request for capacity increase to 14

2. **Admin accesses AdminCircleManager**
   - Structural dynamic: Admin dashboard provides circle oversight
   - System responds: Displays all circles with capacity management tools

3. **Admin increases capacity**
   - Structural dynamic: Admin edits capacity field (12 → 14)
   - System validates: Ensures capacity ≥ current participants
   - Action creates: Audit log entry with admin ID and reason

4. **Admin adds waiting members**
   - Structural dynamic: Admin uses add-member bypass capability
   - System responds: Adds users directly without invitation requirement
   - Transparency creates: Audit logs show CIRCLE_MEMBER_ADDED actions

5. **Facilitator resumes ceremony planning**
   - Structural dynamic: Circle now has full complement for ceremony
   - Natural progression: Ceremony proceeds with intended participant group

**Achieved Outcome**: Circle capacity expanded appropriately, seasonal ceremony proceeds with ceremonial integrity, all actions audited for transparency.

**Supporting Features**:
- AdminCircleManager component (admin UI)
- CommunityService.adminAddUserToCircle() (bypass capability)
- API endpoint /api/admin/circles/add-member
- Audit logging system
- Capacity validation logic

---

### Scenario 3: Participant Progresses to Circle Creator

**User Intent**: Long-time participant wants to create circle focused on ancestral healing after completing facilitator training.

**Current Structural Reality**: User has "participant" role, completed external facilitator training program, ready to serve community.

**Natural Progression Steps**:

1. **User attempts circle creation**
   - Structural dynamic: User navigates to circle creation form
   - User fills: Circle name "Ancestral Healing Journey", capacity 8, intention statement

2. **System checks role requirement**
   - Structural dynamic: Platform validates user role (participant) against requirement (ceremony_facilitator)
   - System responds: Clear error message explaining role requirement

3. **Error message guides progression**
   - Structural dynamic: Message explains ceremonial philosophy behind requirement
   - Guidance creates: Pathway to facilitator role (contact admin, complete training)
   - User understands: Circle creation requires ceremonial understanding

4. **User contacts admin for role elevation**
   - Structural dynamic: User shares facilitator training completion
   - Admin validates: Confirms training and ceremonial readiness
   - Admin grants: ceremony_facilitator role via admin panel

5. **User creates circle from trained facilitator perspective**
   - Structural dynamic: User re-attempts circle creation with new role
   - System validates: Role check passes (ceremony_facilitator ≥ ceremony_facilitator)
   - Circle creates: "Ancestral Healing Journey" established with ceremonial integrity

**Achieved Outcome**: User progresses from participant → trained facilitator → circle creator, ensuring ceremonial practices are understood and honored.

**Supporting Features**:
- CommunityService.createCircle() with role parameter
- API endpoint /api/community/circles with role validation
- Admin role grant capability
- Helpful error messaging
- Role hierarchy system (participant < ceremony_facilitator < firekeeper < admin)

---

## Supporting Structures

### Service Layer Architecture

**CommunityService Methods** (lib/community/community-service.ts):

\`\`\`
createCircle(facilitatorId, name, options)
  → Creates circle with role requirement check
  → Enables: Ceremonial integrity through training requirement

joinCircle(circleId, userId)
  → User-initiated join with invitation check
  → Enables: Respectful entry to ceremonial containers

adminAddUserToCircle(circleId, userId)
  → Admin bypass for support scenarios
  → Enables: Platform stewardship without facilitator override

inviteToCircle(circleId, userId, invitedBy)
  → Facilitator sends invitation to specific user
  → Enables: Intentional circle composition

getCircleInvitations(circleId)
  → Retrieves pending invitations for circle
  → Enables: Facilitator visibility into invitation status

cancelInvitation(circleId, userId, canceledBy, isAdmin)
  → Facilitator or admin cancels pending invitation
  → Enables: Flexible invitation management
\`\`\`

---

### API Endpoint Structure

**Facilitator Invitation Management**:
\`\`\`
POST   /api/community/circles/[circleId]/invite
  → Send invitation (facilitator permission check)
  → Audit: CIRCLE_INVITATION_SENT

GET    /api/community/circles/[circleId]/invite
  → List pending invitations (facilitator view)

DELETE /api/community/circles/[circleId]/invite
  → Cancel invitation (facilitator or admin)
  → Audit: CIRCLE_INVITATION_CANCELED
\`\`\`

**Admin Circle Management**:
\`\`\`
POST   /api/admin/circles/add-member
  → Add member with bypass (admin only)
  → Audit: CIRCLE_MEMBER_ADDED

GET    /api/admin/circles
  → List all circles (admin oversight)

PATCH  /api/admin/circles/[circleId]
  → Update circle properties (capacity, etc.)
  → Audit: Property changes logged
\`\`\`

**Circle Creation**:
\`\`\`
POST   /api/community/circles
  → Create circle (requires ceremony_facilitator role)
  → Validates: Role hierarchy check
  → Returns: Helpful error if insufficient role
\`\`\`

---

### User Interface Components

**CircleInvitationManager** (Facilitator UI):
- Purpose: Enable facilitators to manage invitations for their circles
- Location: /lighthouse/circles page, "Invite Members" tab
- Capabilities:
  - View circles they facilitate
  - Send invitations by email/user ID
  - View pending invitations list
  - Cancel pending invitations
  - See current members and capacity
- Structural Dynamic: Creates facilitator agency in circle composition

**AdminCircleManager** (Admin UI):
- Purpose: Enable admins to support circle health and handle special cases
- Location: /admin dashboard, "Circles" tab
- Capabilities:
  - View all platform circles
  - Adjust circle capacity
  - Add members with bypass
  - Remove members
  - View facilitator and participant lists
  - See invitation lists
- Structural Dynamic: Creates admin stewardship capability with transparency

**Circle Management Page** (/lighthouse/circles):
- Purpose: Central hub for facilitators to manage their circles
- Components:
  - CircleInvitationManager (invitation management)
  - Circle discovery (join public circles)
  - Ceremonial context and guidance
- Navigation: Accessible via main navigation menu
- Structural Dynamic: Creates dedicated space for circle governance

---

### Data Model (JSONB Storage)

**story_circles table**:
\`\`\`
{
  id: UUID
  name: string
  facilitator_id: UUID  (single steward)
  participants: UUID[]  (current members, JSONB array)
  invited: UUID[]       (pending invitations, JSONB array)
  capacity: number      (ceremonial container size)
  circle_type: enum     (ongoing, seasonal, one_time)
  is_public: boolean    (discoverable in platform)
  requires_invitation: boolean (must be invited to join)
  agreements: string[]  (circle commitments, JSONB)
  commitment_rings: string[] (Seven Rings adherence, JSONB)
  active: boolean
}
\`\`\`

**Design Choice**: JSONB arrays (not separate tables) for:
- Simplicity and performance for small lists (<50 invitations)
- Direct SQL array operations (append, remove)
- Future migration path if metadata needed (invited_at, invited_by)

---

### Role Hierarchy System

\`\`\`
Participant (level 0)
  ↓ Cannot create circles
  ↓ Can join circles (with invitation/public access)
  ↓ Can share stories within circles

Ceremony Facilitator (level 1)
  ↓ Can create circles
  ↓ Can invite members to their circles
  ↓ Can cancel invitations
  ↓ Guides ceremonial processes

Firekeeper (level 2)
  ↓ Community guardian
  ↓ All facilitator capabilities
  ↓ Can moderate content

Lighthouse Admin (level 3)
  ↓ Platform governance
  ↓ All facilitator capabilities
  ↓ Can add members with bypass
  ↓ Can adjust circle capacity
  ↓ Can grant roles
\`\`\`

**Structural Dynamic**: Role progression creates natural pathway from participation → facilitation → stewardship, ensuring ceremonial understanding at each level.

---

## Advancing Patterns

### Pattern 1: Invitation Ceremony

**Progression**: Facilitator contemplates circle intention → Identifies aligned individuals → Sends invitations → Invited users receive context → Users accept and join → Circle coherence emerges

**Structural Dynamic**: Intentionality creates alignment, alignment creates coherence, coherence creates transformative container.

**NOT Oscillating**: No back-and-forth "request to join" → "approval" cycles. Direct invitation creates forward movement.

---

### Pattern 2: Role-Based Capacity

**Progression**: User participates → Develops facilitation interest → Seeks training → Achieves facilitator role → Creates circles from understanding → Platform integrity maintained

**Structural Dynamic**: Training requirement creates natural filter ensuring ceremonial knowledge, knowledge creates proper facilitation, facilitation creates sacred containers.

**NOT Oscillating**: No "create circle → admin review → approve/deny" cycles. Role acts as upstream filter.

---

### Pattern 3: Admin Support

**Progression**: Circle needs support → Facilitator requests OR admin identifies → Admin uses bypass with transparency → Circle health restored → Audit trail preserves accountability

**Structural Dynamic**: Admin capability creates support pathway, transparency creates trust, trust creates facilitator confidence in platform stewardship.

**NOT Oscillating**: No permission request cycles. Direct admin action with full transparency.

---

## Quality Criteria

✅ **Creating Focus**: Emphasizes what facilitators create (ceremonial circles, invitations, community coherence) not problems solved

✅ **Structural Dynamics**: Natural forces (role progression, invitation flow, capacity constraints) drive system behavior

✅ **Advancing Patterns**: Inevitable movement toward desired outcomes (trained facilitators, intentional circles, coherent community)

✅ **Desired Outcomes**: Clear results users want (facilitator creates circle, community member receives invitation, admin supports circle health)

✅ **Natural Progression**: Movement through structural dynamics (training → role → creation), not forced user effort

✅ **Implementation Agnostic**: Specification describes outcomes and dynamics, not specific code structure

✅ **Ceremonial Integrity**: All patterns honor sacred container philosophy and relational dynamics

---

## Success Indicators

### System Creates Ceremonial Integrity When:

- ✅ Circle creators understand ceremonial practices (role requirement working)
- ✅ Facilitators compose circles intentionally (invitation system used)
- ✅ Members join through invitation or conscious choice (no forced participation)
- ✅ Admin actions are transparent and audited (trust maintained)
- ✅ Capacity constraints honored (container boundaries respected)
- ✅ Invitation flow is smooth and clear (users understand process)

### Advancing Pattern Evidence:

- **NOT**: "We had X failed circle creation attempts" (reactive metric)
- **YES**: "Facilitators created Y circles with average Z intentional invitations" (creative metric)

- **NOT**: "Admin intervened X times to fix circles" (problem-solving metric)
- **YES**: "Admin supported Y circles to expand ceremonial capacity" (enabling metric)

- **NOT**: "Users struggled with role requirements" (frustration metric)
- **YES**: "Z users progressed from participant to facilitator" (advancement metric)

---

## Integration Points

### With Other Platform Systems:

**Story Sharing**: Circles create containers for shared stories
- Stories can be shared within specific circles (scope: shared_with_group)
- Circle participants witness each other's journeys
- Collective insights emerge from circle stories

**Ceremonies**: Circles host ceremonial sessions
- Four-Movement ceremonies occur within circle containers
- Circle membership determines ceremony participants
- Seasonal ceremonies may require capacity expansion

**Wounds & Healing**: Circles create spaces for healing work
- Circles can focus on specific wound categories (betrayal, grief, etc.)
- Eight Feelings framework guides circle themes
- Facilitators create safety for vulnerability

**Audit System**: All circle actions create transparency
- Invitation sends logged
- Member additions logged (especially admin bypass)
- Role grants logged
- Circle creation logged
- Builds community trust through visibility

---

## Anti-Patterns to Avoid

❌ **Forced Connection Thinking**: "This system bridges the gap between facilitators and members"
✅ **Correct**: "This system enables facilitators to create intentional circle composition"

❌ **Reactive Focus**: "This prevents unauthorized circle creation"
✅ **Correct**: "This ensures facilitators create circles from ceremonial understanding"

❌ **Force-Based Language**: "Users must complete facilitator training to create circles"
✅ **Correct**: "Users naturally progress through facilitator training toward circle creation capability"

❌ **Oscillating Pattern**: "Facilitator requests to invite → Member decides → Facilitator follows up"
✅ **Correct**: "Facilitator sends invitation → Member receives and accepts → Circle advances"

---

## Implementation Guidance

### For LLMs Implementing This Specification:

1. **Prioritize Natural Progression**: Design UI flows that feel like natural advancement, not form-filling
2. **Preserve Ceremonial Language**: Use terms like "invitation," "facilitator," "ceremonial container," not "admin," "user management," "group"
3. **Make Transparency Visible**: Don't hide admin actions—make them visible in ways that build trust
4. **Guide Role Progression**: When users hit role requirements, show them the path forward, not just denial
5. **Honor Capacity as Sacred**: Capacity limits are ceremonial boundaries, not technical constraints—treat them as meaningful
6. **Test for Advancement**: Verify that test scenarios show forward movement, not back-and-forth

### Technical Implementation Notes:

- JSONB arrays are sufficient for invitation lists (typical circle: 12 capacity, <20 invitations)
- Role checks happen at service layer (not just API) for security
- Audit logging is non-negotiable—every privileged action must log
- Error messages must guide users toward solutions, not just deny access
- UI components should work with or without JavaScript (progressive enhancement)

---

## Document Evolution

**Version 1.0 (2025-12-12)**: Initial specification
- Covers facilitator invitation system
- Documents admin bypass capability
- Specifies role-based circle creation
- Defines all structural dynamics and advancing patterns

**Future Enhancements** (NOT in current scope):
- Co-facilitator support (multiple stewards per circle)
- Circle invitation metadata (invited_at, invited_by, invitation_message)
- Bulk invitation capabilities
- Circle templates for common ceremonial patterns
- Integration with external facilitator training systems

---

**Document Compliance**: RISE Framework v1.0
**Specification Type**: System Architecture (Complete Feature Cluster)
**Codebase Agnostic**: ✅ Yes (Another LLM could implement from this spec alone)
**Creative Orientation**: ✅ Yes (Focuses on what users create, not problems solved)

---

*All my relations.* 🕯️
