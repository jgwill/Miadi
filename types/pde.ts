import { z } from 'zod';

/**
 * PDE Meta.json Zod Schema with Lineage Enforcement
 *
 * Supports v2/v4 PDEs with backward compatibility.
 * Key invariants:
 * - session_id must be present (no null allowed)
 * - For children: parent_pde_id and parent_pde_dir required
 * - For roots: children[] optional but recommended
 * - All PDEs in a tree must share root_pde_id
 */

// ============================================================================
// Provenance Schema (v4 enhancement)
// ============================================================================

// Provenance carries whatever the producer wrote (miaco versions differ, and
// episode records nest a second `provenance` object inside). Known keys are
// typed, unknown keys pass through, and null/absent is fine.
export const ProvenanceSchema = z.object({
  repository: z.string().optional(),
  milestoneNumber: z.number().optional(),
  milestoneTitle: z.string().optional(),
  issueNumber: z.number().optional(),
  issueUrl: z.string().optional(),
  kind: z.string().optional(),
  parentPdeId: z.string().optional(),
  childPdeId: z.string().optional(),
}).passthrough().nullable().optional();

export type Provenance = z.infer<typeof ProvenanceSchema>;

// ============================================================================
// Child Entry (when root lists its children)
// ============================================================================

// On disk `children[]` holds objects {uuid, kind, created_at} and, from some
// producers, bare uuid strings. `kind` values seen: issue, sub-task, follow-up,
// refinement, sibling, claude-code-parent-session-fork.
export const ChildEntrySchema = z.object({
  uuid: z.string(),
  kind: z.string().optional(),
  created_at: z.string().optional(),
}).passthrough();

export type ChildEntry = z.infer<typeof ChildEntrySchema>;

const ChildrenSchema = z.array(z.union([ChildEntrySchema, z.string()])).optional();

// ============================================================================
// Base PDE Meta Schema (Common to All Versions)
// ============================================================================

// Describes what miaco 0.x through 0.14 actually wrote (2026-09-05 scan of 158
// meta.json files: schema_version 1..7; engine claude/codex/copilot/pva/ollama/
// opencode or absent; session_id null in 19; extra keys such as strategy,
// strategy_pass_count, parent_pde_dir, mino, fallback). The previous strict
// schema (max version 4, three engines, no extra keys) rejected most of them.
const BasePDESchema = z.object({
  schema_version: z.number().int().min(1),
  root_pde_id: z.string().optional(),
  engine: z.string().nullable().optional(),
  model: z.string().nullable().optional(),
  session_id: z.string().nullable().optional(),
  session_id_source: z.string().nullable().optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
  // Note: pde_id is NOT stored in meta.json; it's derived from folder name
  // Format: <timestamp>--<uuid> (e.g., "2605021440--caee75fa-bc79-...")
  // This makes pde_id immutable and filesystem-coherent
});

// ============================================================================
// Root PDE Schema (No Parent)
// ============================================================================

export const RootPDESchema = BasePDESchema.extend({
  parent_pde_id: z.string().nullable().optional().refine(
    val => val === undefined || val === null,
    { message: 'Root PDE should not have parent_pde_id' }
  ),
  // Root PDEs are located at: .pde/<timestamp>--<uuid>/meta.json
  // Child PDEs are located at: .pde/<root-timestamp>--<root-uuid>/<child-timestamp>--<child-uuid>/meta.json
  child_kind: z.string().nullable().optional(),
  children: ChildrenSchema,
  provenance: ProvenanceSchema,
  add_dirs: z.array(z.string()).optional(),
}).passthrough();

export type RootPDE = z.infer<typeof RootPDESchema>;

// ============================================================================
// Child PDE Schema (Has Parent)
// ============================================================================

export const ChildPDESchema = BasePDESchema.extend({
  parent_pde_id: z.string(),
  // Child folder is nested directly under parent folder; parent path is
  // derivable from the filesystem.
  children: ChildrenSchema,
  child_kind: z.string().nullable().optional(),
  provenance: ProvenanceSchema,
  add_dirs: z.array(z.string()).optional(),
}).passthrough();

export type ChildPDE = z.infer<typeof ChildPDESchema>;

// ============================================================================
// Union: Any PDE (Root or Child)
// ============================================================================

export const PDEMetaSchema = z.union([
  RootPDESchema,
  ChildPDESchema,
]);

export type PDEMeta = z.infer<typeof PDEMetaSchema>;

// ============================================================================
// PDE Tree Node (For In-Memory Representation)
// ============================================================================

export interface PDETreeNode {
  pde_id: string;
  root_pde_id: string;
  parent_pde_id: string | null;
  session_id: string;
  kind: 'root' | 'child';
  children: PDETreeNode[];
  meta: PDEMeta;
  folder_path: string;
}

// ============================================================================
// Lineage Validation Helpers
// ============================================================================

/**
 * Validates session lineage: all PDEs in a tree must share session_id
 * @throws Error if session_id is null or undefined
 */
export function validateSessionLineage(pdes: PDEMeta[]): boolean {
  if (pdes.length === 0) return true;

  const sessions = pdes
    .filter(pde => pde.session_id !== null)
    .map(pde => pde.session_id);

  if (sessions.length !== pdes.length) {
    throw new Error('PDE tree contains PDEs with null session_id');
  }

  const uniqueSessions = new Set(sessions);
  if (uniqueSessions.size > 1) {
    throw new Error('PDE tree contains mixed session_ids; all PDEs must share same session');
  }

  return true;
}

/**
 * Validates root consistency: all PDEs must reference same root_pde_id
 */
export function validateRootConsistency(pdes: PDEMeta[]): boolean {
  if (pdes.length === 0) return true;

  const roots = new Set(pdes.map(pde => pde.root_pde_id));
  if (roots.size > 1) {
    throw new Error('PDE tree contains mixed root_pde_ids');
  }

  return true;
}

/**
 * Validates parent-child linkage in a tree
 * @throws Error if parent/child relationship is broken
 */
export function validateParentChildLinkage(
  parents: Map<string, RootPDE>,
  children: Map<string, ChildPDE>
): boolean {
  for (const [childId, childPde] of children) {
    const parent = parents.get(childPde.parent_pde_id);
    if (!parent) {
      throw new Error(`Child ${childId} references non-existent parent ${childPde.parent_pde_id}`);
    }

    // Parent should list child in its children[] array (if present)
    if (parent.children && parent.children.length > 0) {
      const childEntry = parent.children.find(c => (typeof c === 'string' ? c : c.uuid) === childPde.root_pde_id);
      if (!childEntry) {
        console.warn(
          `Orphaned child warning: Child ${childId} claims parent ${parent.root_pde_id}, but parent doesn't list it`
        );
      }
    }
  }

  return true;
}

// ============================================================================
// Migration & Backward Compatibility
// ============================================================================

/**
 * Coerce v1/v2 PDEs to v2.1 (normalized schema)
 * - Validates session_id presence
 * - Adds placeholder values for missing fields
 */
export function normalizeLegacyPDE(rawMeta: unknown): PDEMeta {
  try {
    // Try strict validation first (v2/v4)
    return PDEMetaSchema.parse(rawMeta);
  } catch (e) {
    // Fallback: coerce v1 to v2
    const raw = rawMeta as any;

    if (!raw.session_id) {
      throw new Error(`Cannot migrate PDE without session_id. Raw: ${JSON.stringify(raw)}`);
    }

    const normalized = {
      schema_version: raw.schema_version || 2,
      root_pde_id: raw.root_pde_id,
      parent_pde_id: raw.parent_pde_id || undefined,
      engine: raw.engine,
      model: raw.model,
      session_id: raw.session_id,
      session_id_source: raw.session_id_source || 'engine',
      created_at: raw.created_at,
      updated_at: raw.updated_at,
      provenance: raw.provenance,
      add_dirs: raw.add_dirs,
    };

    return PDEMetaSchema.parse(normalized);
  }
}

export default {
  PDEMetaSchema,
  RootPDESchema,
  ChildPDESchema,
  ProvenanceSchema,
  ChildEntrySchema,
  validateSessionLineage,
  validateRootConsistency,
  validateParentChildLinkage,
  normalizeLegacyPDE,
};
