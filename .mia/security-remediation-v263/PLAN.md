# Security Remediation Plan - Issue #263

This document outlines the phased approach to resolving the security vulnerabilities identified in the audit dated 2026-04-29.

## Overview
The remediation is divided into three logical phases to ensure structural integrity and prevent regression.

- **Phase 1: Exploration** (Discovery & Mapping)
- **Phase 2: Implementation** (Fixes & Hardening)
- **Phase 3: Validation** (Testing & Verification)

## Phase 1: Exploration
Focuses on mapping the current state and identifying precise implementation requirements without modifying code.

1. **Mission 1: Auth Infrastructure Survey** - Analyze `middleware.ts` and existing token helpers.
2. **Mission 2: Endpoint Inventory** - Audit all 50+ routes for risk and exposure.
3. **Mission 3: Redis Data Flow Mapping** - Map ownership patterns for sessions and memory.
4. **Mission 4: Shell Command Audit** - Identify all `execSync`/`spawn` calls for command injection.

## Phase 2: Implementation
Executes the security fixes in dependency order, starting with the central authentication layer.

1. **Mission 5: Central Auth Layer** - Implement the primary API gateway.
2. **Mission 6: Agent Lockdown** - Secure Claude agent execution routes.
3. **Mission 7: File Operations Security** - Fix path traversal and shell injection in STC/JSONL.
4. **Mission 8: SSRF/Proxy Protection** - Implement allowlisting for Flowise proxies.
5. **Mission 9: Redis Ownership** - Bind data to authenticated principals.
6. **Mission 10: Webhook/SMS Security** - Implement signature verification (HMAC).
7. **Mission 11: Rate Limiting** - Enforce quotas for AI and media generation.
8. **Mission 12: MCP Server Auth** - Secure the standalone MCP HTTP server.
9. **Mission 13: A2A & PR Review Security** - Prevent agent impersonation and PR state tampering.
10. **Mission 14: Config & Article Protection** - Secure mutation endpoints for personas and articles.

## Phase 3: Validation
Final verification of the security posture.

1. **Mission 15: Security Test Suite** - Comprehensive regression testing.
2. **Mission 16: Final Review & Handoff** - Final audit and merge readiness.

---
**Status**: Draft  
**Reference**: jgwill/Miadi#263
