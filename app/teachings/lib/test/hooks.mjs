// A resolver for running the teachings' server code under `node --test`, outside Next: `@/…` paths resolve into
// the repository, extensionless relative imports find their `.ts`, and the wheel, the identity, the chronicle's
// git door and the episode reader are the in-memory stubs of this folder. Used by stewardship.test.mjs only.
import { existsSync } from "node:fs"
import { dirname, join, resolve as resolvePath } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const ROOT = resolvePath(dirname(fileURLToPath(import.meta.url)), "../../../..")
const HERE = dirname(fileURLToPath(import.meta.url))
const STUBS = {
  "@/lib/wheel": "stub-wheel.mjs",
  "@/lib/identity": "stub-identity.mjs",
  "@/app/chronicle/lib/getManifest": "stub-chronicle.mjs",
  "@miadi/inquiry-weave": "stub-chronicle.mjs",
  "@miadi/episode-vessel": "stub-chronicle.mjs",
}
const TRY = ["", ".ts", ".tsx", "/index.ts", ".js"]

function find(base) {
  for (const suffix of TRY) if (existsSync(base + suffix) && !(suffix === "" && !base.match(/\.[a-z]+$/))) return base + suffix
  return null
}

export async function resolve(specifier, context, next) {
  if (STUBS[specifier]) return { url: pathToFileURL(join(HERE, STUBS[specifier])).href, shortCircuit: true }
  if (specifier.startsWith("@/")) {
    const found = find(join(ROOT, specifier.slice(2)))
    if (found) return { url: pathToFileURL(found).href, shortCircuit: true }
  }
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
    const found = find(resolvePath(dirname(fileURLToPath(context.parentURL)), specifier))
    if (found) return { url: pathToFileURL(found).href, shortCircuit: true }
  }
  return next(specifier, context)
}
