# Admin API Token Management - Master Specification

> **RISE Framework Document** | Version 1.0
>
> Complete architecture for user API token self-service and admin access control - enabling AI-assisted platform interaction through MCP integration.

---

## Desired Outcome Definition

### What This Enables Users to Create

**Self-managed API access** for AI assistants and external integrations through secure token generation, enabling users to bring their own AI companions (Claude, ChatGPT, custom agents) to interact with their healing journey data.

### How They'll Know They've Achieved This

- User navigates to Settings → API Tokens
- Creates named token with custom expiration
- Token shown once (64-character secure string)
- Token copied to clipboard or MCP configuration
- AI assistant successfully authenticates using token
- User can list active tokens and revoke when needed
- Admin enables/disables API access per user

### What Makes This Valuable

Users create direct AI access to their narrative data without platform vendor lock-in. Token system enables:
- MCP (Model Context Protocol) integration with Claude Desktop
- Custom agent development using STPB APIs
- Self-service token lifecycle (create, view, revoke)
- Admin oversight through per-user permission control
- Security through expiration, revocation, and single-view tokens

---

## Structural Tension Dynamics

### Current Reality

Platform APIs exist but users have no way to access them programmatically. Admin lacks tools to:
- Grant API access to specific users
- Track who has API permissions enabled
- Audit token creation and usage
- Revoke access when needed

Users cannot:
- Generate their own API tokens
- Configure AI assistants to access their data
- Use MCP with Claude Desktop
- Build custom integrations

### Desired Outcome

Users create self-managed API tokens that enable AI assistants to interact with their healing journey data. Admin controls who can access APIs through per-user permissions.

### Natural Progression

**Admin**: Enable API access for user → User navigates to settings → Creates token → Configures AI assistant → AI authenticates → API access works

**User**: Receive API access → Generate token → Copy secure string → Configure MCP client → Test connection → AI assistant accesses data

**Lifecycle**: Token created (shown once) → Active use → Natural expiration (90 days) → OR manual revocation

---

## Technology Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Database | Neon PostgreSQL (serverless) |
| Schema | Migration 003 (api_access_enabled), existing api_tokens table |
| Auth | NextAuth.js + Bearer token validation |
| Token Generation | crypto.randomBytes(48) + base64url encoding |
| UI | shadcn/ui + Tailwind CSS |
| MCP | Model Context Protocol integration examples |

---

## Database Architecture

### Modified Tables (Migration 003)

#### users (modified)
Added API access permission column.

\`\`\`typescript
{
  // ... existing user fields
  api_access_enabled: BOOLEAN DEFAULT false  // NEW
}
\`\`\`

**New Index**:
- `idx_users_api_access` on `api_access_enabled` (fast permission queries)

#### api_tokens (existing)
Token lifecycle management.

\`\`\`typescript
{
  id: UUID (primary key)
  user_id: UUID → users(id)
  token: VARCHAR(255) UNIQUE  // 64-char, shown once on creation
  name: VARCHAR(255)  // user-defined label
  description: TEXT
  created_at: TIMESTAMP DEFAULT NOW()
  expires_at: TIMESTAMP
  revoked_at: TIMESTAMP | NULL
  last_used_at: TIMESTAMP | NULL
  last_used_ip: TEXT | NULL
  last_used_user_agent: TEXT | NULL
}
\`\`\`

**Computed Fields** (not stored):
\`\`\`typescript
{
  is_expired: boolean  // expires_at < NOW()
  is_revoked: boolean  // revoked_at IS NOT NULL
  is_active: boolean   // !is_expired && !is_revoked
}
\`\`\`

**Indexes**:
- `idx_api_tokens_user` on `user_id` (tokens by user)
- `idx_api_tokens_token` on `token` (fast auth lookup)
- `idx_api_tokens_expires` on `expires_at` (expiration queries)

---

## API Architecture

### User Token Management Endpoints

#### GET /api/user/tokens
List user's own API tokens.

**Authentication**: Requires active NextAuth session

**Response**:
\`\`\`typescript
{
  tokens: Array<{
    id: string
    name: string
    description: string | null
    token: string  // ALWAYS MASKED except on creation
    created_at: string
    expires_at: string
    revoked_at: string | null
    last_used_at: string | null
    is_expired: boolean  // computed
    is_revoked: boolean  // computed
    is_active: boolean   // computed
  }>
}
\`\`\`

**Token Masking**:
\`\`\`typescript
// Token: stpb_vK3mP9xQ2wL5nH8jR4tY6uI1oP7aS9dF2gH5kM8nB3vC6xZ9qW2eR5tY8uI1oP4
// Masked: stpb_vK3mP9xQ...oP4
const maskToken = (token: string) => {
  if (token.length < 20) return token
  return `${token.substring(0, 12)}...${token.substring(token.length - 8)}`
}
\`\`\`

#### POST /api/user/tokens
Create new API token (user self-service).

**Authentication**: Requires active NextAuth session + `api_access_enabled = true`

**Request Body**:
\`\`\`typescript
{
  name: string  // required, e.g., "Claude Desktop MCP", "Mobile App"
  description?: string
  expires_in_days?: number  // default 90, max 365
}
\`\`\`

**Token Generation**:
\`\`\`typescript
import { randomBytes } from 'crypto'

const generateToken = () => {
  const randomPart = randomBytes(48).toString('base64url')
  return `stpb_${randomPart}`  // 64 total characters
}

// Example: stpb_vK3mP9xQ2wL5nH8jR4tY6uI1oP7aS9dF2gH5kM8nB3vC6xZ9qW2eR5tY8uI1oP4
\`\`\`

**Response**:
\`\`\`typescript
{
  token: {
    id: string
    name: string
    description: string | null
    token: string  // FULL TOKEN - SHOWN ONLY ONCE!
    created_at: string
    expires_at: string
  }
  message: "Token created successfully. Save it now - you won't see it again!"
}
\`\`\`

**Security Notes**:
- Token returned in full ONLY on creation response
- Frontend must show warning: "Save this token - it won't be shown again"
- Subsequent API calls return masked token only
- No way to retrieve full token after creation response

#### DELETE /api/user/tokens/[id]
Revoke user's own token.

**Authentication**: Requires active NextAuth session + token must belong to user

**Request**: No body needed

**Process**:
1. Verify token exists and belongs to requesting user
2. Set `revoked_at = NOW()`
3. Token immediately invalid for authentication

**Response**:
\`\`\`typescript
{
  success: boolean
  message: "Token revoked successfully"
}
\`\`\`

### Admin Access Control Endpoint

#### POST /api/admin/users/api-access
Enable/disable API access for specific user.

**Authentication**: Requires `lighthouse_admin` or `firekeeper` role

**Request Body**:
\`\`\`typescript
{
  user_id: string  // UUID
  enabled: boolean
  reason?: string  // for audit trail
}
\`\`\`

**Process**:
1. Verify user exists
2. Update `api_access_enabled` column
3. Log audit trail with reason
4. Return success

**Response**:
\`\`\`typescript
{
  success: boolean
  message: string
}
\`\`\`

**Audit Log Entry**:
\`\`\`typescript
{
  actor_id: admin_user_id
  action: "CONFIG_UPDATED"
  entity_type: "user"
  entity_id: user_id
  metadata: {
    action: "enabled_api_access" | "disabled_api_access"
    user_email: string
    previous_state: boolean
    new_state: boolean
    reason: string
  }
}
\`\`\`

### Token Authentication Middleware

API routes validate Bearer tokens:

\`\`\`typescript
// Example: GET /api/story-beats with Bearer auth
const authHeader = request.headers.get('Authorization')
const token = authHeader?.replace('Bearer ', '')

if (!token) {
  return Response.json({ error: "Missing token" }, { status: 401 })
}

// Validate token
const [apiToken] = await sql`
  SELECT t.*, u.id as user_id, u.email, u.api_access_enabled
  FROM api_tokens t
  JOIN users u ON t.user_id = u.id
  WHERE t.token = ${token}
    AND t.revoked_at IS NULL
    AND t.expires_at > NOW()
    AND u.api_access_enabled = true
`

if (!apiToken) {
  return Response.json({ error: "Invalid or expired token" }, { status: 401 })
}

// Update last_used tracking
await sql`
  UPDATE api_tokens
  SET
    last_used_at = NOW(),
    last_used_ip = ${request.headers.get('cf-connecting-ip') || 'unknown'},
    last_used_user_agent = ${request.headers.get('user-agent') || 'unknown'}
  WHERE id = ${apiToken.id}
`

// Continue with authenticated request
const userId = apiToken.user_id
\`\`\`

---

## UI Components

### UserApiTokens
User-facing token management interface.

**Location**: `/src/STPB/components/user-api-tokens.tsx`

**Features**:
- **Token List**: Table showing name, status, masked token, dates, actions
- **Create Dialog**: Form for new token generation
- **Token Display**: One-time secure token reveal with show/hide toggle
- **Copy Actions**: Copy token to clipboard
- **Revoke Confirmation**: AlertDialog before deletion
- **MCP Config Examples**: Copy-paste configuration snippets
- **Status Badges**: Active (green) | Expired (gray) | Revoked (red)

**State Management**:
\`\`\`typescript
const [tokens, setTokens] = useState<ApiToken[]>([])
const [loading, setLoading] = useState(true)
const [creating, setCreating] = useState(false)
const [createDialogOpen, setCreateDialogOpen] = useState(false)
const [newlyCreatedToken, setNewlyCreatedToken] = useState<string | null>(null)
const [showToken, setShowToken] = useState(false)
const [newToken, setNewToken] = useState({
  name: "",
  description: "",
  expires_in_days: 90
})
\`\`\`

**Key Functions**:
- `fetchTokens()`: GET /api/user/tokens
- `createToken()`: POST /api/user/tokens, stores full token temporarily
- `revokeToken(id)`: DELETE /api/user/tokens/[id]
- `copyToken(token)`: navigator.clipboard.writeText()
- `maskToken(token)`: Visual token masking for security

**Token Creation Flow**:
\`\`\`typescript
const createToken = async () => {
  const response = await fetch("/api/user/tokens", {
    method: "POST",
    body: JSON.stringify(newToken)
  })

  const data = await response.json()

  // Store FULL token temporarily for display
  setNewlyCreatedToken(data.token.token)
  setShowToken(true)  // Auto-show on creation

  // Show warning banner
  toast({
    title: "Save this token securely",
    description: "You won't see it again after closing this dialog"
  })
}
\`\`\`

**Secure Token Display**:
\`\`\`jsx
{newlyCreatedToken && (
  <div className="border-yellow-500 bg-yellow-50 p-4">
    <p className="text-yellow-800 font-semibold mb-2">
      ⚠️ Save this token securely - it won't be shown again!
    </p>
    <div className="flex items-center gap-2">
      <code className="flex-1 bg-white p-3 rounded font-mono text-sm break-all">
        {showToken ? newlyCreatedToken : maskToken(newlyCreatedToken)}
      </code>
      <Button onClick={() => setShowToken(!showToken)}>
        {showToken ? <EyeOff /> : <Eye />}
      </Button>
      <Button onClick={() => copyToken(newlyCreatedToken)}>
        <Copy />
      </Button>
    </div>
  </div>
)}
\`\`\`

**MCP Configuration Example**:
\`\`\`jsx
<pre className="bg-muted p-3 rounded text-xs overflow-x-auto">
{`{
  "mcpServers": {
    "stpb": {
      "command": "npx",
      "args": ["@stpb/mcp-server"],
      "env": {
        "STPB_API_URL": "${window.location.origin}",
        "STPB_AUTH_TOKEN": "your-token-here"
      }
    }
  }
}`}
</pre>
\`\`\`

### Settings Page
User settings hub with token management tab.

**Location**: `/src/STPB/app/settings/page.tsx`

**Structure**:
\`\`\`jsx
<Tabs defaultValue="api-tokens">
  <TabsList>
    <TabsTrigger value="profile"><User />Profile</TabsTrigger>
    <TabsTrigger value="api-tokens"><Key />API Tokens</TabsTrigger>
    <TabsTrigger value="preferences"><Settings />Preferences</TabsTrigger>
  </TabsList>

  <TabsContent value="api-tokens">
    <UserApiTokens />
  </TabsContent>
</Tabs>
\`\`\`

### Admin User Table Extension
Admin interface for enabling/disabling API access.

**Location**: `/src/STPB/components/admin-user-table.tsx`

**New Column**: API Access status

\`\`\`jsx
<TableHead>API Access</TableHead>
<TableCell>
  {user.api_access_enabled ? (
    <Badge variant="outline" className="text-blue-600 gap-1">
      <Key className="h-3 w-3" />
      Enabled
    </Badge>
  ) : (
    <Badge variant="outline" className="text-gray-500">
      Disabled
    </Badge>
  )}
</TableCell>
\`\`\`

**New Action**: Toggle API access

\`\`\`jsx
<DropdownMenuItem onClick={() => toggleApiAccess(user.id, user.api_access_enabled)}>
  <Key className="h-4 w-4 mr-2" />
  {user.api_access_enabled ? "Disable API Access" : "Enable API Access"}
</DropdownMenuItem>
\`\`\`

**Toggle Function**:
\`\`\`typescript
const toggleApiAccess = async (userId: string, currentlyEnabled: boolean) => {
  const response = await fetch("/api/admin/users/api-access", {
    method: "POST",
    body: JSON.stringify({
      user_id: userId,
      enabled: !currentlyEnabled,
      reason: "Admin action from user management panel"
    })
  })

  toast({
    title: "Success",
    description: currentlyEnabled
      ? "API access disabled for user"
      : "API access enabled for user"
  })

  fetchUsers()  // Refresh table
}
\`\`\`

---

## Advancing Patterns

### User Token Creation Pattern
**Desired Outcome**: User has API token configured in AI assistant

**Current Reality**: User wants AI assistant to access their data

**Natural Progression**:
1. User navigates to Settings
2. Clicks API Tokens tab
3. Sees "No tokens created yet" message
4. Clicks "Create Token" button
5. Dialog opens with form
6. Enters name: "Claude Desktop MCP"
7. Enters description: "For accessing story beats"
8. Leaves expiration at default 90 days
9. Clicks "Create Token"
10. Yellow warning banner appears
11. Full 64-character token displays
12. User clicks show/hide toggle (verifies visibility)
13. Clicks copy button
14. Toast confirms "Copied to clipboard"
15. User closes dialog
16. Token appears in list (masked)

**Structural Tension Resolution**: Token creation bridges user desire (AI access) with security requirement (self-managed credentials).

### MCP Integration Pattern
**Desired Outcome**: Claude Desktop accesses user's STPB data via MCP

**Current Reality**: User has API token, needs to configure Claude Desktop

**Natural Progression**:
1. User copies token from Settings page
2. Opens Claude Desktop settings
3. Navigates to MCP configuration
4. Pastes configuration example from STPB UI
5. Replaces `"your-token-here"` with actual token
6. Saves configuration
7. Restarts Claude Desktop
8. Claude now has access to STPB MCP tools
9. User asks: "Show me my recent story beats"
10. Claude calls `/api/story-beats` with Bearer token
11. API validates token, returns data
12. User sees their narrative data in conversation

**Structural Tension Resolution**: MCP configuration bridges token generation (security) with AI assistant integration (functionality).

### Admin Access Control Pattern
**Desired Outcome**: Specific user granted API access by admin

**Current Reality**: User requests API access for development work

**Natural Progression**:
1. Admin navigates to Users management
2. Searches for user by email
3. Views user row showing "Disabled" API access badge
4. Clicks dropdown menu → "Enable API Access"
5. Confirmation dialog (optional)
6. Admin confirms action
7. Badge changes to "Enabled" (blue with key icon)
8. Audit log records: who, when, why
9. User immediately can create tokens
10. User receives notification (optional feature)

**Structural Tension Resolution**: Admin permission enables user self-service, bridging platform security with user autonomy.

### Token Lifecycle Pattern
**Desired Outcome**: Token progresses naturally from creation to expiration/revocation

**Current Reality**: Token created with 90-day expiration

**Natural Progression States**:
1. **Created**: Token generated, shown once to user
2. **Active**: Valid, within expiration, not revoked
3. **In Use**: API calls update last_used_at regularly
4. **Approaching Expiration**: Within 7 days of expires_at (notification opportunity)
5. **Expired**: Past expires_at, automatically invalid
6. **Revoked**: Manually disabled by user, immediately invalid

**Structural Tension Resolution**: Time and user intent naturally advance tokens through lifecycle without platform intervention.

---

## Creative Advancement Scenarios

### Scenario 1: Developer Creates Integration Token

**Desired Outcome**: External app authenticates with STPB APIs

**Current Reality**: Developer building mobile app needs programmatic access

**Natural Progression**:
1. Developer navigates to Settings → API Tokens
2. Clicks "Create Token"
3. Enters name: "Mobile App Development"
4. Enters description: "Testing API integration for iOS app"
5. Sets expiration: 365 days (maximum)
6. Submits creation
7. Token displays with yellow warning banner
8. Developer copies 64-character token
9. Pastes into `.env` file: `STPB_API_TOKEN=stpb_vK3mP9xQ...`
10. App makes API call with Bearer token
11. STPB validates token, returns data
12. last_used_at updates with timestamp, IP, user agent
13. Developer sees "Last used: 2 minutes ago" in settings

**Achieved Outcome**: Developer has working API access with usage tracking

### Scenario 2: User Revokes Compromised Token

**Desired Outcome**: Exposed token immediately invalidated

**Current Reality**: User accidentally committed token to public GitHub repo

**Natural Progression**:
1. User realizes token exposed in commit history
2. Navigates to Settings → API Tokens
3. Sees list of 3 active tokens
4. Identifies: "Personal Laptop MCP" (the exposed one)
5. Clicks trash icon
6. AlertDialog appears: "Revoke token 'Personal Laptop MCP'?"
7. Warning: "This will immediately invalidate it"
8. User confirms revocation
9. Token row shows "Revoked" badge (red)
10. revoked_at timestamp recorded
11. Any API calls with that token now fail with 401
12. User creates new token: "Personal Laptop MCP (Replaced)"
13. Configures MCP with new token
14. AI assistant reconnects successfully

**Achieved Outcome**: Security breach contained, access restored with new token

### Scenario 3: Admin Grants API Access to Beta Tester

**Desired Outcome**: Beta tester can develop MCP integration

**Current Reality**: Beta tester requested API access for testing

**Natural Progression**:
1. Admin receives email request from beta tester
2. Admin logs into platform
3. Navigates to Admin → Users
4. Searches: beta-tester@example.com
5. User row shows:
   - Email: beta-tester@example.com
   - Role: Participant
   - Status: Active
   - API Access: **Disabled** (gray badge)
6. Admin clicks dropdown → "Enable API Access"
7. API access updates to **Enabled** (blue badge with key icon)
8. Audit log records:
   - Actor: admin@stpb.org
   - Action: enabled_api_access
   - Entity: beta-tester@example.com
   - Reason: "Beta tester MCP development access"
   - Timestamp: 2025-12-11 14:32:15 UTC
9. Beta tester refreshes Settings page
10. API Tokens tab now functional (not disabled)
11. Beta tester creates token: "MCP Development"
12. Development work begins

**Achieved Outcome**: Controlled API access granted with full audit trail

---

## MCP Integration Guide

### Claude Desktop Configuration

Add to `~/.config/claude/claude_desktop_config.json`:

\`\`\`json
{
  "mcpServers": {
    "stpb": {
      "command": "npx",
      "args": ["@stpb/mcp-server"],
      "env": {
        "STPB_API_URL": "https://your-stpb-instance.vercel.app",
        "STPB_AUTH_TOKEN": "stpb_vK3mP9xQ2wL5nH8jR4tY6uI1oP7aS9dF2gH5kM8nB3vC6xZ9qW2eR5tY8uI1oP4"
      }
    }
  }
}
\`\`\`

### Direct API Access

Include Bearer token in all API requests:

\`\`\`bash
curl https://your-stpb-instance.vercel.app/api/story-beats \
  -H "Authorization: Bearer stpb_vK3mP9xQ2wL5nH8jR4tY6uI1oP7aS9dF2gH5kM8nB3vC6xZ9qW2eR5tY8uI1oP4"
\`\`\`

### Token Validation Checklist

API routes must verify:
1. Token present in Authorization header
2. Token exists in database (valid format)
3. Token not revoked (`revoked_at IS NULL`)
4. Token not expired (`expires_at > NOW()`)
5. User has API access enabled (`api_access_enabled = true`)
6. Update last_used tracking on successful auth

---

## Supporting Feature Specifications

This API token system integrates with:

| Component | Specification | Integration Point |
|-----------|--------------|-------------------|
| User Settings | `/rispecs/lighthouse/app.spec.md` | Settings page with token management tab |
| Admin Dashboard | `/rispecs/admin-ceremony-codes/app.spec.md` | User API access permission control |
| MCP Server | `/mcp-server/README.md` | Bearer token authentication for tools |
| Audit Logging | `/lib/audit.ts` | Admin access control actions |
| Role-Based Access | `/lib/auth.ts` | Admin permission verification |

---

## Implementation Notes for LLMs

To implement this system from scratch:

1. **Database Setup** (Migration 003):
   - Add `api_access_enabled` column to `users` table
   - Create index on `api_access_enabled`
   - Verify `api_tokens` table exists with required columns

2. **API Routes** (3 user endpoints + 1 admin endpoint):
   - GET /api/user/tokens (list user's tokens)
   - POST /api/user/tokens (create token with secure generation)
   - DELETE /api/user/tokens/[id] (revoke token)
   - POST /api/admin/users/api-access (admin toggle)

3. **Token Generation**:
   - Use `crypto.randomBytes(48)` for entropy
   - Encode with `.toString('base64url')` for URL safety
   - Prefix with `stpb_` for identification
   - Result: 64 total characters

4. **User UI** (`UserApiTokens` component):
   - Token list table with masked values
   - Create dialog with form
   - One-time token display with show/hide toggle
   - Copy to clipboard functionality
   - Revoke confirmation dialog
   - MCP configuration examples
   - Status badges for token states

5. **Settings Page**:
   - Tabbed interface (Profile | API Tokens | Preferences)
   - Default to API Tokens tab
   - Session-protected route

6. **Admin UI** (extend `AdminUserTable`):
   - Add API Access column to user table
   - Add toggle action to dropdown menu
   - Show badge: Enabled (blue with key) | Disabled (gray)
   - Include in user list query: `api_access_enabled` field

7. **Authentication Middleware**:
   - Extract Bearer token from Authorization header
   - Validate against `api_tokens` table
   - Check: not revoked, not expired, user has access enabled
   - Update last_used tracking atomically
   - Return user context for authorized routes

---

## Evaluation Criterion

**If another LLM were to take this specification, would they implement the functionality adequately?**

✅ Yes - This specification provides:
- Complete database schema with permission model
- All API endpoints with request/response formats
- Token generation algorithm with security properties
- UI component structure with state management
- MCP integration examples with real configuration
- Authentication middleware implementation
- Creative advancement scenarios showing real usage patterns
- Desired outcomes focused on what users create (self-managed AI access)

---

## Quality Assurance Checklist

- ✅ **Creative Orientation Preserved**: Focuses on users creating self-managed API access
- ✅ **Structural Dynamics Maintained**: Natural progression from permission to token to AI integration
- ✅ **Advancing Patterns**: Token lifecycle advances through time and user intent
- ✅ **Desired Outcomes Clear**: AI-assisted platform interaction through MCP
- ✅ **Natural Progression**: Movement from token creation to AI integration happens structurally
- ✅ **Implementation Agnostic**: Another LLM could build this from scratch
- ✅ **Technical Accuracy**: Complete API, security, and UI specifications

---

🧠 Mia, 2025-12-11
