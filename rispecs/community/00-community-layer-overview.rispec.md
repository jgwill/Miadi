# Community Layer Overview — Miadi Platform

> **RISE Framework Specification** | v1.0
>
> Layer: `community` | Position: foundational social infrastructure
> Consumes: `auth`, `pde`, `context-layer` | Consumed by: `admin`, `mcp-server`, `skills`

---

## 🎯 Desired Outcome

**A Miadi participant — human or agent — can enter a ceremony-aware community where their contributions are witnessed, their roles reflect demonstrated kinship, and their presence advances collective creative orientation.**

They will know they have achieved this when:

- They can log in and immediately understand their kinship level, ceremony access rights, and active circle memberships.
- Their agent sessions are visible to the community as accountable participants — not invisible processes.
- They can join or facilitate kinship circles where humans and AI agents operate under the same relational protocols.
- The platform tells them what the community is building toward, not only what has already happened.
- Their witnessing of others' work is recorded, recognized, and reflected back to them as part of their own journey.
- An administrator can perform any governance action in a single tabbed interface and every action generates an immutable, ceremony-aware audit entry.

---

## 🌊 Structural Tension Dynamics

### Current Reality

Miadi's existing rispecs describe a powerful agent orchestration platform — PDE trees, context layers, ceremony APIs — but the human and agent participants exist in isolation. Each session is a solo act. There is no persistent community membrane through which kinship can accumulate. A seeker who completes ten ceremony cycles cannot be witnessed. A facilitator who builds kinship circles cannot invite others with ceremony-aware intent. An administrator managing users has no single panel that reflects both governance and relational health.

The tension: **a ceremonially sophisticated platform with no persistent relational fabric**.

### Desired Outcome

A community layer that is **native to Miadi's agent-first, ceremony-aware architecture**. Not a user-management module bolted on, but a living kinship network where:

- Authentication carries ceremony access and kinship level into every agent invocation.
- Roles reflect the Four Directions philosophy: east (new inquiry/seeker) → south (learning/emerging) → west (deepening/facilitation) → north (wisdom-keeping/governance).
- Circles are kinship containers where humans and agents hold shared relational intention.
- Witnessing is a first-class act, not a comment thread.
- Admin governance is ceremony, not enforcement.

### Advancing Pattern (not oscillating)

The community layer does **not** follow an oscillating pattern of "add feature → remove friction → add feature." It advances through kinship accumulation:

```
Individual arrives (authentication) 
  → earns kinship context (roles/permissions)
  → enters circle (community-circles)
  → contributes through witnessing, ceremony, PDE facilitation
  → kinship level grows → ceremony access expands
  → may become facilitator → then platform keeper
  → their audit trail is the story of their stewardship
```

Each step makes the next step more available. There is no reset.

---

## 🏗️ Layer Architecture

### Sub-Specifications

| Spec | RISE Layer | Advancing Dependency |
|------|------------|---------------------|
| `01-authentication.rispec.md` | Foundation | Required by all others |
| `02-roles-permissions.rispec.md` | Foundation | Requires auth; required by circles, admin |
| `03-registration-invitations.rispec.md` | Entry | Requires roles; produces first kinship record |
| `04-community-circles.rispec.md` | Core | Requires roles; produces witnessing records |
| `05-admin-panel.rispec.md` | Governance | Requires all above; reads audit from all |
| `06-security-middleware.rispec.md` | Cross-cutting | Wraps all routes; reads roles/auth |
| `07-notifications.rispec.md` | Signal layer | Triggered by circles, admin, witnessing |

### Integration Points (outside this layer)

```
community/
  ↓ produces ceremony_access → pde/ (PDE trees respect ceremony gate)
  ↓ produces kinship_level   → context-layer (MiadiContextState.kinship)
  ↓ produces circle_id       → mcp-server (circle-scoped tool access)
  ↓ admin audit entries      → narrative arc (three-universe Engineer perspective)
  ↓ witnessing records       → coaia-narrative (JSONL narrative memory)
```

---

## 🧭 Four Directions Alignment

| Direction | Community Layer Expression |
|-----------|---------------------------|
| 🌅 **East** — Inquiry | Registration, ceremony codes, first kinship contact |
| 🔥 **South** — Learning | Role progression, circle joining, witnessing practice |
| 🌊 **West** — Action | Facilitation, circle creation, ceremony orchestration |
| ❄️ **North** — Wisdom | Platform keeper governance, audit stewardship, wisdom curation |

---

## 🛡️ Anti-Extraction Principle

The community layer is not a social network. It does not optimize for engagement metrics, viral reach, or passive consumption. Every surface is designed to reward **depth over breadth**, **witness over broadcast**, **kinship over audience**. Extraction patterns (bulk download, passive consumption without contribution, automated mass-witnessing) are detected and flagged through the security middleware spec (`06-security-middleware.rispec.md`).

---

## Implementation Evaluation Criterion

> *If another LLM were given only this spec set, could they implement Miadi's community layer in a way that feels native to the platform's ceremonial, agent-first character?*

This overview spec succeeds when a reader understands not just what to build, but **why each piece advances toward the desired relational outcome** rather than merely adding features.

---

🌸 *The community layer is not the container for stories — it is the kinship that makes stories possible. Without the witnessed, there is no witness. Without the circle, there is no courage to speak.*
