import { readFile, readdir } from "node:fs/promises"
import { extname, join, relative } from "node:path"

const TEXT_EXTENSIONS = new Set([
  ".md",
  ".txt",
  ".rst",
  ".adoc",
  ".json",
  ".yaml",
  ".yml",
])

const OWNED_METADATA = new Set([".weave.yaml", "AGENTS.md"])

async function textFiles(dir: string, root = dir): Promise<string[]> {
  const files: string[] = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || OWNED_METADATA.has(entry.name)) continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) files.push(...(await textFiles(path, root)))
    else if (entry.isFile() && TEXT_EXTENSIONS.has(extname(entry.name).toLowerCase())) {
      files.push(relative(root, path))
    }
  }
  return files.sort()
}

/** The folder's text documents as an issue body. Without an episode, the relation names the folder only. */
export async function issueBodyFromArtefact(
  artefactDir: string,
  episodeName?: string,
): Promise<string> {
  const files = await textFiles(artefactDir)
  const relation = [
    "---",
    `Inquiry artefact: \`${artefactDir}\``,
    ...(episodeName ? [`Chronicle episode: \`${episodeName}\``] : []),
  ].join("\n")

  if (files.length === 0) return relation

  const sections: string[] = []
  for (const file of files) {
    const content = (await readFile(join(artefactDir, file), "utf8")).trim()
    if (content === "") continue
    sections.push(files.length === 1 ? content : `## ${file}\n\n${content}`)
  }
  return sections.length === 0 ? relation : `${sections.join("\n\n")}\n\n${relation}`
}
