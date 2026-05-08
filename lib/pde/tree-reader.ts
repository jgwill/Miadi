import fs from 'fs';
import path from 'path';
import { PDEMetaSchema, PDEMeta } from '@/types/pde';

/**
 * PDE Tree-Reader Library
 *
 * Reads PDE trees from nested filesystem structure:
 * - .pde/root-folder/meta.json (Root PDE)
 * - .pde/root-folder/child-folder/meta.json (Child PDE, nested)
 * - .pde/root-folder/child-folder/grandchild-folder/meta.json (Grandchild, nested deeper)
 *
 * Key Assumption: Filesystem hierarchy mirrors semantic tree structure.
 * Backward Compat: Falls back to flat structure for legacy PDEs.
 */

// ============================================================================
// Type Definitions
// ============================================================================

export interface PDETreeNode {
  pde_id: string; // Derived from folder name (e.g., "2605021440--caee75fa...")
  root_pde_id: string;
  parent_pde_id: string | null;
  session_id: string;
  kind: 'root' | 'child';
  depth: number;
  folder_path: string;
  meta: PDEMeta;
  children: PDETreeNode[];
  artifacts: PDEArtifact[];
}

export interface PDEArtifact {
  name: string;
  path: string;
  kind: 'markdown' | 'json' | 'other';
  size_bytes: number;
}

export interface TreeValidation {
  valid: boolean;
  session_lineage_pure: boolean;
  root_consistent: boolean;
  parent_child_linked: boolean;
  errors: string[];
  warnings: string[];
}

// ============================================================================
// Core Functions
// ============================================================================

/**
 * Extract pde_id from folder name
 * Format: <timestamp>--<uuid> (e.g., "2605021440--caee75fa-bc79-4d6b-8cab-5accbbd15c5f")
 */
export function extractPDEId(folderPath: string): string {
  const folderName = path.basename(folderPath);
  // Validate format: must contain '--'
  if (!folderName.includes('--')) {
    throw new Error(`Invalid PDE folder format: ${folderName}. Expected <timestamp>--<uuid>.`);
  }
  return folderName;
}

/**
 * Read a single meta.json file and parse it
 */
export async function readPDEMeta(metaPath: string): Promise<PDEMeta> {
  try {
    const rawContent = await fs.promises.readFile(metaPath, 'utf-8');
    const raw = JSON.parse(rawContent);
    const parsed = PDEMetaSchema.parse(raw);
    return parsed;
  } catch (e) {
    throw new Error(`Failed to read/parse ${metaPath}: ${(e as any).message}`);
  }
}

/**
 * Read PDE tree from nested filesystem structure
 * Recursively walks folders and builds tree
 */
export async function readTree(rootPath: string, depth: number = 0): Promise<PDETreeNode> {
  const metaPath = path.join(rootPath, 'meta.json');

  if (!fs.existsSync(metaPath)) {
    throw new Error(`No meta.json found at ${rootPath}`);
  }

  const meta = await readPDEMeta(metaPath);
  const pde_id = extractPDEId(rootPath);

  // Harvest artifacts from this folder
  const artifacts = await harvestArtifacts(rootPath);

  // Determine if this is a root or child
  const kind: 'root' | 'child' = meta.parent_pde_id ? 'child' : 'root';

  // Recursively read children from nested subdirectories
  const children: PDETreeNode[] = [];
  try {
    const entries = await fs.promises.readdir(rootPath, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;

      const childPath = path.join(rootPath, entry.name);
      const childMetaPath = path.join(childPath, 'meta.json');

      // Only treat as child PDE if it has meta.json (not just any folder)
      if (fs.existsSync(childMetaPath)) {
        try {
          const childNode = await readTree(childPath, depth + 1);
          children.push(childNode);
        } catch (e) {
          console.warn(`Skipped invalid child PDE at ${childPath}: ${(e as any).message}`);
        }
      }
    }
  } catch (e) {
    // If we can't read directory, just continue with empty children
    console.warn(`Could not read children from ${rootPath}: ${(e as any).message}`);
  }

  return {
    pde_id,
    root_pde_id: meta.root_pde_id,
    parent_pde_id: meta.parent_pde_id || null,
    session_id: meta.session_id,
    kind,
    depth,
    folder_path: rootPath,
    meta,
    children,
    artifacts,
  };
}

/**
 * Walk the tree and visit each node (breadth-first)
 */
export async function walkTree(
  node: PDETreeNode,
  visitor: (node: PDETreeNode) => Promise<void>
): Promise<void> {
  const queue: PDETreeNode[] = [node];

  while (queue.length > 0) {
    const current = queue.shift()!;
    await visitor(current);

    // Add children to queue for breadth-first traversal
    queue.push(...current.children);
  }
}

/**
 * Harvest artifacts (markdown, JSON, etc.) from a PDE folder
 */
export async function harvestArtifacts(folderPath: string): Promise<PDEArtifact[]> {
  const artifacts: PDEArtifact[] = [];

  try {
    const entries = await fs.promises.readdir(folderPath, { withFileTypes: true });

    for (const entry of entries) {
      if (entry.isDirectory()) continue; // Skip directories

      const filePath = path.join(folderPath, entry.name);
      const ext = path.extname(entry.name).toLowerCase();

      // Classify artifact type
      let kind: 'markdown' | 'json' | 'other' = 'other';
      if (ext === '.md') kind = 'markdown';
      if (ext === '.json') kind = 'json';

      // Skip meta.json (already parsed)
      if (entry.name === 'meta.json') continue;

      try {
        const stat = await fs.promises.stat(filePath);
        artifacts.push({
          name: entry.name,
          path: filePath,
          kind,
          size_bytes: stat.size,
        });
      } catch (e) {
        console.warn(`Could not stat ${filePath}: ${(e as any).message}`);
      }
    }
  } catch (e) {
    console.warn(`Could not harvest artifacts from ${folderPath}: ${(e as any).message}`);
  }

  return artifacts;
}

/**
 * Validate session lineage purity across the tree
 */
export function validateSessionLineage(tree: PDETreeNode): TreeValidation {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Collect all nodes in the tree
  const allNodes: PDETreeNode[] = [];
  const queue: PDETreeNode[] = [tree];
  while (queue.length > 0) {
    const node = queue.shift()!;
    allNodes.push(node);
    queue.push(...node.children);
  }

  // Check 1: All nodes have same session_id
  let session_lineage_pure = true;
  const sessions = new Set(allNodes.map(n => n.session_id));
  if (sessions.size > 1) {
    errors.push(
      `Session lineage broken: Tree contains ${sessions.size} different session_ids. ` +
      `Expected 1. Sessions: ${Array.from(sessions).join(', ')}`
    );
    session_lineage_pure = false;
  }

  // Check 2: All nodes reference same root_pde_id
  let root_consistent = true;
  const roots = new Set(allNodes.map(n => n.root_pde_id));
  if (roots.size > 1) {
    errors.push(
      `Root consistency broken: Tree contains ${roots.size} different root_pde_ids. ` +
      `Expected 1. Roots: ${Array.from(roots).join(', ')}`
    );
    root_consistent = false;
  }

  // Check 3: Parent-child linkage consistency
  let parent_child_linked = true;
  for (const node of allNodes) {
    if (node.parent_pde_id && node.kind !== 'root') {
      // This is a child node; verify parent exists in tree
      const parentExists = allNodes.some(n => n.pde_id === node.parent_pde_id);
      if (!parentExists) {
        warnings.push(
          `Orphaned child: Node ${node.pde_id} claims parent ${node.parent_pde_id}, but parent not found in tree`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    session_lineage_pure,
    root_consistent,
    parent_child_linked,
    errors,
    warnings,
  };
}

/**
 * Validate entire tree structure
 */
export function validateTree(tree: PDETreeNode): TreeValidation {
  const validation = validateSessionLineage(tree);

  // Additional checks can be added here

  return validation;
}

/**
 * Pretty-print tree structure
 */
export function printTree(node: PDETreeNode, indent: string = ''): string {
  let output = '';

  const marker = node.kind === 'root' ? '📦' : '📄';
  const sessionDisplay = node.session_id.substring(0, 8) + '...';
  output += `${indent}${marker} ${node.pde_id}\n`;
  output += `${indent}   root: ${node.root_pde_id.substring(0, 8)}...\n`;
  output += `${indent}   session: ${sessionDisplay}\n`;

  if (node.artifacts.length > 0) {
    output += `${indent}   artifacts: ${node.artifacts.length}\n`;
  }

  if (node.children.length > 0) {
    output += `${indent}   children:\n`;
    for (const child of node.children) {
      output += printTree(child, indent + '     ');
    }
  }

  return output;
}

/**
 * Backward Compat: Read legacy flat-structure PDEs
 * Falls back to glob + reverse-lookup if nested structure not found
 */
export async function readTreeLegacy(
  rootUuid: string,
  baseDir: string
): Promise<PDETreeNode | null> {
  try {
    // Attempt glob to find legacy flat structure
    const { glob } = await import('glob');
    const matches = await glob(`${baseDir}/**/*${rootUuid}*/meta.json`);

    if (matches.length === 0) return null;

    const metaPath = matches[0];
    const folderPath = path.dirname(metaPath);

    const meta = await readPDEMeta(metaPath);
    const pde_id = extractPDEId(folderPath);

    // For legacy flat structure, build tree by glob + filter
    const allMatches = await glob(`${baseDir}/**/meta.json`);
    const childMetaFiles = allMatches.filter(m => {
      const meta = JSON.parse(fs.readFileSync(m, 'utf-8'));
      return meta.root_pde_id === rootUuid && meta.parent_pde_id === rootUuid;
    });

    const children: PDETreeNode[] = [];
    for (const childMeta of childMetaFiles) {
      const childFolder = path.dirname(childMeta);
      const childNode = await readTree(childFolder, 1);
      children.push(childNode);
    }

    const artifacts = await harvestArtifacts(folderPath);

    return {
      pde_id,
      root_pde_id: meta.root_pde_id,
      parent_pde_id: null,
      session_id: meta.session_id,
      kind: 'root',
      depth: 0,
      folder_path: folderPath,
      meta,
      children,
      artifacts,
    };
  } catch (e) {
    console.warn(`Legacy tree read failed: ${(e as any).message}`);
    return null;
  }
}

/**
 * Read tree from path, with automatic fallback to legacy structure
 *
 * Resolves baseDir against process.cwd() so it works from Next.js API
 * route context where the relative '.pde' path would otherwise miss.
 */
export async function readTreeAuto(folderPathOrUuid: string, baseDir: string = '.pde'): Promise<PDETreeNode> {
  const isPath = folderPathOrUuid.startsWith('/') || folderPathOrUuid.includes('.pde');
  const absBase = path.isAbsolute(baseDir) ? baseDir : path.resolve(process.cwd(), baseDir);

  // Path-form input: read directly
  if (isPath) {
    const absPath = path.isAbsolute(folderPathOrUuid)
      ? folderPathOrUuid
      : path.resolve(process.cwd(), folderPathOrUuid);
    try {
      return await readTree(absPath);
    } catch {
      // fall through to UUID-extraction fallback
    }
  }

  // UUID-form input: scan absBase recursively for a folder whose name contains the UUID
  const targetUuid = isPath
    ? path.basename(folderPathOrUuid).split('--').slice(1).join('--') || folderPathOrUuid
    : folderPathOrUuid;

  const matchingFolder = await findFolderByUuid(absBase, targetUuid);
  if (matchingFolder) {
    try {
      return await readTree(matchingFolder);
    } catch {
      // fall through to legacy
    }
  }

  // Legacy flat-structure fallback
  const legacyResult = await readTreeLegacy(targetUuid, absBase);
  if (legacyResult) return legacyResult;

  throw new Error(`Could not read PDE tree: ${folderPathOrUuid}`);
}

/**
 * Recursively search baseDir for a folder whose name contains the given UUID
 * substring. Returns the first match.
 */
async function findFolderByUuid(baseDir: string, uuid: string): Promise<string | null> {
  if (!fs.existsSync(baseDir)) return null;
  const entries = await fs.promises.readdir(baseDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name.includes(uuid)) {
      return path.join(baseDir, entry.name);
    }
    // Recurse one level deeper for nested children
    const nested = path.join(baseDir, entry.name);
    const sub = await findFolderByUuid(nested, uuid);
    if (sub) return sub;
  }
  return null;
}

export default {
  readTree,
  readTreeAuto,
  readTreeLegacy,
  walkTree,
  harvestArtifacts,
  validateSessionLineage,
  validateTree,
  printTree,
  extractPDEId,
  readPDEMeta,
};
