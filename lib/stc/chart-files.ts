import fs from "node:fs";
import path from "node:path";

/** Charts are individual JSONL files in a workspace's own .coaia directory. */
export function chartFilePath(workspace: string, filename: string): string | null {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*\.jsonl$/.test(filename)) return null;
  const root = fs.realpathSync(workspace);
  const dir = path.join(root, ".coaia");
  if (fs.realpathSync(dir) !== dir) return null;
  const target = path.join(dir, filename);
  try {
    const info = fs.lstatSync(target);
    if (!info.isFile() || info.isSymbolicLink() || fs.realpathSync(target) !== target) return null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  return target;
}
