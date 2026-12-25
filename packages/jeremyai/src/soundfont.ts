/**
 * Where a `.sf2` is looked for, and in what order.
 *
 * WHERE THIS LIST CAME FROM, because a wrong attribution here would send the
 * next reader to a file that does not contain it: `@miadi/ava8-atelier@0.1.0`
 * does NOT carry a soundfont search list — checked 2026-08-17, its whole
 * surface is register plans, spectral verdicts, modes, the GM drum map,
 * provenance and the consent ledger. The list below is transcribed from
 * `atelier_render.sh`, which is the only place it existed, and this module is
 * its first home in a package. If orpheus-atelier ever grows one, this becomes a
 * re-export and the duplicate dies.
 *
 * The list is a documented FALLBACK SEARCH, not a silent assumption: when
 * nothing is found the refusal prints every path it tried, in order.
 */

import { accessSync, constants } from "node:fs";

import { SoundfontNotFoundError } from "./errors.js";
import { ENV_SOUNDFONT, ENV_SOUNDFONT_LEGACY } from "./render.js";

/**
 * Read so the shell pipeline and this package agree on one bank when both run
 * on the same host. Never written — like the legacy name, it is compatibility.
 */
export const ENV_SOUNDFONT_ATELIER = "ATELIER_SOUNDFONT" as const;

/** In order. `~` is expanded against `HOME` at call time, never at import. */
export const SOUNDFONT_SEARCH: readonly string[] = Object.freeze([
  "/usr/share/sounds/sf2/FluidR3_GM.sf2",
  "/usr/share/sounds/sf2/default-GM.sf2",
  "/usr/share/sounds/sf2/TimGM6mb.sf2",
  "/usr/share/soundfonts/FluidR3_GM.sf2",
  "/usr/share/soundfonts/default.sf2",
  "/usr/local/share/sounds/sf2/FluidR3_GM.sf2",
  "/usr/local/share/soundfonts/FluidR3_GM.sf2",
  "~/.local/share/soundfonts/FluidR3_GM.sf2",
]);

/** The list an actual host would try, with `~` resolved and env names first. */
export function soundfontSearchList(
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  const explicit = [
    env[ENV_SOUNDFONT],
    env[ENV_SOUNDFONT_LEGACY],
    env[ENV_SOUNDFONT_ATELIER],
  ].filter((value): value is string => typeof value === "string" && value.length > 0);
  const home = env["HOME"] ?? "";
  const searched = SOUNDFONT_SEARCH.map((path) =>
    path.startsWith("~/") ? `${home}${path.slice(1)}` : path,
  );
  return [...explicit, ...searched];
}

/**
 * The first readable bank, or a refusal naming every path tried.
 *
 * An explicit path that does not exist is NOT skipped silently — it appears
 * first in the printed list, so "I set the variable and it ignored me" cannot
 * happen without evidence.
 */
export function findSoundfont(env: NodeJS.ProcessEnv = process.env): string {
  const searched = soundfontSearchList(env);
  for (const candidate of searched) {
    try {
      accessSync(candidate, constants.R_OK);
      return candidate;
    } catch {
      continue;
    }
  }
  throw new SoundfontNotFoundError(searched);
}
