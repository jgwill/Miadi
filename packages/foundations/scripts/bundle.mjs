// Bundle the repo's foundations/ packets + the deep-research skills into the package.
// Copies only text assets (*.md, *.yaml, *.yml, *.json), writes manifest.json. Idempotent.
// JSON ships because a packet may carry the data its findings cite (lattice/example-679.lattice.json).
// Best-effort for skills: a skill absent at build time is simply skipped, never fatal.
import {
  readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync,
  existsSync, statSync, copyFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join, relative, extname } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = join(HERE, "..");
const REPO_FOUNDATIONS = join(PKG_ROOT, "..", "..", "foundations");
const OUT_FOUNDATIONS = join(PKG_ROOT, "foundations");
const OUT_SKILLS = join(PKG_ROOT, "skills");

const TEXT_EXT = new Set([".md", ".yaml", ".yml", ".json"]);
const DATE = process.env.FOUNDATIONS_BUNDLE_DATE || new Date().toISOString().slice(0, 10);

function walkText(dir, base = dir, acc = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name.startsWith(".")) continue;
    const abs = join(dir, name);
    const st = statSync(abs);
    if (st.isDirectory()) walkText(abs, base, acc);
    else if (TEXT_EXT.has(extname(name))) acc.push(relative(base, abs));
  }
  return acc;
}

function copyInto(srcRoot, outRoot, relPaths) {
  for (const rel of relPaths) {
    const dest = join(outRoot, rel);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(srcRoot, rel), dest);
  }
}

/**
 * Read a ledger's top-level `fields:` list. Two shapes exist in the wild and
 * both must answer with human-readable field names:
 *
 *   fields:                          fields:
 *     - Release Engineering            - id: osc-networked-music
 *     - Configuration Management       name: Open Sound Control & ...
 *                                      file: ...
 *
 * The flat shape is the item text. The structured shape is the item's `name:`,
 * falling back to its `id:` when a name is absent. Reading only the `- ` line of
 * a structured entry yields "id: osc-networked-music", which is what this
 * replaced — every packet using the structured shape reported one garbage field.
 *
 * Still deliberately YAML-free: this package ships zero runtime dependencies and
 * the build stays consistent with that. If ledgers grow shapes beyond these two,
 * that is the moment to take a real parser rather than a third branch here.
 */
function extractFields(ledgerText) {
  const lines = ledgerText.split("\n");
  const start = lines.findIndex((l) => /^fields:\s*$/.test(l));
  if (start === -1) return [];

  const fields = [];
  let pending = null; // a structured entry awaiting its `name:`
  let itemIndent = null; // depth of the list's own `- ` items
  const flush = () => {
    if (pending) fields.push(pending.name || pending.id);
    pending = null;
  };

  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim() === "") continue;
    // A non-blank line at column 0 ends the block — the next top-level key.
    if (!/^\s/.test(line)) break;

    const item = line.match(/^(\s*)-\s*(.*)$/);
    if (item) {
      const indent = item[1].length;
      if (itemIndent === null) itemIndent = indent;
      // A deeper `- ` belongs to a sub-key of the current entry
      // (`decisions_supported:` and friends) — not a field of its own.
      if (indent > itemIndent) continue;
      flush();
      const text = item[2].trim();
      const kv = text.match(/^id:\s*(.+)$/);
      if (kv) pending = { id: kv[1].trim(), name: null };
      else if (text) fields.push(text);
      continue;
    }
    // Only the entry's own `name:` counts — a deeper one is a sub-key's.
    if (pending && itemIndent !== null) {
      const nameLine = line.match(/^(\s*)name:\s*(.+)$/);
      if (nameLine && nameLine[1].length <= itemIndent + 2) {
        pending.name = nameLine[2].trim().replace(/^["']|["']$/g, "");
      }
    }
  }
  flush();
  return fields;
}

/**
 * The commit a packet's content comes from, and whether the working tree held
 * uncommitted changes to it when bundled. That names the content an episode
 * read; the package version does not, since a bundle built from a working
 * tree keeps the last release's number (jgwill/Miadi#713). Omitted when git is
 * not there to ask.
 */
function packetSource(abs) {
  const git = (args) => execFileSync("git", args, { cwd: abs, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  try {
    const commit = git(["log", "-1", "--format=%H", "--", "."]).slice(0, 12);
    if (!commit) return {};
    return { commit, dirty: git(["status", "--porcelain", "--", "."]) !== "" };
  } catch {
    return {};
  }
}

// --- foundations ------------------------------------------------------------
if (!existsSync(REPO_FOUNDATIONS)) {
  console.error(`bundle: repo foundations/ not found at ${REPO_FOUNDATIONS}`);
  process.exit(1);
}
rmSync(OUT_FOUNDATIONS, { recursive: true, force: true });
const rels = walkText(REPO_FOUNDATIONS);
copyInto(REPO_FOUNDATIONS, OUT_FOUNDATIONS, rels);

// Each immediate subdirectory of foundations/ is one packet.
const packets = [];
for (const name of readdirSync(REPO_FOUNDATIONS)) {
  const abs = join(REPO_FOUNDATIONS, name);
  if (!statSync(abs).isDirectory() || name.startsWith(".") || name === "node_modules") continue;
  const files = walkText(abs).sort();
  if (files.length === 0) continue;
  let fields = [];
  let generated = null;
  const hasLedger = files.includes("source-ledger.yaml");
  if (hasLedger) {
    // Cheap YAML-free extraction (avoids a dependency): scan the ledger text.
    const led = readFileSync(join(abs, "source-ledger.yaml"), "utf8");
    const gen = led.match(/^\s*generated:\s*([0-9-]+)/m);
    if (gen) generated = gen[1];
    fields = extractFields(led);
  }
  packets.push({ slug: name, files, fields, generated, hasLedger, ...packetSource(abs) });
}
packets.sort((a, b) => a.slug.localeCompare(b.slug));

// --- skills (best-effort) ---------------------------------------------------
// Skills already committed under packages/foundations/skills/<slug>/SKILL.md are
// kept as-is. Additionally try to refresh from known source locations if present.
const SKILL_SOURCES = {
  "deep-research-foundations": [
    "/home/mia/.claude/skills/deep-research-foundations/SKILL.md",
  ],
};
const skills = [];
if (existsSync(OUT_SKILLS)) {
  for (const slug of readdirSync(OUT_SKILLS)) {
    const dir = join(OUT_SKILLS, slug);
    if (!statSync(dir).isDirectory()) continue;
    skills.push({ slug, hasSkillMd: existsSync(join(dir, "SKILL.md")) });
  }
}
for (const [slug, sources] of Object.entries(SKILL_SOURCES)) {
  for (const src of sources) {
    if (!existsSync(src)) continue;
    const destDir = join(OUT_SKILLS, slug);
    const dest = join(destDir, "SKILL.md");
    try {
      mkdirSync(destDir, { recursive: true });
      // Write the bytes, not copyFileSync: on Linux copyFile sets the source's mode on the
      // destination and deletes it when that fails, so a release run by anyone but the
      // file's owner removed the committed skill (EPERM, 2026-12-13, jgwill/Miadi#1277).
      const text = readFileSync(src);
      if (!existsSync(dest) || !readFileSync(dest).equals(text)) writeFileSync(dest, text);
    } catch (err) {
      console.warn(`bundle: skill ${slug} not refreshed from ${src}: ${err.code ?? err.message}`);
    }
    if (!skills.find((s) => s.slug === slug)) skills.push({ slug, hasSkillMd: existsSync(dest) });
    break;
  }
}
skills.sort((a, b) => a.slug.localeCompare(b.slug));

// --- manifest ---------------------------------------------------------------
const manifest = { package: "@miadi/foundations", generated: DATE, foundations: packets, skills };
writeFileSync(join(PKG_ROOT, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");

console.log(
  `bundle: ${packets.length} packet(s), ${rels.length} file(s), ${skills.length} skill(s) → generated ${DATE}`,
);
