# Community Layer — Miadi Platform

> **RISE Framework Specification Set** | v1.0
>
> The community layer weaves isolated agents and human participants into a
> kinship-accountable network where ceremony, story, and relational governance
> advance together — not as a feature set, but as living infrastructure.

---

## What This Layer Enables

A Miadi community member can:

- **Authenticate** with agent-aware, ceremony-gated credentials that carry their kinship level, ceremony access rights, and agent role into every interaction.
- **Belong** through role progression that reflects demonstrated relational contribution, not timer-based promotion.
- **Gather** in kinship circles where humans and AI agents hold shared intention and mutual accountability.
- **Witness** — and be witnessed — through presence-first protocols that prevent extraction and reward depth.
- **Govern** through transparent admin tooling that treats moderation as relational ceremony, not enforcement.
- **Stay informed** through notifications that respect sacred-space modes and direction-themed context.

---

## Specification Files

| File | Description |
|------|-------------|
| [`00-community-layer-overview.rispec.md`](./00-community-layer-overview.rispec.md) | RISE overview: desired outcome, structural tension, advancing pattern, layer architecture |
| [`01-authentication.rispec.md`](./01-authentication.rispec.md) | NextAuth.js v4 auth with Miadi-specific JWT fields: `agent_role`, `ceremony_access`, `kinship_level` |
| [`02-roles-permissions.rispec.md`](./02-roles-permissions.rispec.md) | Role hierarchy, permission matrix, role elevation ceremony for Miadi-native roles |
| [`03-registration-invitations.rispec.md`](./03-registration-invitations.rispec.md) | Ceremony code invitations, self-registration, admin-granted access, expiry rules |
| [`04-community-circles.rispec.md`](./04-community-circles.rispec.md) | Kinship circles: creation, joining, facilitation, witnessing, health metrics, anti-extraction |
| [`05-admin-panel.rispec.md`](./05-admin-panel.rispec.md) | Tabbed admin interface: Users, Circles, Invitations, Audit, Config, Analytics |
| [`06-security-middleware.rispec.md`](./06-security-middleware.rispec.md) | Route protection, role-based middleware, API tokens, rate limiting, anti-extraction monitoring |
| [`07-notifications.rispec.md`](./07-notifications.rispec.md) | Event-driven notification system with in-app delivery and direction-aware preferences |
| [`08-person-profile.rispec.md`](./08-person-profile.rispec.md) | A person's page: who they are as they chose to say, the circles and ceremonies two people share, what passed between them, no counts (first version built, jgwill/Miadi#1061) |
| [`09-agents-of-a-person.rispec.md`](./09-agents-of-a-person.rispec.md) | A person's agents: the agents they gave rise to, answer for, or are served by, with the words that were said; defining an agent, saying a relation, its tokens; a circle's answer to the agents that read it (built on branch `feat/agents-of-a-person-261125`, Episode 580 phase 2) |
| [`10-trust-between-accounts.spec.md`](./10-trust-between-accounts.spec.md) | Trust and witnessing between accounts: the relation one person holds toward another's sessions, the capabilities witness and full trust, the grant (holder, target, capability, scope) and its resolution through W3 and M5a. Design only, jgwill/Miadi#1164 |
| [`KINSHIP.md`](./KINSHIP.md) | Source file lineage map: what influenced what |

---

## Relationship to Miadi's Broader Architecture

The community layer is a **consumer** of Miadi's core systems:

- **PDE (Prompt Decomposition Engine)** — community actions that require decomposition (e.g., facilitating a circle ceremony) can spawn PDE trees. See `rispecs/pde/`.
- **Context Layer** — the `MiadiContextState` shape propagates `ceremonyDirection` and `kinship_level` through agent graph state. See `rispecs/context-layer.spec.md`.
- **MCP Server** — admin and community APIs are exposed as MCP tools. See `rispecs/mcp-server/`.
- **Skills** — the `rise-pde-session-multi-agents` skill and PDE review companion operate within kinship circles. See `rispecs/skills/`.

---

## Reference

- See [`KINSHIP.md`](./KINSHIP.md) for full source lineage.
- See [`/a/src/Miadi/AGENTS.md`](/a/src/Miadi/AGENTS.md) for agent instructions.
- Kinship protocol: [`/a/src/llms/llms-kinship-hub-system.md`](/a/src/llms/llms-kinship-hub-system.md)

---

🌸 *This layer is where individual sparks of intention become a shared fire — not through aggregation, but through relational accountability that holds each voice as necessary to the whole.*
