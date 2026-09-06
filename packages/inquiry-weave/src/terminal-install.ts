/**
 * Install the terminal handler for `miadi-chronicle:` references.
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC-TERMINAL.md §3.
 *
 * Two files, shipped as embedded strings so `dist/` is self-contained — the
 * same shape `installSkill` uses. Hand-writing them into a home directory is
 * how a working setup becomes unreproducible on the next machine.
 *
 *   ~/.config/terminator/plugins/miadi_chronicle_url_handler.py
 *   ~/bin/miadi-chronicle-open
 *
 * The plugin makes a bare `miadi-chronicle:311` clickable in ANY output — a
 * git log, a grep hit, an agent's raw text — output that knows nothing about
 * miadi and will never wrap itself in an OSC 8 escape. That is why it lives
 * alongside OSC 8 rather than competing with it: Terminator has two click
 * paths, and only the regex one consults url_handler plugins
 * (`terminal.py` — OSC 8 calls `open_url(prepare=False)` and goes straight to
 * xdg-open, bypassing the plugin API entirely).
 */

import { chmodSync, copyFileSync, lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"
import { resolveMwUrl } from "./env.js"

export class TerminalInstallError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "TerminalInstallError"
  }
}

export const PLUGIN_CLASS = "MiadiChronicleURLHandler"
export const PLUGIN_FILENAME = "miadi_chronicle_url_handler.py"
export const WRAPPER_FILENAME = "miadi-chronicle-open"
export const ENV_DROPIN_FILENAME = "50-miadi-chronicle.conf"

/**
 * The URI regex, in one place.
 *
 * Accepts the rootless canonical form and the legacy `//` form. The character
 * class stops at what ends a URI in running text — RFC 3986 Appendix C's point
 * that a reader cannot tell a sentence's trailing period from part of the
 * address. The callback strips trailing punctuation for the same reason.
 */
export const URI_MATCH_REGEX =
  String.raw`\bmiadi-chronicle:(?://)?[A-Za-z0-9._~/\-]+(?:\?[^\s<>"'` + "`" + String.raw`]*)?(?:#[^\s<>"'` + "`" + String.raw`]*)?`

/**
 * A systemd user environment drop-in — the OS's own answer to "a GUI app
 * cannot see my shell variables".
 *
 * `~/.config/environment.d/*.conf` is read by
 * /usr/lib/systemd/user-environment-generators/30-systemd-environment-d-generator
 * at user-session start, so every GUI process launched by that session
 * inherits it — Terminator included. This machine already uses the pattern
 * (999-node.conf), so it is the local convention, not an invention.
 *
 * It takes effect at the next login. The wrapper still carries its own
 * defaults so a click works before then; the drop-in is what makes those
 * defaults stop being the only copy.
 */
function envDropinSource(env: {
  chronicleRoot: string
  publicBase: string
  internalBase: string
  mwUrl: string
}): string {
  const lines = [
    `# ${ENV_DROPIN_FILENAME} — miadi chronicle environment for GUI sessions.`,
    `#`,
    `# INSTALLED FILE — source of truth:`,
    `#   jgwill/Miadi packages/inquiry-weave/src/terminal-install.ts`,
    `# Reinstall with:  inquiry-weave terminal install --force`,
    `#`,
    `# Read by systemd's user-environment generator at session start, so every`,
    `# GUI process inherits these — a terminal emulator does not get them from`,
    `# your shell rc. Takes effect at the NEXT LOGIN.`,
    `MIADI_CHRONICLE_ROOT=${env.chronicleRoot}`,
  ]
  if (env.publicBase) lines.push(`MIADI_URL_BASE=${env.publicBase}`)
  if (env.internalBase) lines.push(`MIADI_URL_BASE_INTERNAL=${env.internalBase}`)
  // The variable of record first; the legacy name is kept as an alias so
  // anything still reading it on this host keeps working.
  lines.push(`MIADI_CHRONICLE_MW_URL=${env.mwUrl}`)
  lines.push(`MW_API_URL=${env.mwUrl}`)
  return `${lines.join("\n")}\n`
}

function pluginSource(): string {
  return `"""${PLUGIN_FILENAME} — Terminator URL handler for miadi-chronicle references.

INSTALLED FILE — do not edit here. Source of truth:
  jgwill/Miadi packages/inquiry-weave/src/terminal-install.ts
Reinstall with:  inquiry-weave terminal install --force

Makes a bare \`miadi-chronicle:311\` in ANY terminal output Ctrl-clickable — a
git log, a grep hit, an agent's raw text — output that knows nothing about miadi
and so will never wrap itself in an OSC 8 escape.

Terminator has two click paths (terminal.py): an OSC 8 hyperlink calls
open_url(prepare=False) and goes straight to xdg-open, while a regex match calls
prepare=True, which is the only path that consults url_handler plugins. The two
cover different halves of the problem and both land on the same wrapper.

Spec:  rispecs/miadi-chronicle-dsl/SPEC-TERMINAL.md
Issue: jgwill/Miadi#595
"""

import os
import subprocess

import terminatorlib.plugin as plugin

AVAILABLE = ['${PLUGIN_CLASS}']

OPEN = os.path.expanduser('~/bin/${WRAPPER_FILENAME}')


class ${PLUGIN_CLASS}(plugin.URLHandler):
    capabilities = ['url_handler']
    handler_name = 'miadi_chronicle_uri'
    # r'''...''' because the pattern contains a double quote.
    match = r'''${URI_MATCH_REGEX}'''
    nameopen = 'Open chronicle episode'
    namecopy = 'Copy miadi-chronicle reference'

    def callback(self, url):
        """Return something openable, or the URL itself so failure stays visible.

        Never raises: a handler that throws takes the click with it and the user
        sees nothing at all. Returning the original means the system handler
        reports a plain "no application" error — a failure that can be read.
        """
        url = url.rstrip('.,;:!?)]}\\'"')
        try:
            result = subprocess.run(
                [OPEN, url], capture_output=True, text=True, timeout=20,
            )
        except (OSError, subprocess.TimeoutExpired):
            return url
        if result.returncode != 0:
            return url
        return result.stdout.strip() or url
`
}

interface WrapperEnv {
  binPath: string
  nodePath: string
  defaultBase: string
  chronicleRoot: string
  publicBase: string
  internalBase: string
  mwUrl: string
}

function wrapperSource(env: WrapperEnv): string {
  const { binPath, nodePath, defaultBase, chronicleRoot, publicBase, internalBase, mwUrl } = env
  return `#!/usr/bin/env bash
# ${WRAPPER_FILENAME} — resolve a miadi-chronicle reference to something openable.
#
# INSTALLED FILE — do not edit here. Source of truth:
#   jgwill/Miadi packages/inquiry-weave/src/terminal-install.ts
# Reinstall with:  inquiry-weave terminal install --force
#
# Usage:  ${WRAPPER_FILENAME} "miadi-chronicle:311/services-inventory"
# Stdout: one URL
# Exit:   0 ok · 64 usage · 65 not a chronicle reference · 66 unresolved
#
# Spec:  rispecs/miadi-chronicle-dsl/SPEC-TERMINAL.md
# Issue: jgwill/Miadi#595

set -euo pipefail

# Baked at install time to the bin that installed it, so the handler does not
# depend on PATH resolution inside a GUI process — Terminator does not inherit
# a login shell's PATH, which is how a handler that works in a terminal fails
# when clicked.
IW_BIN="\${MIADI_IW_BIN:-${binPath}}"
NODE_BIN="\${MIADI_NODE_BIN:-${nodePath}}"

# Baked at install time for the same reason as the bin paths: a GUI process
# inherits none of this, so without it every click would silently fall back to
# the localhost door — a link that works for one reader on one machine.
export MIADI_CHRONICLE_ROOT="\${MIADI_CHRONICLE_ROOT:-${chronicleRoot}}"
export MIADI_URL_BASE="\${MIADI_URL_BASE:-${publicBase}}"
export MIADI_URL_BASE_INTERNAL="\${MIADI_URL_BASE_INTERNAL:-${internalBase}}"
export MIADI_CHRONICLE_MW_URL="\${MIADI_CHRONICLE_MW_URL:-${mwUrl}}"
export MW_API_URL="\${MW_API_URL:-${mwUrl}}"

[ $# -ge 1 ] || { echo "usage: \$0 \\"miadi-chronicle:<episode>[/<artifact>]\\"" >&2; exit 64; }

case "\$1" in
  miadi-chronicle:*) ;;
  *) echo "not a chronicle reference: \$1" >&2; exit 65 ;;
esac

# Which door a click opens. 'public' by default because a clicked link is often
# shared onward, and a localhost URL works for exactly one reader on one machine.
BASE="\${MIADI_CHRONICLE_OPEN_BASE:-${defaultBase}}"

url=\$("\$NODE_BIN" "\$IW_BIN" resolve "\$1" --json --base "\$BASE" 2>/dev/null | "\$NODE_BIN" -e '
let raw = ""
process.stdin.on("data", (c) => (raw += c))
process.stdin.on("end", () => {
  try { process.stdout.write(JSON.parse(raw).open || "") } catch { process.stdout.write("") }
})')

[ -n "\$url" ] || { echo "unresolved: \$1" >&2; exit 66; }
printf '%s\\n' "\$url"
`
}

export interface InstallTerminalOptions {
  homeDir?: string
  /** Absolute path to the inquiry-weave bin the wrapper should call. */
  binPath?: string
  /** Absolute path to the node executable the wrapper should use. */
  nodePath?: string
  /** Default door a click opens: public | internal | local. */
  defaultBase?: string
  /** Baked into the wrapper, because a GUI process inherits no environment. */
  chronicleRoot?: string
  publicBase?: string
  internalBase?: string
  mwUrl?: string
  /** Environment the bakeable values are read from. */
  env?: NodeJS.ProcessEnv
  force?: boolean
  dryRun?: boolean
  /** Also add the class to `enabled_plugins` in the Terminator config. */
  enable?: boolean
}

export interface InstalledFile {
  path: string
  state: "written" | "exists" | "would-write"
}

export interface InstallTerminalResult {
  files: InstalledFile[]
  configPath: string
  configState: "enabled" | "already-enabled" | "no-config" | "not-requested" | "would-enable"
  backupPath?: string
  binPath: string
}

function pathState(path: string): "missing" | "present" {
  try {
    lstatSync(path)
    return "present"
  } catch {
    return "missing"
  }
}

/**
 * Install both files, and optionally enable the plugin.
 *
 * Idempotent: an existing file is left alone unless `force` is set, so running
 * this twice is safe and running it after an upgrade is the repair.
 */
export function installTerminalHandler(
  options: InstallTerminalOptions = {},
): InstallTerminalResult {
  const home = options.homeDir ?? homedir()
  const binPath = options.binPath ?? process.argv[1]
  const nodePath = options.nodePath ?? process.execPath
  const defaultBase = options.defaultBase ?? "public"
  const env = options.env ?? process.env

  const pluginPath = join(home, ".config", "terminator", "plugins", PLUGIN_FILENAME)
  const wrapperPath = join(home, "bin", WRAPPER_FILENAME)

  const bakeable = {
    chronicleRoot:
      options.chronicleRoot ?? env.MIADI_CHRONICLE_ROOT ?? "/srv/miadi/episodes/miadi-chronicle",
    publicBase: options.publicBase ?? env.MIADI_URL_BASE ?? "",
    internalBase: options.internalBase ?? env.MIADI_URL_BASE_INTERNAL ?? "",
    mwUrl: options.mwUrl ?? resolveMwUrl(env),
  }
  const envDropinPath = join(home, ".config", "environment.d", ENV_DROPIN_FILENAME)

  const targets: Array<{ path: string; content: string; mode?: number }> = [
    { path: pluginPath, content: pluginSource() },
    { path: envDropinPath, content: envDropinSource(bakeable) },
    {
      path: wrapperPath,
      content: wrapperSource({ binPath, nodePath, defaultBase, ...bakeable }),
      mode: 0o755,
    },
  ]

  const files: InstalledFile[] = []
  for (const target of targets) {
    const exists = pathState(target.path) === "present"
    if (exists && options.force !== true) {
      files.push({ path: target.path, state: "exists" })
      continue
    }
    if (options.dryRun === true) {
      files.push({ path: target.path, state: "would-write" })
      continue
    }
    mkdirSync(dirname(target.path), { recursive: true })
    writeFileSync(target.path, target.content, "utf8")
    if (target.mode !== undefined) chmodSync(target.path, target.mode)
    files.push({ path: target.path, state: "written" })
  }

  const configPath = join(home, ".config", "terminator", "config")
  const result: InstallTerminalResult = {
    files,
    configPath,
    configState: "not-requested",
    binPath,
  }
  if (options.enable !== true) return result

  if (pathState(configPath) === "missing") {
    result.configState = "no-config"
    return result
  }
  const config = readFileSync(configPath, "utf8")
  if (config.includes(PLUGIN_CLASS)) {
    result.configState = "already-enabled"
    return result
  }
  const line = /^(\s*enabled_plugins\s*=\s*)(.*)$/m.exec(config)
  if (!line) {
    throw new TerminalInstallError(
      `no enabled_plugins line in ${configPath} — add "${PLUGIN_CLASS}" by hand`,
    )
  }
  if (options.dryRun === true) {
    result.configState = "would-enable"
    return result
  }
  // A backup before touching a config the user owns and did not write here.
  const backupPath = `${configPath}.bak-miadi-chronicle`
  copyFileSync(configPath, backupPath)
  result.backupPath = backupPath
  const updated = config.replace(line[0], `${line[1]}${line[2].trim()}, ${PLUGIN_CLASS}`)
  writeFileSync(configPath, updated, "utf8")
  result.configState = "enabled"
  return result
}

export interface UninstallTerminalResult {
  removed: string[]
  configState: "disabled" | "not-enabled" | "no-config"
}

/** Remove both files and drop the class from `enabled_plugins`. */
export function uninstallTerminalHandler(
  options: { homeDir?: string; dryRun?: boolean } = {},
): UninstallTerminalResult {
  const home = options.homeDir ?? homedir()
  const removed: string[] = []
  for (const path of [
    join(home, ".config", "terminator", "plugins", PLUGIN_FILENAME),
    join(home, ".config", "environment.d", ENV_DROPIN_FILENAME),
    join(home, "bin", WRAPPER_FILENAME),
  ]) {
    if (pathState(path) === "present") {
      if (options.dryRun !== true) rmSync(path)
      removed.push(path)
    }
  }

  const configPath = join(home, ".config", "terminator", "config")
  if (pathState(configPath) === "missing") return { removed, configState: "no-config" }
  const config = readFileSync(configPath, "utf8")
  if (!config.includes(PLUGIN_CLASS)) return { removed, configState: "not-enabled" }
  if (options.dryRun !== true) {
    writeFileSync(
      configPath,
      config.replace(new RegExp(`,\\s*${PLUGIN_CLASS}|${PLUGIN_CLASS},\\s*`), ""),
      "utf8",
    )
  }
  return { removed, configState: "disabled" }
}
