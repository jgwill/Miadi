import { requireApiAccess } from "@/lib/api-access"
import { NextRequest, NextResponse } from "next/server"
import { execFile } from "node:child_process"
import { accessSync, constants } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"
import { getHerdrInventory } from "@miadi/tide"

export const dynamic = "force-dynamic"

const pExecFile = promisify(execFile)

/**
 * WHY THIS ROUTE RESOLVES THE BINARY ITSELF.
 *
 * `@miadi/tide` resolves herdr as `TIDE_HERDR_BIN` → `herdr` on `PATH`. The
 * service unit (`~/.config/systemd/user/miadi-server.service`) pins a
 * deliberately narrow `PATH` that excludes `~/.local/bin`, so the PATH leg
 * always missed and every herdr route answered
 * `spawn herdr ENOENT` — while herdr itself was alive and answering.
 *
 * Broadening that `PATH` is FORBIDDEN, not merely discouraged: it is the same
 * one-line change that arms bare-`spawn` process routes (`rispecs/stc-delegation/SPEC.md`
 * §S5, and the brief for `jgwill/Miadi#564`). So resolution here never consults
 * `PATH` at all — it checks absolute, executable candidates only.
 *
 * Candidates are `$HOME`-relative rather than hard-coded because herdr binds a
 * `0600` per-user unix socket (`~/.config/herdr/herdr.sock`, verified
 * `srw------- mia mia`; `jgi` owns a separate one). The binary under the
 * serving user's `$HOME` is the one that can reach the herd that user owns, so
 * `$HOME`-relative resolution stays correct if the service ever runs as someone
 * else — which a pinned socket path or a pinned `/home/<name>` would not.
 *
 * `TIDE_HERDR_BIN` still wins when set; setting it on the unit remains the
 * durable deployment fix, and makes this fallback inert.
 */
function herdrBinCandidates(): string[] {
  const explicit = process.env.TIDE_HERDR_BIN?.trim()
  if (explicit) return [explicit]
  const home = process.env.HOME?.trim() || homedir()
  return [join(home, ".local", "bin", "herdr"), "/usr/local/bin/herdr", "/usr/bin/herdr"]
}

/**
 * First candidate that exists AND is executable, or null with the list tried.
 * There is intentionally no bare-`"herdr"` last resort: falling back to `PATH`
 * is what produced the opaque ENOENT this route used to report as if it were
 * news about the herd.
 */
function resolveHerdrBin(): { bin: string; tried: string[] } | { bin: null; tried: string[] } {
  const tried = herdrBinCandidates()
  for (const candidate of tried) {
    try {
      accessSync(candidate, constants.X_OK)
      return { bin: candidate, tried }
    } catch {
      // not this one — keep looking
    }
  }
  return { bin: null, tried }
}

/**
 * Inject the resolved absolute binary through `@miadi/tide`'s documented runner
 * seam (`HerdrRunOptions.runner`), so no package internals change. The
 * `executable` the package computed is ignored on purpose: our resolution is a
 * superset of its own (it honours `TIDE_HERDR_BIN` first, exactly as the
 * package does, then adds absolute candidates where the package would fall back
 * to `PATH`).
 */
function runnerForBin(bin: string) {
  return async (_packageResolvedExecutable: string, args: readonly string[]) => {
    const { stdout, stderr } = await pExecFile(bin, args as string[], {
      timeout: 10_000,
      maxBuffer: 8 * 1024 * 1024,
    })
    return { stdout, stderr }
  }
}

/**
 * herdr inventory snapshot for the cockpit — workspaces + panes (tabs with
 * `?tabs=1`).
 *
 * TWO FAILURE MODES, DELIBERATELY DISTINGUISHED. `runtime/tide-runtime/foundations/README.md`
 * requires this surface to "project runtime/file-system truth rather than
 * invent UI-only state", and one 200 covering both modes broke that by making a
 * blind portal look like a quiet herd:
 *
 *   - `503` + `reason: "herdr_binary_unresolved"` — the portal cannot even
 *     look. This is OUR misconfiguration, never a fact about the herd, and it
 *     is the mode that used to masquerade as healthy.
 *   - `200` + `reason: "herdr_unreachable"` — we looked and herdr is not
 *     answering. A genuine, expected state (no herdr on this host); the UI
 *     simply hides the section.
 *
 * `available` is preserved in every response — `app/tide/page.tsx` reads it,
 * and it parses the body without checking `res.ok`, so the 503 renders exactly
 * as the old 200 did. Nothing is ever synthesized: no herd shape is returned
 * unless herdr itself produced it.
 *
 * Diagnostic paths go to the SERVER LOG, not the body: this route is
 * unauthenticated and publicly tunnelled, so the body stays free of filesystem
 * detail it does not already have to carry.
 */
export async function GET(req: NextRequest) {
  const denied = await requireApiAccess(req);
  if (denied) return denied;
  const resolved = resolveHerdrBin()
  if (!resolved.bin) {
    console.error(
      `[api/tide/herdr] herdr binary unresolved; tried: ${resolved.tried.join(", ")}. ` +
        `Set TIDE_HERDR_BIN on miadi-server.service (do NOT broaden PATH).`,
    )
    return NextResponse.json(
      {
        available: false,
        reason: "herdr_binary_unresolved",
        error:
          "herdr binary not found at any known absolute location; set TIDE_HERDR_BIN on the server (see server log for paths tried)",
      },
      { status: 503 },
    )
  }

  try {
    const inventory = await getHerdrInventory({
      includeTabs: req.nextUrl.searchParams.get("tabs") === "1",
      runner: runnerForBin(resolved.bin),
    })
    return NextResponse.json({ available: true, ...inventory })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "herdr inventory failed"
    return NextResponse.json({ available: false, reason: "herdr_unreachable", error: msg })
  }
}
