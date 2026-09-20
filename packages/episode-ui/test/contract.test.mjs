import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import {
  CeremonyAttachments,
  CeremonyNoteEditor,
  DEFAULT_THEME,
  EpisodeFileBrowser,
  EpisodeShelfFilter,
  EpisodeTextEditor,
  EpisodeTextViewer,
  formatBytes,
  iconFor,
  themeVars,
} from "../dist/index.js"
import {
  capabilitiesFor,
  NO_CAPABILITIES,
} from "@miadi/episode-vessel/permissions"

const here = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.join(here, "..", "src")

test("every component is exported and is a function", () => {
  for (const [name, component] of Object.entries({
    EpisodeFileBrowser,
    EpisodeTextEditor,
    EpisodeTextViewer,
    CeremonyNoteEditor,
    CeremonyAttachments,
    EpisodeShelfFilter,
  })) {
    assert.equal(typeof component, "function", `${name} is not exported as a component`)
  }
})

/**
 * The contract in one assertion: these components take data and callbacks, and
 * do not reach the network or the filesystem themselves. A component that
 * fetched would put a URL inside the package, which is the thing the package
 * exists to avoid.
 */
test("no component fetches, holds a URL, or touches a filesystem", () => {
  const sources = readdirSync(srcDir)
    .filter((name) => name.endsWith(".tsx") || name.endsWith(".ts"))
    .map((name) => [name, readFileSync(path.join(srcDir, name), "utf8")])

  for (const [name, source] of sources) {
    const code = source.replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, "$1")
    for (const forbidden of ["fetch(", "XMLHttpRequest", "node:fs", "http://", "https://", "localhost", "process.env"]) {
      assert.ok(!code.includes(forbidden), `${name} contains ${forbidden}`)
    }
  }
})

test("the capability shape matches what the vessel package hands over", () => {
  // The UI re-declares EpisodeCapabilitiesView structurally so a browser bundle
  // takes no node dependency. If the vessel adds a capability, this fails until
  // the view type follows.
  const fromVessel = Object.keys(capabilitiesFor("admin")).sort()
  const viewType = readFileSync(path.join(srcDir, "types.ts"), "utf8")
  const declared = viewType
    .split("export interface EpisodeCapabilitiesView {")[1]
    .split("}")[0]
    .split("\n")
    .map((line) => line.trim().replace(/:.*$/, ""))
    .filter(Boolean)
    .sort()

  assert.deepEqual(declared, fromVessel, "EpisodeCapabilitiesView has drifted from EpisodeCapabilities")
  assert.deepEqual(Object.keys(NO_CAPABILITIES).sort(), fromVessel)
})

test("the helpers a host renders with", () => {
  assert.equal(formatBytes(512), "512 B")
  assert.equal(formatBytes(2048), "2.0 KB")
  assert.equal(formatBytes(3 * 1024 * 1024), "3.0 MB")
  assert.equal(iconFor({ name: "notes.md", kind: "text" }), "📘")
  assert.equal(iconFor({ name: "take.m4a", kind: "media" }), "🎙")
  assert.equal(iconFor({ name: "proposal.html", kind: "document" }), "🖼")

  const vars = themeVars(DEFAULT_THEME)
  assert.equal(vars["--episode-accent"], DEFAULT_THEME.accent)
  assert.ok(Object.keys(vars).every((key) => key.startsWith("--episode-")))
})

/**
 * Dimming is how this package says "this file is guidance, not content", and it
 * is the one place a theme can quietly go unreadable. `--episode-muted` carries
 * the 10.5px meta line and the guidance filename, so it is held to the 4.5:1
 * body-text floor against both surfaces it is drawn on.
 */
test("every muted value stays readable on both backgrounds", () => {
  const lin = (c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : Math.pow((c / 255 + 0.055) / 1.055, 2.4))
  const L = (hex) => {
    const n = Number.parseInt(hex.slice(1), 16)
    return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
  }
  const ratio = (a, b) => (Math.max(L(a), L(b)) + 0.05) / (Math.min(L(a), L(b)) + 0.05)

  for (const surface of [DEFAULT_THEME.background, DEFAULT_THEME.card]) {
    for (const key of ["muted", "textDim", "text", "accent", "warning", "success"]) {
      const r = ratio(DEFAULT_THEME[key], surface)
      assert.ok(r >= 4.5, `${key} (${DEFAULT_THEME[key]}) is ${r.toFixed(2)}:1 on ${surface}, under the 4.5 floor`)
    }
  }
})

test("the stylesheet ships and keeps phone-sized touch targets", () => {
  const css = readFileSync(path.join(srcDir, "episode-ui.css"), "utf8")
  assert.ok(css.includes("min-height: 44px"), "touch targets smaller than 44px on a phone")
  assert.ok(!css.includes("min-height: 40px"), "a 40px target survived the raise to 44px")
  assert.ok(css.includes("var(--episode-accent)"), "the stylesheet does not read the theme")
  assert.ok(!css.includes("@import"), "the stylesheet pulls in another file")
})
