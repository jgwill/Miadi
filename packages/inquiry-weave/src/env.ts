/**
 * Root/env/repo resolution for the three identities.
 *
 * Precedence: explicit option (CLI flag) → MIADI_* env → legacy env → default.
 * The uncommitted MIADI_INQUIRY_ROOT draft in binscripts' bash_env_common is
 * honored as-is; INQUIRY_ROOT remains the legacy fallback.
 */

export const DEFAULT_INQUIRY_ROOT = "/src/IAIP/prototypes/artefacts"
export const DEFAULT_CHRONICLE_ROOT = "/srv/miadi/episodes/miadi-chronicle"
export const DEFAULT_INQUIRY_REPO = "miadisabelle/Etuaptmumk-RSM"
export const DEFAULT_MW_URL = "http://192.168.2.30:3940"

export interface WeaveEnvOptions {
  inquiryRoot?: string
  chronicleRoot?: string
  repo?: string
  mwUrl?: string
}

export interface WeaveEnv {
  inquiryRoot: string
  chronicleRoot: string
  repo: string
  mwUrl: string
}

function firstNonEmpty(...values: (string | undefined)[]): string | undefined {
  for (const value of values) {
    if (value !== undefined && value.trim() !== "") return value
  }
  return undefined
}

export function resolveEnv(
  options: WeaveEnvOptions = {},
  env: NodeJS.ProcessEnv = process.env,
): WeaveEnv {
  return {
    inquiryRoot:
      firstNonEmpty(options.inquiryRoot, env.MIADI_INQUIRY_ROOT, env.INQUIRY_ROOT) ??
      DEFAULT_INQUIRY_ROOT,
    chronicleRoot:
      firstNonEmpty(options.chronicleRoot, env.MIADI_CHRONICLE_ROOT) ?? DEFAULT_CHRONICLE_ROOT,
    repo: firstNonEmpty(options.repo, env.MIADI_INQUIRY_REPO) ?? DEFAULT_INQUIRY_REPO,
    mwUrl: firstNonEmpty(options.mwUrl, env.MW_API_URL) ?? DEFAULT_MW_URL,
  }
}
