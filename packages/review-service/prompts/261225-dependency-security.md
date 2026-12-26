# Refresh Miadi Review dependencies and verify the fixes

Please implement a dependency security update in the **Miadi Review v0 project**. Keep review data, UI, authentication, API contracts and workflows unchanged. Return the updated project and a short verification report.

On December 25, 2026, GitHub reported 15 open alerts against the review service lockfile in the Miadi export. Two were critical, five high, seven moderate and one low. The v0 project may have moved on since that export. Start with its current files and verify what still applies.

## Update the project

1. In the review service project root, record the Node and pnpm versions. Run `pnpm audit --prod` and `pnpm audit` for a baseline. Use `pnpm why <package>` to identify the parent of each affected version. Separate production dependencies from development tools.
2. Check `cross-spawn` and the Vite/Vitest toolchain first. Then check `minimatch`, `parse5`, `zod`, `@hono/node-server`, `hono`, `postcss-selector-parser` and both `semver` lines. Check every resolved copy against current advisories. An existing override or a patched direct dependency can still leave an older transitive copy.
3. Apply the smallest compatible updates that address the advisories. Prefer upgrading the parent package. If necessary, narrow an override in `pnpm-workspace.yaml` to the affected range. Preserve release-age settings and unrelated overrides. Keep Zod 3 consumers on a compatible API and check Vite against Vitest. Avoid blanket major upgrades or ignored advisories.
4. Preserve the project's Next.js patch. The export used `patchedDependencies` with `patches/next@16.4.6.patch`. If Next.js must change, check whether the patch is still needed, carry it forward if necessary and verify its behavior. Regenerate `pnpm-lock.yaml` with pnpm and include it with the corresponding manifest and workspace changes.

## Verify and report

From a clean checkout of the updated project, run each command and record its result.

```sh
pnpm install --frozen-lockfile
pnpm audit --prod
pnpm audit
pnpm test
pnpm build
```

Use synthetic data in an isolated test environment. Open the review list, create a Markdown review, edit it and confirm both versions remain readable. Check a YouTube review with a transcript and the typed screenwalk workflow. Confirm unauthenticated writes still fail where authentication is required.

Include `V0-REPORT-261225.md` with the changed files, old and new resolved versions, before and after audit counts by severity and scope, and test and build results. For each unresolved alert, name the blocking dependency and the next compatible fix. Mark unavailable checks as unverified. Omit credentials and private review content.

Miadi tracking references include jgwill/Miadi#1435, #982 and #666.
