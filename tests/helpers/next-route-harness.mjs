/**
 * next-route-harness — lets `node --experimental-transform-types --test` import
 * Next.js app-route handlers (route.ts files under app/api/) directly, without
 * a bundler.
 *
 * Why it exists: route files use tsconfig's `@/` alias and extensionless
 * bundler-style imports, which plain node ESM resolution refuses. This harness
 * registers a synchronous resolve hook (node:module.registerHooks, Node >= 22.15)
 * that:
 *
 *   1. maps `@/…` to the repo root and probes .ts/.tsx/.js/index.* candidates;
 *   2. probes the same candidates for extensionless relative imports;
 *   3. retries bare specifiers with a `.js` suffix (e.g. "next/server");
 *   4. substitutes STUB modules for dependencies a route test must not drag in
 *      (e.g. `@/lib/tracer` uses CJS `require` inside an ESM-detected file and
 *      cannot load under node ESM; `@/lib/stc/steering` pulls a chain with a
 *      non-`import type` type import that fails at runtime under type stripping).
 *
 * Usage — register BEFORE importing any route module, then import dynamically:
 *
 *   import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"
 *   registerRouteTestHooks({ stubs: { "@/lib/tracer": "tracer.mjs" } })
 *   const route = await importRoute("app/api/tide/steer/route.ts")
 *
 * Stub values are file names inside tests/helpers/stubs/. `aliases` maps a specifier to a real
 * repo-relative file, for a package the app reaches through tsconfig `paths` and not node_modules.
 *
 * Written for jgwill/Miadi#607 (security findings 1 and 2) so the 400/401
 * behaviors are proven against the real handlers rather than a re-statement of
 * them.
 */

import { registerHooks } from "node:module"
import { pathToFileURL, fileURLToPath } from "node:url"
import fs from "node:fs"
import path from "node:path"

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const STUBS_DIR = path.join(REPO_ROOT, "tests/helpers/stubs")

const CANDIDATE_SUFFIXES = [
  "", ".ts", ".tsx", ".js", ".mjs", ".cjs",
  "/index.ts", "/index.tsx", "/index.js",
]

function probe(absBase) {
  for (const suffix of CANDIDATE_SUFFIXES) {
    const candidate = absBase + suffix
    try {
      if (fs.statSync(candidate).isFile()) return candidate
    } catch {
      /* keep probing */
    }
  }
  return null
}

let registered = false

export function registerRouteTestHooks({ stubs = {}, aliases = {} } = {}) {
  if (registered) throw new Error("registerRouteTestHooks: already registered in this process")
  registered = true

  const stubUrls = new Map(
    Object.entries(stubs).map(([specifier, stubFile]) => {
      const abs = path.join(STUBS_DIR, stubFile)
      if (!fs.existsSync(abs)) throw new Error(`stub file missing: ${abs}`)
      return [specifier, pathToFileURL(abs).href]
    }),
  )
  for (const [specifier, file] of Object.entries(aliases)) stubUrls.set(specifier, pathToFileURL(path.join(REPO_ROOT, file)).href)

  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (stubUrls.has(specifier)) {
        return { url: stubUrls.get(specifier), shortCircuit: true }
      }

      let absBase = null
      if (specifier.startsWith("@/")) {
        absBase = path.join(REPO_ROOT, specifier.slice(2))
      } else if (
        (specifier.startsWith("./") || specifier.startsWith("../")) &&
        context.parentURL?.startsWith("file://")
      ) {
        absBase = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier)
      }
      if (absBase !== null) {
        const found = probe(absBase)
        if (found !== null) {
          return { url: pathToFileURL(found).href, shortCircuit: true }
        }
      }

      try {
        return nextResolve(specifier, context)
      } catch (err) {
        // Bundler-style bare specifiers without an extension ("next/server").
        if (err?.code === "ERR_MODULE_NOT_FOUND" && !specifier.startsWith("node:")) {
          return nextResolve(specifier + ".js", context)
        }
        throw err
      }
    },
  })
}

/** Dynamic-import a repo-relative module through the registered hooks. */
export function importRoute(repoRelativePath) {
  return import(pathToFileURL(path.join(REPO_ROOT, repoRelativePath)).href)
}
