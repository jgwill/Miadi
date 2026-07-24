// @miadi/foundations — read access to bundled foundation packets + skills.
// Zero dependencies. The bundle (foundations/, skills/, manifest.json) is produced
// by scripts/bundle.mjs at pack/publish time from the repo's foundations/ tree.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const PKG_ROOT = dirname(fileURLToPath(import.meta.url));

/** Absolute path to the bundled foundations tree. */
export const FOUNDATIONS_DIR = join(PKG_ROOT, "foundations");
/** Absolute path to the bundled skills tree. */
export const SKILLS_DIR = join(PKG_ROOT, "skills");
/** Absolute path to the bundle manifest. */
export const MANIFEST_PATH = join(PKG_ROOT, "manifest.json");

/** Load the bundle manifest (generated, cached per call is not needed for this size). */
export function loadManifest() {
  return JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));
}

/** List bundled foundation packets: [{ slug, files, fields, generated, hasLedger }]. */
export function listFoundations() {
  return loadManifest().foundations;
}

/** One packet's metadata, or undefined. */
export function getFoundation(slug) {
  return listFoundations().find((f) => f.slug === slug);
}

/** Read one file inside a packet, e.g. readFoundationFile("<slug>", "synthesis.md"). */
export function readFoundationFile(slug, file) {
  return readFileSync(join(FOUNDATIONS_DIR, slug, file), "utf8");
}

/** Read every file of a packet as { [filename]: contents }. */
export function readFoundation(slug) {
  const packet = getFoundation(slug);
  if (!packet) throw new Error(`Unknown foundation: ${slug}`);
  const out = {};
  for (const file of packet.files) out[file] = readFoundationFile(slug, file);
  return out;
}

/** List bundled skills: [{ slug, hasSkillMd }]. */
export function listSkills() {
  return loadManifest().skills;
}

/** Read a bundled skill's SKILL.md. */
export function getSkill(slug) {
  return readFileSync(join(SKILLS_DIR, slug, "SKILL.md"), "utf8");
}
