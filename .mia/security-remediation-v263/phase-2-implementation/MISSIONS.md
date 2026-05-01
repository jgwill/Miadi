# Phase 2: Implementation - Missions

This phase is where the structural changes occur. Each mission builds upon the previous ones.

## Mission 5: Central Auth Layer
- **Goal**: Establish a "fail-closed" gateway for all API traffic.
- **Action**: Update `middleware.ts` to protect `/api/*` by default with a central allowlist for public routes.
- **Action**: Implement a unified `validateAuth` helper.

## Mission 6: Agent Lockdown
- **Goal**: Prevent anonymous server-side agent execution.
- **Action**: Protect `/api/agent/execute` with strong Auth.
- **Action**: Sanitize `allowedTools` against a server-side allowlist.

## Mission 7: File Operations Security
- **Goal**: Neutralize path traversal and shell injection in file-handling routes.
- **Action**: Implement canonical path validation in STC routes.
- **Action**: Replace string-based shell execution with argument arrays.

## Mission 8: SSRF/Proxy Protection
- **Goal**: Prevent the application from being used as an open proxy.
- **Action**: Implement a host allowlist for Flowise/chatbot registrations.
- **Action**: Block internal/metadata IP ranges in proxy routes.

## Mission 9: Redis Ownership
- **Goal**: Ensure users can only access their own data.
- **Action**: Hash/bind session and memory IDs to authenticated principals.
- **Action**: Implement ownership checks in all data read/write routes.

## Mission 10: Webhook/SMS Security
- **Goal**: Verify the authenticity of external events.
- **Action**: Implement HMAC verification for GitHub and SMS provider webhooks.
- **Action**: Redact sensitive data (phone numbers, full payloads) from logs.

## Mission 11: Rate Limiting
- **Goal**: Protect expensive resources (AI, TTS) from abuse.
- **Action**: Implement per-user/per-token quotas.
- **Action**: Add global concurrency limits for heavy background processes.

## Mission 12: MCP Server Auth
- **Goal**: Secure the standalone MCP bridge.
- **Action**: Add bearer token validation to the MCP HTTP server endpoints.

## Mission 13: A2A & PR Review Security
- **Goal**: Prevent impersonation in agent-to-agent communication.
- **Action**: Implement signed message payloads for A2A and PR feedback.

## Mission 14: Config & Article Protection
- **Goal**: Secure sensitive configurations and public content.
- **Action**: Add admin-only guards to persona, mode, and article mutation routes.
