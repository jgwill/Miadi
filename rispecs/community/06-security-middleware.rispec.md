# Security Middleware — Miadi Community Layer

> **RISE Framework Specification** | v1.0
>
> Layer: `community/security` | Cross-cutting: wraps all community routes
> Depends on: `01-authentication.rispec.md`, `02-roles-permissions.rispec.md`

---

## 🎯 Desired Outcome

Every request to a Miadi community route passes through a ceremony-aware security layer that enforces authentication, kinship-level access, ceremony gates, rate limits, and anti-extraction monitoring — before any business logic executes. Security is not an afterthought appended to routes; it is the first layer of ceremony.

---

## 🌊 Structural Tension Dynamics

### Current Reality

Routes in agent-first platforms are often protected ad-hoc: each handler does its own `getServerSession` call, its own role check, and its own rate limit consideration. This creates inconsistent protection surfaces and makes ceremony gates difficult to enforce systematically.

### Desired Outcome

A layered middleware stack that:
1. Verifies identity (session or service token)
2. Checks minimum role
3. Validates ceremony access gates
4. Enforces rate limits per user tier
5. Monitors for extraction signals
6. Writes audit entries for significant access events

### Advancing Pattern

```
Request arrives
  → Middleware layer 1: Identity (authenticate)
  → Middleware layer 2: Authorization (role + ceremony gate)
  → Middleware layer 3: Rate limiting (per-user tier)
  → Middleware layer 4: Extraction monitoring (pattern detection)
  → Route handler executes
  → Response returns
```

---

## 🧱 Middleware Chain

### Layer 1: Identity Verification

**Route categories** and their identity requirements:

| Route Pattern | Identity Requirement |
|---------------|---------------------|
| `/` (landing) | None |
| `/auth/*` | None (auth routes handle their own flow) |
| `/community/*` | Valid JWT session OR valid API Bearer token |
| `/api/community/*` | Valid JWT session OR valid API Bearer token |
| `/admin/*` | Valid JWT session with `community_admin` or `platform_keeper` role |
| `/api/admin/*` | Valid JWT session with `community_admin` or `platform_keeper` role |

**Session check (Next.js middleware)**:

```typescript
// middleware.ts
import { withAuth } from 'next-auth/middleware'
import { NextResponse } from 'next/server'

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token
    const pathname = req.nextUrl.pathname

    // Admin route guard
    if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) {
      const role = token?.role as string
      if (!['community_admin', 'platform_keeper'].includes(role)) {
        return NextResponse.redirect(new URL('/community?reason=insufficient_role', req.url))
      }
    }

    // Ceremony gate check (for specific routes)
    if (pathname.startsWith('/community/circles') && pathname.includes('/ceremony')) {
      const access = token?.ceremony_access as string[] ?? []
      if (!access.includes('pde_facilitation') && !access.includes('full_wheel')) {
        return NextResponse.redirect(new URL('/community?reason=ceremony_access', req.url))
      }
    }

    return NextResponse.next()
  },
  {
    callbacks: {
      authorized: ({ token }) => !!token,
    },
  }
)

export const config = {
  matcher: ['/community/:path*', '/admin/:path*', '/api/community/:path*', '/api/admin/:path*'],
}
```

---

### Layer 2: API Token Authentication (Service Accounts)

Agent sessions and external integrations may authenticate via API Bearer tokens instead of session cookies.

**Token validation (API route helper)**:

```typescript
// lib/auth/api-token.ts

export async function validateApiToken(
  request: Request
): Promise<MiadiTokenPrincipal | null> {
  const auth = request.headers.get('Authorization')
  if (!auth?.startsWith('Bearer ')) return null

  const rawToken = auth.slice(7)
  // 1. Hash the raw token → look up in token store
  // 2. Verify: is_active, not expired, not revoked
  // 3. Record last_used timestamp
  // 4. Write audit entry: {action: 'api_token_used', token_id, endpoint: request.url}
  // 5. Return principal with role, kinship_level, ceremony_access, agent_role
  return principal
}

interface MiadiTokenPrincipal {
  token_id: string
  user_id: string               // Issuing user
  role: UserRole
  kinship_level: KinshipLevel
  ceremony_access: CeremonyAccess[]
  agent_role: AgentRole         // Always 'agent_ai' for service tokens
}
```

**Token lifecycle**:

| Action | Actor | Endpoint |
|--------|-------|---------|
| Issue token | `platform_keeper` | `POST /api/admin/api-tokens` |
| List tokens | `platform_keeper` | `GET /api/admin/api-tokens` |
| Revoke token | `platform_keeper` | `DELETE /api/admin/api-tokens/[id]` |
| Rotate token | `platform_keeper` | `POST /api/admin/api-tokens/[id]/rotate` |

**Token storage**: Hash of raw token value stored (never the raw token). The raw token is shown **once** at creation time. If lost, it must be revoked and a new token issued.

---

### Layer 3: Role-Based Access Control (Route Helpers)

```typescript
// lib/auth/route-guards.ts

/**
 * Use in API route handlers to gate on minimum role.
 * Returns principal (session user or token principal) or throws 403.
 */
export async function requireSessionWithRole(
  request: Request,
  minRole: UserRole,
): Promise<MiadiPrincipal> {
  // 1. Try API token first (for agent sessions)
  const tokenPrincipal = await validateApiToken(request)
  if (tokenPrincipal) {
    if (ROLE_LEVELS[tokenPrincipal.role] < ROLE_LEVELS[minRole]) {
      throw new Response('Forbidden', { status: 403 })
    }
    return tokenPrincipal
  }

  // 2. Try NextAuth session
  const session = await getServerSession(authConfig)
  if (!session?.user) {
    throw new Response('Unauthorized', { status: 401 })
  }
  if (ROLE_LEVELS[session.user.role] < ROLE_LEVELS[minRole]) {
    throw new Response('Forbidden', { status: 403 })
  }
  return session.user
}

/**
 * Ceremony gate check — requires specific ceremony_access value.
 */
export function requireCeremonyAccess(
  principal: MiadiPrincipal,
  gate: CeremonyAccess
): void {
  const hasAccess = principal.ceremony_access.includes(gate) ||
                    principal.ceremony_access.includes('full_wheel')
  if (!hasAccess) {
    throw new Response(`Ceremony gate required: ${gate}`, { status: 403 })
  }
}
```

---

### Layer 4: Rate Limiting

Rate limits are **per-user, per-endpoint-family**, not per-IP (Miadi is not a public API).

| User Tier | Community read endpoints | Community write endpoints | Admin endpoints |
|-----------|------------------------|--------------------------|-----------------|
| `community_guest` | 60/min | 5/min | N/A |
| `community_member` | 120/min | 30/min | N/A |
| `circle_facilitator` | 200/min | 60/min | N/A |
| `community_admin` | 300/min | 120/min | 60/min |
| `platform_keeper` | Unlimited | Unlimited | Unlimited |
| `agent_ai` (service token) | 500/min | 200/min | 100/min (if keeper-issued) |

**Rate limit exceeded**: `429 Too Many Requests` with header `Retry-After: <seconds>`. Event logged to audit: `{category: 'system', action: 'rate_limit_exceeded', actor_id, endpoint}`.

**Implementation note**: Redis sorted sets provide an O(log N) sliding window counter per user+endpoint family.

---

### Layer 5: Anti-Extraction Monitoring

Extraction monitoring operates **asynchronously** — it does not add latency to the request. An extraction event increments a counter and triggers an alert when thresholds are crossed.

**Extraction signals**:

| Signal | Detection Mechanism | Threshold | Response |
|--------|---------------------|-----------|----------|
| Passive bulk read | > 30 story fetches/5min with 0 witness events | Sustained > 2 sessions | Gentle prompt on next community page load |
| Automated witnessing | Witness record created < `WITNESSING_MIN_DWELL_SECONDS` after story fetch | 3+ occurrences | Witness record silently rejected; audit logged |
| Bulk circle scraping | > 50 circle detail requests/min | Single occurrence | 429 rate limit + extraction alert audit entry |
| Zero contribution ratio | Member consumes from circles but has 0 contributions in 30 days | 30-day rolling | Circle facilitator notified (not the member); no automated action |

**All signals are awareness tools, not punishments.** No content is automatically removed. No member is automatically banned. A human administrator reviews extraction alerts in the Admin Panel.

---

## 🔑 API Token Specification

```typescript
interface ApiToken {
  id: string                    // Public token identifier
  token_hash: string            // bcrypt hash of raw token value (never stored in plaintext)
  name: string                  // Human-readable name: e.g., "Miadi Agent Production"
  issued_by: string             // platform_keeper user ID
  user_id: string               // The user account this token impersonates
  role: UserRole                // Max role: cannot exceed issuing keeper's role
  ceremony_access: CeremonyAccess[]
  agent_role: AgentRole         // Always 'agent_ai'

  is_active: boolean
  last_used_at?: string
  expires_at?: string           // Optional; null = non-expiring (requires manual rotation)
  revoked_at?: string
  revocation_reason?: string

  created_at: string
}
```

**Token format**: 40-character random alphanumeric string prefixed with `mdk_` (Miadi Kinship token). Example: `mdk_x7kP2mQvNbTr9cWzHjL4fY8sAeRdUo1GnCp`.

---

## 🛡️ Security Headers

All Miadi community routes include:

```typescript
// next.config.ts security headers
headers: [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-XSS-Protection', value: '1; mode=block' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
]
```

**CSRF**: NextAuth handles CSRF protection for session-based routes. API token routes are stateless and CSRF-exempt by design.

---

## Implementation Evaluation Criterion

> *If another LLM read this spec, could they implement a security middleware stack that is ceremony-aware, agent-inclusive, and that treats rate limiting and extraction monitoring as relational care rather than technical enforcement?*

This spec succeeds when a rejected request receives a meaningful error message that reflects Miadi's values — not a generic HTTP status code — and when every significant security event is traceable in the audit log.

---

🌸 *Security in Miadi is not about keeping people out — it is about keeping the container sacred. Every gate is a threshold, not a wall, and every threshold is there to protect what is held inside.*
