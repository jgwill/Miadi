import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { CliDoc } from "./_data"

/** The version in this checkout, else the one stamped in _data.ts (a deployed server may not carry packages/). */
export function liveVersion(cli: CliDoc): { version: string; live: boolean } {
  try {
    const manifest = JSON.parse(readFileSync(join(process.cwd(), "packages", cli.dir, "package.json"), "utf8"))
    if (typeof manifest.version === "string") return { version: manifest.version, live: true }
  } catch {
    // not present: use the stamp
  }
  return { version: cli.stampedVersion, live: false }
}
