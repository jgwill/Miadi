import fs from 'fs';
import path from 'path';
import { PDEMetaSchema, PDEMeta, validateSessionLineage, validateRootConsistency } from '@/types/pde';

/**
 * Audit current PDE meta.json state across all .pde/* folders
 * Used for Phase 1, Step 1: inventory all PDEs, detect drift, categorize
 */

export interface AuditResult {
  total_pdes: number;
  schema_distribution: Record<number, number>;
  pde_by_kind: Record<string, string[]>;
  lineage_chains: LineageChain[];
  validation_errors: ValidationError[];
  warnings: string[];
  migration_targets: MigrationTarget[];
}

export interface LineageChain {
  root_id: string;
  root_schema: number;
  children: string[];
  session_id: string | null;
  valid: boolean;
  issues: string[];
}

export interface ValidationError {
  pde_id: string;
  folder: string;
  error: string;
  schema_version: number | null;
}

export interface MigrationTarget {
  pde_id: string;
  folder: string;
  current_schema: number;
  target_schema: number;
  reason: string;
  blocking: boolean;
}

/**
 * Scan all .pde/*/meta.json files and build audit report
 */
export async function auditPDEState(pdeRootDir: string): Promise<AuditResult> {
  const result: AuditResult = {
    total_pdes: 0,
    schema_distribution: {},
    pde_by_kind: {
      'root': [],
      'child': [],
      'orphaned': [],
    },
    lineage_chains: [],
    validation_errors: [],
    warnings: [],
    migration_targets: [],
  };

  // Glob all .pde/*/ folders
  const pdeFolders = fs
    .readdirSync(pdeRootDir)
    .filter(entry => {
      const stat = fs.statSync(path.join(pdeRootDir, entry));
      return stat.isDirectory();
    })
    .sort();

  const pdeMap = new Map<string, any>();
  const parentMap = new Map<string, string[]>(); // root -> [children]

  // First pass: load all meta.json files
  for (const folder of pdeFolders) {
    const metaPath = path.join(pdeRootDir, folder, 'meta.json');

    if (!fs.existsSync(metaPath)) {
      result.warnings.push(`Missing meta.json in ${folder}`);
      continue;
    }

    try {
      const rawMeta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
      result.total_pdes++;

      const schema = rawMeta.schema_version || 0;
      result.schema_distribution[schema] = (result.schema_distribution[schema] || 0) + 1;

      // Validate against schema
      try {
        const parsed = PDEMetaSchema.parse(rawMeta);
        pdeMap.set(rawMeta.root_pde_id, {
          pde_id: rawMeta.root_pde_id,
          folder,
          meta: parsed,
          schema: schema,
          parent: rawMeta.parent_pde_id || null,
          children: rawMeta.children || [],
        });

        // Track parent-child relationships for lineage chains
        const root = rawMeta.root_pde_id;
        if (!parentMap.has(root)) {
          parentMap.set(root, []);
        }
        if (rawMeta.parent_pde_id) {
          const parentRoot = rawMeta.root_pde_id;
          if (!parentMap.has(parentRoot)) {
            parentMap.set(parentRoot, []);
          }
        }

        // Classify as root or child
        if (!rawMeta.parent_pde_id) {
          result.pde_by_kind['root'].push(folder);
        } else {
          result.pde_by_kind['child'].push(folder);
        }
      } catch (validationError) {
        result.validation_errors.push({
          pde_id: rawMeta.root_pde_id || 'unknown',
          folder,
          error: (validationError as any).message || String(validationError),
          schema_version: schema,
        });
      }
    } catch (parseError) {
      result.validation_errors.push({
        pde_id: 'unknown',
        folder,
        error: `Invalid JSON: ${(parseError as any).message}`,
        schema_version: null,
      });
    }
  }

  // Second pass: build lineage chains and identify migration targets
  const visited = new Set<string>();

  for (const [rootId, pde] of pdeMap) {
    if (visited.has(rootId)) continue;

    const chain: LineageChain = {
      root_id: rootId,
      root_schema: pde.schema,
      children: [],
      session_id: pde.meta.session_id,
      valid: true,
      issues: [],
    };

    // Find all children of this root
    for (const [id, otherPde] of pdeMap) {
      if (otherPde.meta.root_pde_id === rootId && otherPde.meta.root_pde_id !== id) {
        chain.children.push(otherPde.folder);

        // Validate session consistency
        if (otherPde.meta.session_id !== chain.session_id) {
          chain.valid = false;
          chain.issues.push(`Child ${otherPde.folder} has different session_id`);
        }
      }
    }

    result.lineage_chains.push(chain);
    visited.add(rootId);

    // Determine migration targets
    if (pde.schema < 4 && chain.valid) {
      result.migration_targets.push({
        pde_id: rootId,
        folder: pde.folder,
        current_schema: pde.schema,
        target_schema: 4,
        reason: 'Valid chain, upgrade to v4 for full lineage enforcement',
        blocking: false,
      });
    } else if (!chain.valid) {
      result.migration_targets.push({
        pde_id: rootId,
        folder: pde.folder,
        current_schema: pde.schema,
        target_schema: -1,
        reason: `Invalid chain: ${chain.issues.join('; ')}`,
        blocking: true,
      });
    }
  }

  return result;
}

/**
 * Print audit report to console (for debugging)
 */
export function printAuditReport(result: AuditResult): void {
  console.log('\n=== PDE Audit Report ===\n');

  console.log(`Total PDEs: ${result.total_pdes}`);
  console.log('Schema Distribution:');
  for (const [schema, count] of Object.entries(result.schema_distribution)) {
    const pct = ((count / result.total_pdes) * 100).toFixed(1);
    console.log(`  v${schema}: ${count} (${pct}%)`);
  }

  console.log('\nPDE Classification:');
  console.log(`  Root PDEs: ${result.pde_by_kind['root'].length}`);
  console.log(`  Child PDEs: ${result.pde_by_kind['child'].length}`);

  if (result.lineage_chains.length > 0) {
    console.log('\nLineage Chains:');
    for (const chain of result.lineage_chains) {
      const status = chain.valid ? '✓' : '✗';
      console.log(`  ${status} Root: ${chain.root_id.substring(0, 8)}...`);
      console.log(`     Children: ${chain.children.length}`);
      if (chain.issues.length > 0) {
        console.log(`     Issues: ${chain.issues.join('; ')}`);
      }
    }
  }

  if (result.validation_errors.length > 0) {
    console.log('\nValidation Errors:');
    for (const err of result.validation_errors) {
      console.log(`  ✗ ${err.folder}: ${err.error}`);
    }
  }

  if (result.migration_targets.length > 0) {
    console.log('\nMigration Targets:');
    for (const target of result.migration_targets) {
      const block = target.blocking ? '[BLOCKING]' : '[OK]';
      console.log(`  ${block} ${target.folder}: v${target.current_schema} → v${target.target_schema}`);
      console.log(`     Reason: ${target.reason}`);
    }
  }

  if (result.warnings.length > 0) {
    console.log('\nWarnings:');
    for (const warn of result.warnings) {
      console.log(`  ⚠ ${warn}`);
    }
  }

  console.log('\n');
}

export default { auditPDEState, printAuditReport };
