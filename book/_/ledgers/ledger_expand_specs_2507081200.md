# Ledger: Expand Specs & Future Work (25-07-08 12:00)

## Intention
Record the resolution of the build blocking `fs/promises` issue and outline next steps to broaden API specs, code structure, tests, and documentation.

## Current State (before this iteration)
- Build failed due to `fs/promises` module resolution in Next.js client bundles.
- Dynamic imports scattered across server/client mixed code.
- OpenAPI/YAML specs partially cover system; several new routes unspeced.

## Actions Performed
1. Replaced all `fs/promises` imports with `await import('fs')` promises destructuring in server-only modules.
2. Added webpack fallback (`fs: false`) in `next.config.mjs` to silence browser bundle warnings.
3. Verified `npm run build` passes with no warnings.
4. Created TODO list for upcoming improvements.

## Next Steps
- [ ] Expand OpenAPI spec to cover all current API endpoints.
- [ ] Move server-only utilities (`capability-resolver`, `session-manager`, etc.) to `/lib/server` and adjust imports.
- [ ] Add jest tests for capability resolution and session persona/mode switching.
- [ ] Update docs explaining new webpack config and server/client separation.
- [ ] Address bundle optimisation target (<90 kB first load JS).

## Outcome (to be filled at completion)
TBD
