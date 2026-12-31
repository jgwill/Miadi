/**
 * A skill as a package: a root SKILL.md whose frontmatter names it, and the files beside it.
 *
 * The limits, the accepted extensions, the name rule and the file hash are the provider's, ported
 * from coaiajs (`src/langfuse/skills.ts`, 0.11.0, MIT), which reads them from the provider's own
 * documentation. Two things differ: the files arrive in a request and not from a folder, and a
 * description written as a YAML block is read whole, not as its `>`.
 */

import { createHash } from "node:crypto"

export const SKILL_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const SKILL_LIMITS = { nameLength: 64, descriptionLength: 1024, files: 200, totalBytes: 1_000_000, pathLength: 512, hashesPerRequest: 50 } as const

/** File extensions the provider accepts in a skill version, compared without case. */
export const SKILL_FILE_EXTENSIONS: ReadonlySet<string> = new Set([
  ".md", ".markdown", ".mdx", ".txt", ".rst", ".adoc", ".json", ".jsonc", ".jsonl", ".ndjson",
  ".yaml", ".yml", ".toml", ".xml", ".csv", ".tsv", ".ini", ".cfg", ".conf", ".properties",
  ".log", ".html", ".htm", ".css", ".scss", ".sass", ".less", ".js", ".jsx", ".mjs",
  ".cjs", ".ts", ".tsx", ".py", ".pyi", ".sh", ".bash", ".zsh", ".fish", ".ps1",
  ".rb", ".go", ".rs", ".java", ".c", ".h", ".cc", ".cpp", ".hpp", ".cs",
  ".swift", ".kt", ".kts", ".lua", ".r", ".pl", ".php", ".sql", ".graphql", ".gql",
  ".tex",
])

/** The file the factory writes beside SKILL.md at publication. A caller never sends one. */
export const PROVENANCE_FILE = "provenance.json"

export interface SkillFile {
  path: string
  content: string
}

export interface SkillPackage {
  name: string
  description: string
  /** SKILL.md first, the rest in code-point order. */
  files: SkillFile[]
  bytes: number
}

const sha256 = (text: string, encoding: "hex" | "base64"): string => createHash("sha256").update(text, "utf8").digest(encoding)

/** The sha256 of a file's text in lower-case hex, as `sha256sum` prints it. */
export const fileDigest = (content: string): string => sha256(content, "hex")
/** The provider's file hash: the canonical base64 sha256 of the file's UTF-8 bytes. */
export const providerFileHash = (content: string): string => sha256(content, "base64")

const byPath = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)

/**
 * The digest a reference to a package pins: the sha256 of its files' `sha256sum` lines
 * (`<hex>  <path>\n`), sorted by path, without the provenance file. The provenance names this
 * digest, so it cannot be inside it. Anyone holding the files can compute it with `sha256sum`.
 */
export function packageDigest(files: readonly SkillFile[]): string {
  const lines = files
    .filter((f) => f.path !== PROVENANCE_FILE)
    .map((f) => ({ path: f.path, line: `${fileDigest(f.content)}  ${f.path}\n` }))
    .sort((a, b) => byPath(a.path, b.path))
  return sha256(lines.map((l) => l.line).join(""), "hex")
}

/** Name and description from a SKILL.md's frontmatter, a `>` or `|` block read whole. */
export function parseSkillFrontmatter(text: string): { name: string | null; description: string | null } {
  const match = text.replace(/^\uFEFF/, "").match(/^---\r?\n([\s\S]*?)\r?\n---\r?(?:\n|$)/)
  if (!match) return { name: null, description: null }
  const lines = match[1]!.split(/\r?\n/)
  const field = (key: string): string | null => {
    const at = lines.findIndex((l) => l.startsWith(`${key}:`))
    if (at < 0) return null
    const raw = lines[at]!.slice(key.length + 1).trim()
    if (!/^[>|][+-]?\d*$/.test(raw)) return raw.replace(/^(['"])(.*)\1$/, "$2") || null
    const block: string[] = []
    for (const line of lines.slice(at + 1)) {
      if (line.trim() && !/^\s/.test(line)) break
      block.push(line.trim())
    }
    return block.join(raw.startsWith(">") ? " " : "\n").trim() || null
  }
  return { name: field("name"), description: field("description") }
}

/** A frontmatter value that YAML reads back as the same text. */
const yamlText = (value: string): string => JSON.stringify(value.replace(/\s+/g, " ").trim())

/** A SKILL.md made from a text that has no frontmatter of its own. */
export function skillMd(name: string, description: string, body: string): string {
  return `---\nname: ${name}\ndescription: ${yamlText(description)}\n---\n\n${body.replace(/^\s+/, "")}${body.endsWith("\n") ? "" : "\n"}`
}

const extensionOf = (path: string): string => {
  const file = path.split("/").at(-1)!
  const dot = file.lastIndexOf(".")
  return dot > 0 ? file.slice(dot).toLowerCase() : ""
}

/** The files of a request as a package, or the first reason they are not one. */
export function skillPackage(raw: unknown): { ok: true; package: SkillPackage } | { ok: false; reason: string } {
  const no = (reason: string) => ({ ok: false as const, reason })
  if (!Array.isArray(raw) || raw.length === 0) return no("files is a list of { path, content }, SKILL.md among them")
  if (raw.length > SKILL_LIMITS.files) return no(`a skill holds at most ${SKILL_LIMITS.files} files`)
  const files: SkillFile[] = []
  let bytes = 0
  for (const f of raw as Array<Record<string, unknown>>) {
    if (!f || typeof f !== "object" || typeof f.path !== "string" || typeof f.content !== "string") return no("each file is { path, content }, both text")
    const path = f.path
    if (!path || path.length > SKILL_LIMITS.pathLength) return no(`a file path has 1 to ${SKILL_LIMITS.pathLength} characters`)
    if (/[\\\u0000-\u001f\u007f]/.test(path) || path.split("/").some((s) => s === "" || s === "." || s === "..")) return no(`${JSON.stringify(path)} is not a path inside the skill`)
    if (path.split("/").some((s) => s.startsWith("."))) return no(`${path}: a skill holds no hidden file`)
    if (path === PROVENANCE_FILE) return no(`${PROVENANCE_FILE} is written by the factory at publication, never sent`)
    if (!SKILL_FILE_EXTENSIONS.has(extensionOf(path))) return no(`${path} has an extension no skill version can hold`)
    if (files.some((x) => x.path.toLowerCase() === path.toLowerCase())) return no(`${path} is given twice`)
    bytes += Buffer.byteLength(f.content, "utf8")
    files.push({ path, content: f.content })
  }
  if (bytes > SKILL_LIMITS.totalBytes) return no(`the files hold ${bytes} bytes; a skill holds at most ${SKILL_LIMITS.totalBytes}`)
  const root = files.find((f) => f.path === "SKILL.md")
  if (!root) return no("a skill has a root SKILL.md, which names it")
  const { name, description } = parseSkillFrontmatter(root.content)
  if (!name) return no("SKILL.md has no frontmatter name")
  if (name.length > SKILL_LIMITS.nameLength || !SKILL_NAME_PATTERN.test(name)) return no(`${name} is not a skill name: 1 to ${SKILL_LIMITS.nameLength} lower-case letters, digits and single hyphens`)
  if (!description) return no("SKILL.md has no frontmatter description")
  if (description.length > SKILL_LIMITS.descriptionLength) return no(`the description has ${description.length} characters; at most ${SKILL_LIMITS.descriptionLength}`)
  if (!root.content.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---\r?(?:\n|$)/, "").trim()) return no("SKILL.md holds nothing below its frontmatter")
  files.sort((a, b) => (a.path === "SKILL.md" ? -1 : b.path === "SKILL.md" ? 1 : byPath(a.path, b.path)))
  return { ok: true, package: { name, description, files, bytes } }
}
