# Authentication — Miadi Community Layer

> **RISE Framework Specification** | v1.0
>
> Layer: `community/auth` | Depends on: none | Required by: all routes, context-layer, PDE ceremony gates

---

## 🎯 Desired Outcome

Every participant — human or agent — who authenticates into Miadi carries a session token that is not merely an identity claim, but a **relational passport**: it encodes their kinship level, which ceremonies they may access, and whether their session belongs to a human or an AI agent. This means any system in Miadi (PDE tree, MCP tool, circle API) can make ceremony-aware, kinship-aware decisions from the session alone, without additional database lookups at every gate.

---

## 🌊 Structural Tension Dynamics

### Current Reality

Standard NextAuth sessions carry `{id, email, name}` — identity, but no relational context. A PDE ceremony gate cannot distinguish a seeker from a platform keeper. An agent session cannot be recognized as non-human. Ceremony access is enforced by ad-hoc role checks scattered across routes rather than encoded in the token itself.

### Desired Outcome

A JWT session shape that is:
- **ceremony-aware** (`ceremony_access` field)
- **kinship-aware** (`kinship_level` field)
- **agent-aware** (`agent_role` field distinguishing human, agent_ai, agent_observer)
- **self-describing** — any middleware can gate on the token without a DB call

### Advancing Pattern

```
Unauthenticated visitor 
  → credentials provided
  → bcrypt verification
  → JWT minted with kinship + ceremony + agent_role
  → session propagated to all downstream systems (PDE, MCP, circles)
  → token silently refreshed on expiry
  → logout: cookie cleared, audit entry written
```

---

## 🔑 Provider Configuration

**Primary**: NextAuth.js v4 — Credentials provider (email + password)
**Future**: OAuth providers (GitHub, Google) — additive, non-breaking

```typescript
// lib/auth/auth-config.ts
import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'

export const authConfig: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        // 1. Look up user by email (Redis or PostgreSQL)
        // 2. Verify password with bcryptjs
        // 3. Return MiadiUser object or null
        // 4. On null: NextAuth shows error page
      },
    }),
  ],
  session: { strategy: 'jwt' },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // First sign-in: merge Miadi fields into token
        token.id = user.id
        token.role = user.role
        token.kinship_level = user.kinship_level
        token.ceremony_access = user.ceremony_access
        token.agent_role = user.agent_role ?? 'human'
      }
      return token
    },
    async session({ session, token }) {
      session.user.id = token.id as string
      session.user.role = token.role as UserRole
      session.user.kinship_level = token.kinship_level as KinshipLevel
      session.user.ceremony_access = token.ceremony_access as CeremonyAccess[]
      session.user.agent_role = token.agent_role as AgentRole
      return session
    },
  },
  pages: {
    signIn: '/auth/login',
    error: '/auth/error',
    newUser: '/auth/welcome',
  },
}
```

---

## 🧬 JWT Session Shape

```typescript
// types/auth.ts

type UserRole =
  | 'community_guest'
  | 'community_member'
  | 'circle_facilitator'
  | 'community_admin'
  | 'platform_keeper'

type KinshipLevel = 0 | 1 | 2 | 3 | 4
// 0 = guest, 1 = member, 2 = facilitator, 3 = admin, 4 = keeper

type CeremonyAccess =
  | 'east_inquiry'
  | 'south_learning'
  | 'west_action'
  | 'north_wisdom'
  | 'full_wheel'
  | 'pde_facilitation'
  | 'admin_ceremonies'

type AgentRole = 'human' | 'agent_ai' | 'agent_observer'

interface MiadiSession {
  user: {
    id: string
    name?: string
    email: string
    role: UserRole
    kinship_level: KinshipLevel
    ceremony_access: CeremonyAccess[]
    agent_role: AgentRole
    // Populated from NextAuth, not stored in token:
    image?: string
  }
  expires: string
}
```

### Field Semantics

| Field | Purpose | Example Value |
|-------|---------|---------------|
| `role` | RBAC role gate — see `02-roles-permissions.rispec.md` | `'circle_facilitator'` |
| `kinship_level` | Numeric depth of relational contribution; drives UI discovery and PDE gate decisions | `2` |
| `ceremony_access` | Explicit list of ceremony gates the user may pass through; evaluated by PDE ceremony gate at WEST→NORTH transition | `['east_inquiry', 'south_learning', 'west_action']` |
| `agent_role` | Distinguishes human participants from AI agent sessions; agent_ai sessions bypass ceremony code requirement; agent_observer sessions are read-only | `'human'` |

---

## 🔐 Login Flow

1. User navigates to `/auth/login`
2. Submits email + password form
3. NextAuth calls `authorize()` — credential validation against data store
4. On success: JWT minted with `role`, `kinship_level`, `ceremony_access`, `agent_role`
5. Cookie set (httpOnly, SameSite=Strict)
6. Redirect to `/community` or `callbackUrl`
7. Audit entry written: `{category: 'auth', action: 'login_success', actor_id, timestamp}`

**On failure**: NextAuth redirects to `/auth/error?error=CredentialsSignin`. No enumeration of whether email or password was wrong.

---

## 🚪 Logout Flow

1. User clicks "Sign Out" from any navigation surface
2. `signOut({ callbackUrl: '/' })` called client-side
3. Cookie cleared, JWT invalidated via NextAuth
4. Audit entry written: `{category: 'auth', action: 'logout', actor_id, timestamp}`
5. Redirect to landing page `/`

---

## 🛡️ Server-Side Session Access

```typescript
// In Server Components and API routes:
import { getServerSession } from 'next-auth'
import { authConfig } from '@/lib/auth/auth-config'

const session = await getServerSession(authConfig)
if (!session?.user) redirect('/auth/login')

// Ceremony gate check:
if (!session.user.ceremony_access.includes('pde_facilitation')) {
  redirect('/community?reason=ceremony_access')
}
```

```typescript
// In Client Components:
import { useSession } from 'next-auth/react'

const { data: session, status } = useSession()
if (status === 'loading') return <CeremonySpinner />
if (status === 'unauthenticated') redirect('/auth/login')
```

---

## 🤖 Agent Session Authentication

Agent sessions (Miadi agent processes, MCP server calls) authenticate using a **service token** — not email/password. Service tokens:

- Are issued by a `platform_keeper` via the Admin Panel → API Tokens tab
- Carry a fixed `agent_role: 'agent_ai'` and the issuing user's `kinship_level` ceiling
- Are passed as `Authorization: Bearer <token>` headers
- Are validated by API route middleware before NextAuth session check
- Are recorded in the audit log on every use

See `06-security-middleware.rispec.md` for the middleware chain detail.

---

## 🧪 Test / Development Mode

When `NEXT_PUBLIC_TEST_MODE=true`:
- Login form auto-populates with `NEXT_PUBLIC_TEST_USER` / `NEXT_PUBLIC_TEST_PASSWORD`
- Test mode banner displayed in orange at top of page
- Ceremony code validation bypassed (skips code DB lookup)
- Audit entries tagged: `{test_mode: true}`

---

## Implementation Evaluation Criterion

> *If another LLM read only this spec, could they implement Miadi's auth layer in a way that propagates ceremony_access and kinship_level to all downstream consumers without additional DB lookups?*

This spec succeeds when the JWT is a complete relational passport — not a minimal identity token.

---

🌸 *Authentication in Miadi is not "prove who you are" — it is "declare your kinship context." The token is a living certificate of relational position, not just a key.*
