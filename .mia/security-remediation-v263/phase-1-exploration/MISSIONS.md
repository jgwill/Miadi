# Phase 1: Exploration - Missions

This phase is dedicated to observation and mapping. No production code changes should be made during these missions.

## Mission 1: Auth Infrastructure Survey
- **Goal**: Understand the current "path of least resistance" for authentication.
- **Tasks**:
    - Audit `middleware.ts` for current route exclusion patterns.
    - Locate all `lib/` helpers related to token validation (e.g., `lib/auth-utils.ts`, `lib/client-auth.ts`).
    - Identify where `NEXT_PUBLIC_ITERAX_TOKEN` is used and its scope.
- **Outcome**: A technical design for the new central Auth Layer.

## Mission 2: Endpoint Inventory
- **Goal**: Create a master list of all API routes and their current security posture.
- **Tasks**:
    - Scan `app/api/` for all `route.ts` files.
    - Classify each route: Public, Admin, Agent, Webhook.
    - Document current auth mechanism (or lack thereof) for each.
- **Outcome**: A spreadsheet or markdown table mapping routes to required auth levels.

## Mission 3: Redis Data Flow Mapping
- **Goal**: Identify how data ownership is currently (not) enforced.
- **Tasks**:
    - Trace session creation in `app/api/session/start`.
    - Trace memory storage in `app/api/memory/spiral`.
    - Audit how session IDs are used to retrieve content (`app/api/session/content`).
- **Outcome**: A plan for binding Redis keys to authenticated users/principals.

## Mission 4: Shell Command Audit
- **Goal**: Locate all points where the shell is invoked.
- **Tasks**:
    - Grep for `execSync`, `spawn`, `exec` across the codebase.
    - Analyze parameters passed to these calls for external input (URLs, paths, commit messages).
    - Specifically audit `scripts/rag/flowise-query.sh` and `lib/stc/chart-manager.ts`.
- **Outcome**: A list of targets for migration to argument-array process execution.
