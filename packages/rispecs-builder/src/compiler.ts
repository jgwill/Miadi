import { mkdir, readFile, readdir, rename, stat, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

import { PACKAGE_NAME, PACKAGE_VERSION } from "./version.js";

export type BuildMode = "full" | "per-subfolder" | "all";

export interface RispecsOptions {
  cwd?: string;
  source?: string;
  output?: string;
}

export interface BuildOptions extends RispecsOptions {
  mode?: BuildMode;
}

export interface RispecsGroup {
  name: string;
  fileCount: number;
  outputName: string;
}

export interface RispecsInspection {
  cwd: string;
  sourceRoot: string;
  outputRoot: string;
  sourceCount: number;
  sourceFiles: string[];
  rootFileCount: number;
  groups: RispecsGroup[];
}

export interface CompilationOutput {
  projection: "full" | "per-subfolder";
  group?: string;
  path: string;
  sourceCount: number;
  sourceFiles: string[];
}

export interface BuildResult extends RispecsInspection {
  mode: BuildMode;
  manifestPath: string;
  outputs: CompilationOutput[];
}

interface SourceFile {
  absolutePath: string;
  relativePath: string;
  group: string | null;
}

interface ResolvedOptions {
  cwd: string;
  sourceRoot: string;
  outputRoot: string;
}

const compareText = (left: string, right: string): number =>
  left < right ? -1 : left > right ? 1 : 0;

function resolveFrom(base: string, value: string): string {
  return isAbsolute(value) ? resolve(value) : resolve(base, value);
}

function isInside(candidate: string, parent: string): boolean {
  const path = relative(parent, candidate);
  return path === "" || (!path.startsWith(`..${sep}`) && path !== "..");
}

function resolveOptions(options: RispecsOptions = {}): ResolvedOptions {
  const cwd = resolve(options.cwd ?? process.cwd());
  const sourceRoot = resolveFrom(cwd, options.source ?? "rispecs");
  const outputRoot = resolveFrom(cwd, options.output ?? join(".miadi", "rispecs"));

  if (isInside(outputRoot, sourceRoot) || isInside(sourceRoot, outputRoot)) {
    throw new Error(
      `Source and output roots cannot overlap: source=${sourceRoot} output=${outputRoot}`,
    );
  }

  return { cwd, sourceRoot, outputRoot };
}

function isMarkdown(name: string): boolean {
  return name.toLowerCase().endsWith(".md");
}

async function discoverMarkdown(sourceRoot: string): Promise<SourceFile[]> {
  let sourceStat;
  try {
    sourceStat = await stat(sourceRoot);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(`RISE specification source does not exist: ${sourceRoot}`);
    }
    throw error;
  }
  if (!sourceStat.isDirectory()) {
    throw new Error(`RISE specification source is not a directory: ${sourceRoot}`);
  }

  const files: SourceFile[] = [];

  async function walk(folder: string): Promise<void> {
    const entries = (await readdir(folder, { withFileTypes: true })).sort((left, right) =>
      compareText(left.name, right.name),
    );

    for (const entry of entries) {
      const absolutePath = join(folder, entry.name);
      if (entry.isDirectory()) {
        await walk(absolutePath);
      } else if (entry.isFile() && isMarkdown(entry.name)) {
        const relativePath = relative(sourceRoot, absolutePath).split(sep).join("/");
        const slash = relativePath.indexOf("/");
        files.push({
          absolutePath,
          relativePath,
          group: slash === -1 ? null : relativePath.slice(0, slash),
        });
      }
    }
  }

  await walk(sourceRoot);
  return files.sort((left, right) => compareText(left.relativePath, right.relativePath));
}

function outputNameForGroup(name: string): string {
  const portable = name
    .normalize("NFKC")
    .replace(/^\.+/, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!portable) {
    throw new Error(`Subfolder name cannot be represented as a portable output filename: ${name}`);
  }
  return `${portable}.md`;
}

function makeInspection(resolved: ResolvedOptions, files: SourceFile[]): RispecsInspection {
  const grouped = new Map<string, number>();
  let rootFileCount = 0;
  for (const file of files) {
    if (file.group === null) {
      rootFileCount += 1;
    } else {
      grouped.set(file.group, (grouped.get(file.group) ?? 0) + 1);
    }
  }

  const seenOutputs = new Map<string, string>([["_root.md", "(reserved source root output)"]]);
  const groups = [...grouped]
    .sort(([left], [right]) => compareText(left, right))
    .map(([name, fileCount]) => {
      const outputName = outputNameForGroup(name);
      const existing = seenOutputs.get(outputName);
      if (existing) {
        throw new Error(
          `Subfolders ${JSON.stringify(existing)} and ${JSON.stringify(name)} map to the same output ${outputName}`,
        );
      }
      seenOutputs.set(outputName, name);
      return { name, fileCount, outputName };
    });

  return {
    ...resolved,
    sourceCount: files.length,
    sourceFiles: files.map((file) => file.relativePath),
    rootFileCount,
    groups,
  };
}

export async function inspectRispecs(options: RispecsOptions = {}): Promise<RispecsInspection> {
  const resolved = resolveOptions(options);
  const files = await discoverMarkdown(resolved.sourceRoot);
  return makeInspection(resolved, files);
}

function displayRoot(path: string, cwd: string): string {
  const local = relative(cwd, path).split(sep).join("/");
  return local && !local.startsWith("../") ? local : path;
}

function safeMarkdownPath(path: string): string {
  return path.replace(/\r?\n/g, " ").replace(/`/g, "\\`");
}

async function renderCompilation(
  projection: "full" | "per-subfolder",
  group: string | undefined,
  sourceRoot: string,
  cwd: string,
  files: SourceFile[],
): Promise<string> {
  const scope = group === undefined ? "all Markdown sources" : `subfolder ${group}`;
  const lines = [
    `<!-- Generated by ${PACKAGE_NAME}. Rebuild this file; do not hand-edit it. -->`,
    "# Miadi RISE Specification Compilation",
    "",
    `- Builder: \`${PACKAGE_NAME}@${PACKAGE_VERSION}\``,
    `- Projection: \`${projection}\``,
    `- Scope: \`${safeMarkdownPath(scope)}\``,
    `- Source root: \`${safeMarkdownPath(displayRoot(sourceRoot, cwd))}\``,
    `- Source files: ${files.length}`,
    "",
    "This compilation preserves the source identity of each specification so an implementation agent can trace every parity decision back to its prose-code contract.",
    "",
    "## Source index",
    "",
    ...files.map((file) => `- \`${safeMarkdownPath(file.relativePath)}\``),
  ];

  for (const file of files) {
    const source = (await readFile(file.absolutePath, "utf8")).replace(/^\uFEFF/, "").trimEnd();
    lines.push(
      "",
      "---",
      "",
      "<!-- miadi-rispecs-source -->",
      `## Source: \`${safeMarkdownPath(file.relativePath)}\``,
      "",
      source,
    );
  }

  return `${lines.join("\n")}\n`;
}

async function writeAtomic(path: string, contents: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  await writeFile(temporary, contents, "utf8");
  await rename(temporary, path);
}

export async function buildRispecs(options: BuildOptions = {}): Promise<BuildResult> {
  const resolved = resolveOptions(options);
  const files = await discoverMarkdown(resolved.sourceRoot);
  const inspection = makeInspection(resolved, files);
  const mode = options.mode ?? "all";
  const outputs: CompilationOutput[] = [];

  if (mode === "full" || mode === "all") {
    const path = join(resolved.outputRoot, "full", "all.md");
    await writeAtomic(
      path,
      await renderCompilation("full", undefined, resolved.sourceRoot, resolved.cwd, files),
    );
    outputs.push({
      projection: "full",
      path,
      sourceCount: files.length,
      sourceFiles: files.map((file) => file.relativePath),
    });
  }

  if (mode === "per-subfolder" || mode === "all") {
    const rootFiles = files.filter((file) => file.group === null);
    if (rootFiles.length > 0) {
      const path = join(resolved.outputRoot, "per-subfolder", "_root.md");
      await writeAtomic(
        path,
        await renderCompilation(
          "per-subfolder",
          "(source root)",
          resolved.sourceRoot,
          resolved.cwd,
          rootFiles,
        ),
      );
      outputs.push({
        projection: "per-subfolder",
        group: "(source root)",
        path,
        sourceCount: rootFiles.length,
        sourceFiles: rootFiles.map((file) => file.relativePath),
      });
    }

    for (const group of inspection.groups) {
      const groupFiles = files.filter((file) => file.group === group.name);
      const path = join(resolved.outputRoot, "per-subfolder", group.outputName);
      await writeAtomic(
        path,
        await renderCompilation(
          "per-subfolder",
          group.name,
          resolved.sourceRoot,
          resolved.cwd,
          groupFiles,
        ),
      );
      outputs.push({
        projection: "per-subfolder",
        group: group.name,
        path,
        sourceCount: groupFiles.length,
        sourceFiles: groupFiles.map((file) => file.relativePath),
      });
    }
  }

  const manifestPath = join(resolved.outputRoot, "manifest.json");
  const result: BuildResult = { ...inspection, mode, manifestPath, outputs };
  const manifest = {
    schemaVersion: 1,
    builder: `${PACKAGE_NAME}@${PACKAGE_VERSION}`,
    mode,
    cwd: resolved.cwd,
    sourceRoot: resolved.sourceRoot,
    outputRoot: resolved.outputRoot,
    sourceCount: inspection.sourceCount,
    rootFileCount: inspection.rootFileCount,
    groups: inspection.groups,
    outputs: outputs.map((output) => ({
      ...output,
      path: relative(resolved.outputRoot, output.path).split(sep).join("/"),
    })),
  };
  await writeAtomic(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return result;
}
