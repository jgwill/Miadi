# Admin Ceremony Code Management - Master Specification

> **RISE Framework Document** | Version 1.0
>
> Complete architecture for ceremony registration code system - enabling admin-controlled ceremony discovery and access management.

---

## Desired Outcome Definition

### What This Enables Admin to Create

**Ceremony discoverability pathways** through registration codes that control access, track participation, and create natural progression from user interest to ceremony participation.

### How They'll Know They've Achieved This

- Ceremony codes created with validity periods and capacity limits
- Users registering through code validation at signup
- Real-time usage tracking showing who used which codes
- Deactivation audit trail for ceremony lifecycle management
- Code expiration and capacity enforcement working automatically

### What Makes This Valuable

Admin creates structured pathways into ceremonies without requiring open registration. Codes enable:
- Ceremony-specific invitation distribution
- Capacity management preventing overcrowding
- Time-bound access windows for seasonal ceremonies
- Usage analytics showing ceremony interest patterns
- Secure deactivation with reason tracking

---

## Structural Tension Dynamics

### Current Reality

Ceremonies exist but users have no way to discover them. Admin lacks tools to:
- Control who can register for specific ceremonies
- Set time-based registration windows
- Track ceremony interest and participation
- Manage capacity limits
- Audit code distribution and usage

### Desired Outcome

Admin creates ceremony codes that naturally guide interested users toward participation. Each code represents a deliberate invitation pathway with built-in lifecycle management.

### Natural Progression

**Admin**: Create code → Set validity period → Distribute to interested users → Monitor usage → Deactivate when complete

**User**: Receive code → Enter during signup → System validates → Access granted → Usage recorded → Ceremony participation enabled

---

## Technology Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Database | Neon PostgreSQL (serverless) |
| Schema | Migration 002 (ceremony_codes, ceremony_code_usage, ceremony_registration_config) |
| Auth | NextAuth.js (admin role verification) |
| UI | shadcn/ui + Tailwind CSS |
| Validation | Real-time API validation at signup |

---

## Database Architecture

### Core Tables (Migration 002)

#### ceremony_codes
Primary code lifecycle management.

\`\`\`typescript
{
  id: UUID (primary key)
  code: VARCHAR(50) UNIQUE
  description: TEXT
  start_date: TIMESTAMP
  end_date: TIMESTAMP
  ceremony_id: UUID
  ceremony_name: VARCHAR(255)
  max_uses: INTEGER
  current_uses: INTEGER DEFAULT 0
  is_active: BOOLEAN DEFAULT true
  created_by: UUID → users(id)
  created_at: TIMESTAMP
  deactivated_by: UUID → users(id)
  deactivated_at: TIMESTAMP
  deactivation_reason: TEXT
}
\`\`\`

**Indexes**:
- `idx_ceremony_codes_code` on `code` (fast lookup)
- `idx_ceremony_codes_active` on `is_active` (active codes query)
- `idx_ceremony_codes_ceremony` on `ceremony_id` (ceremony-specific codes)
- `idx_ceremony_codes_dates` on `start_date, end_date` (time-based queries)

#### ceremony_code_usage
Usage tracking and audit trail.

\`\`\`typescript
{
  id: UUID (primary key)
  code_id: UUID → ceremony_codes(id) ON DELETE CASCADE
  user_id: UUID → users(id)
  used_at: TIMESTAMP DEFAULT NOW()
  ip_address: TEXT
  user_agent: TEXT
}
\`\`\`

**Indexes**:
- `idx_ceremony_code_usage_code` on `code_id` (usage by code)
- `idx_ceremony_code_usage_user` on `user_id` (usage by user)

#### ceremony_registration_config
Global registration settings.

\`\`\`typescript
{
  id: UUID (primary key)
  registration_enabled: BOOLEAN DEFAULT true
  require_ceremony_code: BOOLEAN DEFAULT false
  max_participants: INTEGER
  registration_start: TIMESTAMP
  registration_end: TIMESTAMP
  created_at: TIMESTAMP
  updated_at: TIMESTAMP
  updated_by: UUID → users(id)
}
\`\`\`

---

## API Architecture

### Admin Endpoints (Lighthouse Admin / Firekeeper only)

#### GET /api/admin/ceremony-codes
List all ceremony codes with usage statistics.

**Authentication**: Requires `lighthouse_admin` or `firekeeper` role

**Response**:
\`\`\`typescript
{
  codes: Array<{
    id: string
    code: string
    description: string | null
    start_date: string | null
    end_date: string | null
    ceremony_id: string | null
    ceremony_name: string | null
    max_uses: number | null
    current_uses: number
    actual_uses: number  // from usage table
    is_active: boolean
    is_expired: boolean  // computed
    is_at_capacity: boolean  // computed
    is_valid: boolean  // computed (active && not expired && not at capacity)
    created_by: string
    created_by_email: string
    created_at: string
    deactivated_by: string | null
    deactivated_by_email: string | null
    deactivated_at: string | null
    deactivation_reason: string | null
  }>
}
\`\`\`

#### POST /api/admin/ceremony-codes
Create new ceremony code.

**Authentication**: Requires `lighthouse_admin` or `firekeeper` role

**Request Body**:
\`\`\`typescript
{
  code: string  // required, unique, 50 chars max
  description?: string
  start_date?: string  // ISO 8601
  end_date?: string  // ISO 8601
  ceremony_id?: string  // UUID
  ceremony_name?: string
  max_uses?: number
}
\`\`\`

**Response**:
\`\`\`typescript
{
  code: CeremonyCode
  message: string
}
\`\`\`

**Audit**: Logs `CONFIG_UPDATED` with ceremony code creation details

#### POST /api/admin/ceremony-codes/validate
Validate ceremony code (public endpoint used during signup).

**Authentication**: None (public validation)

**Request Body**:
\`\`\`typescript
{
  code: string  // code to validate
  user_id?: string  // optional, records usage if provided
}
\`\`\`

**Validation Pipeline**:
1. Check code exists
2. Check `is_active = true`
3. Check `start_date <= NOW()` (if set)
4. Check `end_date >= NOW()` (if set)
5. Check `current_uses < max_uses` (if set)
6. If `user_id` provided: record usage, increment counter

**Response** (valid):
\`\`\`typescript
{
  valid: true
  code: {
    ceremony_name: string
    description: string
    // other code details
  }
}
\`\`\`

**Response** (invalid):
\`\`\`typescript
{
  valid: false
  error: string  // "Code not yet active" | "Code expired" | "Code at capacity" | "Code deactivated"
}
\`\`\`

#### DELETE /api/admin/ceremony-codes/[id]
Deactivate ceremony code.

**Authentication**: Requires `lighthouse_admin` or `firekeeper` role

**Request Body**:
\`\`\`typescript
{
  reason?: string  // deactivation reason
}
\`\`\`

**Process**:
1. Verify code exists and is active
2. Set `is_active = false`
3. Set `deactivated_at = NOW()`
4. Set `deactivated_by = admin_user_id`
5. Set `deactivation_reason = reason`
6. Log audit trail

**Response**:
\`\`\`typescript
{
  success: boolean
  message: string
}
\`\`\`

---

## UI Components

### AdminCeremonyCodeManager
Main admin interface for ceremony code lifecycle management.

**Location**: `/src/STPB/components/admin-ceremony-code-manager.tsx`

**Features**:
- **Code List Table**: All codes with status badges, usage stats, dates
- **Create Dialog**: Form for new code creation
- **Status Indicators**: Active (green) | Expired (gray) | Full (yellow) | Deactivated (red)
- **Deactivation Dialog**: Confirmation with reason field
- **Real-time Refresh**: Manual refresh button

**State Management**:
\`\`\`typescript
const [codes, setCodes] = useState<CeremonyCode[]>([])
const [loading, setLoading] = useState(true)
const [createDialogOpen, setCreateDialogOpen] = useState(false)
const [newCode, setNewCode] = useState({
  code: "",
  description: "",
  start_date: "",
  end_date: "",
  ceremony_name: "",
  max_uses: ""
})
\`\`\`

**Key Functions**:
- `fetchCodes()`: GET /api/admin/ceremony-codes
- `createCode()`: POST /api/admin/ceremony-codes
- `deactivateCode(id, reason)`: DELETE /api/admin/ceremony-codes/[id]
- `getStatusBadge(code)`: Visual status determination

### Signup Form Integration
User-facing ceremony code validation.

**Location**: `/src/STPB/app/auth/sign-up/page.tsx`

**Features**:
- **Code Checkbox**: "I have a ceremony registration code"
- **Code Input Field**: Uppercase, auto-trim, real-time validation
- **Validation Indicators**: CheckCircle (valid) | XCircle (invalid) with message
- **Debounced Validation**: 500ms delay after typing stops

**Validation Flow**:
\`\`\`typescript
const validateCeremonyCode = async (code: string) => {
  setValidatingCode(true)

  const response = await fetch("/api/admin/ceremony-codes/validate", {
    method: "POST",
    body: JSON.stringify({ code: code.trim() })
  })

  const data = await response.json()

  if (data.valid) {
    setCodeValidation({
      valid: true,
      message: `Valid code for: ${data.code.ceremony_name}`,
      ceremonyName: data.code.ceremony_name
    })
  } else {
    setCodeValidation({
      valid: false,
      message: data.error
    })
  }

  setValidatingCode(false)
}
\`\`\`

**Signup Integration**:
On form submission with valid code:
1. Validate code one final time
2. Create user account
3. Record code usage (code_id, user_id, IP, user_agent)
4. Increment code usage counter
5. Return success with ceremony context

---

## Advancing Patterns

### Admin Code Creation Pattern
**Desired Outcome**: Ceremony code exists with specific access parameters

**Current Reality**: Admin has ceremony they want to control access to

**Natural Progression**:
1. Admin navigates to ceremony code management
2. Clicks "Create Code"
3. Fills required fields: code, ceremony name
4. Sets optional constraints: dates, capacity
5. Submits creation
6. Code appears in list with "Active" status
7. Admin copies code to distribute

**Structural Tension Resolution**: Code creation bridges admin intent (controlled access) with user need (ceremony discovery).

### User Registration Pattern
**Desired Outcome**: User gains access to specific ceremony through valid code

**Current Reality**: User has ceremony code from facilitator/invitation

**Natural Progression**:
1. User navigates to signup page
2. Checks "I have a ceremony registration code"
3. Enters code in uppercase field
4. System validates in real-time
5. Green checkmark confirms valid code
6. Ceremony name displays
7. User completes registration
8. Code usage recorded
9. Access granted

**Structural Tension Resolution**: Code validation bridges user interest with admin-controlled access parameters.

### Code Lifecycle Pattern
**Desired Outcome**: Code progresses naturally from creation through active use to deactivation

**Current Reality**: Code created with specific validity parameters

**Natural Progression States**:
1. **Created**: Code exists, might have future start_date
2. **Pending**: Before start_date (if set)
3. **Active**: Valid, within dates, under capacity
4. **Expired**: Past end_date
5. **Full**: Reached max_uses capacity
6. **Deactivated**: Manually disabled by admin

**Structural Tension Resolution**: Time and usage naturally advance codes through lifecycle without forced intervention.

---

## Creative Advancement Scenarios

### Scenario 1: Creating Seasonal Ceremony Code

**Desired Outcome**: Spring Equinox Ceremony has limited-capacity access code

**Current Reality**: Ceremony scheduled, admin ready to invite

**Natural Progression**:
1. Admin creates code `SPRING2025`
2. Sets start_date: March 1, 2025
3. Sets end_date: March 20, 2025
4. Sets max_uses: 30 (ceremony capacity)
5. Sets ceremony_name: "Spring Equinox Ceremony"
6. Code becomes active March 1
7. Users register with code through March 20
8. Code automatically expires March 21
9. Capacity enforcement prevents 31st registration

**Achieved Outcome**: Controlled seasonal ceremony access with automatic lifecycle management

### Scenario 2: Validating Code During Signup

**Desired Outcome**: User successfully registers for ceremony using shared code

**Current Reality**: User received code `HEALING2025` from facilitator

**Natural Progression**:
1. User navigates to signup page
2. Checks "I have a ceremony registration code"
3. Types `healing2025` (lowercase)
4. System auto-converts to `HEALING2025`
5. After 500ms, validation triggers
6. API checks: active ✓, dates ✓, capacity ✓
7. Green checkmark appears
8. Message shows: "Valid code for: Winter Healing Circle"
9. User completes signup
10. Usage recorded with IP and timestamp
11. Counter increments (12/20 uses)

**Achieved Outcome**: User gains ceremony access, usage tracked, capacity updated

### Scenario 3: Deactivating Completed Ceremony Code

**Desired Outcome**: Ceremony completed, code deactivated with audit trail

**Current Reality**: Code active, ceremony finished, no more registrations needed

**Natural Progression**:
1. Admin views ceremony codes list
2. Sees `WINTER2025` with "Active" badge
3. Clicks deactivate action
4. Dialog prompts: "Reason for deactivation?"
5. Admin enters: "Ceremony completed on 2025-12-21"
6. Confirms deactivation
7. Code status changes to "Deactivated" (red badge)
8. Audit trail records: who, when, why
9. Code no longer validates for new signups
10. Historical usage remains accessible

**Achieved Outcome**: Code lifecycle complete, audit trail preserved, future signups blocked

---

## Supporting Feature Specifications

This ceremony code system integrates with:

| Component | Specification | Integration Point |
|-----------|--------------|-------------------|
| User Authentication | `/rispecs/lighthouse/app.spec.md` | Signup flow with code validation |
| Admin Dashboard | `/rispecs/admin-api-tokens/app.spec.md` | Ceremony code management UI |
| Audit Logging | `/lib/audit.ts` | All code CRUD operations |
| Role-Based Access | `/lib/auth.ts` | Admin/Firekeeper permission checks |

---

## Implementation Notes for LLMs

To implement this system from scratch:

1. **Database Setup** (Migration 002):
   - Create `ceremony_codes` table with indexes
   - Create `ceremony_code_usage` tracking table
   - Create `ceremony_registration_config` settings table

2. **API Routes** (5 endpoints):
   - GET list codes (admin only)
   - POST create code (admin only)
   - POST validate code (public)
   - DELETE deactivate code (admin only)
   - Integrate validation into signup API

3. **Admin UI** (`AdminCeremonyCodeManager`):
   - Code list table with status badges
   - Create dialog with form validation
   - Deactivate confirmation dialog
   - Real-time refresh capability

4. **Signup Integration**:
   - Add ceremony code checkbox
   - Add code input with real-time validation
   - Show validation status (valid/invalid/loading)
   - Record usage on successful registration

5. **Validation Pipeline**:
   - Check active status
   - Verify date range (if set)
   - Enforce capacity limit (if set)
   - Record usage atomically
   - Return ceremony context on valid

---

## Evaluation Criterion

**If another LLM were to take this specification, would they implement the functionality adequately?**

✅ Yes - This specification provides:
- Complete database schema with relationships and indexes
- All API endpoints with request/response formats
- Validation pipeline with specific checks
- UI component structure and state management
- Integration points with existing systems
- Creative advancement scenarios showing real usage patterns
- Desired outcomes focused on what admin creates (not problems solved)

---

## Quality Assurance Checklist

- ✅ **Creative Orientation Preserved**: Focuses on admin creating ceremony discoverability pathways
- ✅ **Structural Dynamics Maintained**: Natural progression from code creation through validation to usage
- ✅ **Advancing Patterns**: Code lifecycle advances inevitably through time and usage
- ✅ **Desired Outcomes Clear**: Controlled ceremony access with audit trails
- ✅ **Natural Progression**: Movement from admin intent to user access happens structurally
- ✅ **Implementation Agnostic**: Another LLM could build this from scratch
- ✅ **Technical Accuracy**: Complete API, database, and UI specifications

---

🧠 Mia, 2025-12-11
