// Bundle the repo's foundations/ packets + the deep-research skills into the package.
// Copies only text assets (*.md, *.yaml, *.yml), writes manifest.json. Idempotent.
// Best-effort for skills: a skill absent at build time is simply skipped, never fatal.
import {
  readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync,
  existsSync, statSync, copyFileSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative, extname } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = join(HERE, "..");
const REPO_FOUNDATIONS = join(PKG_ROOT, "..", "..", "foundations");
const OUT_FOUNDATIONS = join(PKG_ROOT, "foundations");
const OUT_SKILLS = join(PKG_ROOT, "skills");

const TEXT_EXT = new Set([".md", ".yaml", ".yml"]);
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
    const fieldsBlock = led.match(/fields:\s*\n((?:\s*-\s*.+\n?)+)/);
    if (fieldsBlock) {
      fields = fieldsBlock[1]
        .split("\n")
        .map((l) => l.replace(/^\s*-\s*/, "").trim())
        .filter(Boolean);
    }
  }
  packets.push({ slug: name, files, fields, generated, hasLedger });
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
    mkdirSync(destDir, { recursive: true });
    copyFileSync(src, join(destDir, "SKILL.md"));
    if (!skills.find((s) => s.slug === slug)) skills.push({ slug, hasSkillMd: true });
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
