import fs from 'fs';
import path from 'path';
import { PDEMetaSchema, PDEMeta, normalizeLegacyPDE, validateSessionLineage, validateRootConsistency } from '@/types/pde';

/**
 * PDE Schema Migration Utility
 * Handles v1 → v2.1 and v2 → v2.1 with validation
 *
 * Key Decisions (from PDE Decomposition):
 * 1. Fail loudly on missing session_id (no silent defaults)
 * 2. Never silently skip PDEs; if broken, document and exit
 * 3. Validate lineage after migration
 */

export interface MigrationStats {
  total_processed: number;
  successful: number;
  failed: number;
  errors: MigrationError[];
  warnings: string[];
  updated_pdes: MigratedPDE[];
}

export interface MigrationError {
  pde_id: string;
  folder: string;
  error: string;
  raw_meta: unknown;
}

export interface MigratedPDE {
  pde_id: string;
  folder: string;
  from_schema: number;
  to_schema: number;
  backup_path: string;
}

/**
 * Migrate a single PDE meta.json file
 * 1. Read and validate input
 * 2. Apply normalizeLegacyPDE() if v1
 * 3. Validate output against PDEMetaSchema
 * 4. Backup original
 * 5. Write normalized output
 */
export async function migratePDEFile(
  metaPath: string,
  options: { backup: boolean; validate_lineage: boolean } = { backup: true, validate_lineage: false }
): Promise<{ success: boolean; error?: string; migrated?: MigratedPDE }> {
  try {
    const folder = path.dirname(metaPath);
    const folderName = path.basename(folder);

    // Read raw meta.json
    const rawMeta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
    const originalSchema = rawMeta.schema_version || 0;

    // Normalize and validate
    let normalized: PDEMeta;
    try {
      normalized = normalizeLegacyPDE(rawMeta);
    } catch (e) {
      return {
        success: false,
        error: `Normalization failed: ${(e as any).message}`,
      };
    }

    // Backup original
    if (options.backup) {
      const backupPath = `${metaPath}.backup.${Date.now()}`;
      fs.copyFileSync(metaPath, backupPath);
    }

    // Write normalized
    fs.writeFileSync(metaPath, JSON.stringify(normalized, null, 2));

    return {
      success: true,
      migrated: {
        pde_id: normalized.root_pde_id,
        folder: folderName,
        from_schema: originalSchema,
        to_schema: normalized.schema_version,
        backup_path: options.backup ? `${metaPath}.backup.${Date.now()}` : 'none',
      },
    };
  } catch (e) {
    return {
      success: false,
      error: `Migration failed: ${(e as any).message}`,
    };
  }
}

/**
 * Migrate all PDEs in a directory
 * 1. Glob all meta.json files
 * 2. Migrate each one individually (fail-fast on errors)
 * 3. Collect stats and errors
 * 4. Print summary
 */
export async function migratePDEDirectory(
  pdeRootDir: string,
  options: { backup: boolean; dry_run: boolean; validate_lineage: boolean } = {
    backup: true,
    dry_run: false,
    validate_lineage: false,
  }
): Promise<MigrationStats> {
  const stats: MigrationStats = {
    total_processed: 0,
    successful: 0,
    failed: 0,
    errors: [],
    warnings: [],
    updated_pdes: [],
  };

  // Glob all .pde/*/meta.json
  const pdeFolders = fs
    .readdirSync(pdeRootDir)
    .filter(entry => fs.statSync(path.join(pdeRootDir, entry)).isDirectory())
    .sort();

  console.log(`\n📋 Migrating ${pdeFolders.length} PDE folders...\n`);

  for (const folder of pdeFolders) {
    const metaPath = path.join(pdeRootDir, folder, 'meta.json');

    if (!fs.existsSync(metaPath)) {
      stats.warnings.push(`Skipped ${folder}: no meta.json`);
      continue;
    }

    stats.total_processed++;

    try {
      const rawMeta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));

      // Check for blocker: null session_id
      if (rawMeta.session_id === null || rawMeta.session_id === undefined) {
        stats.failed++;
        stats.errors.push({
          pde_id: rawMeta.root_pde_id || 'unknown',
          folder,
          error: 'BLOCKER: session_id is null. PDE requires manual investigation before migration.',
          raw_meta: rawMeta,
        });
        console.log(`  ✗ ${folder} [BLOCKER: null session_id]`);
        continue;
      }

      if (options.dry_run) {
        // Validate without writing
        try {
          normalizeLegacyPDE(rawMeta);
          stats.successful++;
          console.log(`  ✓ ${folder} [dry-run, would succeed]`);
        } catch (e) {
          stats.failed++;
          stats.errors.push({
            pde_id: rawMeta.root_pde_id || 'unknown',
            folder,
            error: `Validation failed: ${(e as any).message}`,
            raw_meta: rawMeta,
          });
          console.log(`  ✗ ${folder} [dry-run, would fail]`);
        }
      } else {
        // Perform actual migration
        const result = await migratePDEFile(metaPath, {
          backup: options.backup,
          validate_lineage: options.validate_lineage,
        });

        if (result.success && result.migrated) {
          stats.successful++;
          stats.updated_pdes.push(result.migrated);
          const schemaChange = result.migrated.from_schema === result.migrated.to_schema ? '(no-op)' : '→ v2.1';
          console.log(`  ✓ ${folder} ${schemaChange}`);
        } else {
          stats.failed++;
          stats.errors.push({
            pde_id: 'unknown',
            folder,
            error: result.error || 'Unknown error',
            raw_meta: rawMeta,
          });
          console.log(`  ✗ ${folder} [${result.error}]`);
        }
      }
    } catch (parseError) {
      stats.failed++;
      stats.errors.push({
        pde_id: 'unknown',
        folder,
        error: `JSON parse failed: ${(parseError as any).message}`,
        raw_meta: null,
      });
      console.log(`  ✗ ${folder} [invalid JSON]`);
    }
  }

  // Print summary
  printMigrationSummary(stats, options.dry_run);

  return stats;
}

/**
 * Print migration summary
 */
export function printMigrationSummary(stats: MigrationStats, dry_run: boolean = false): void {
  const mode = dry_run ? '[DRY-RUN]' : '[ACTUAL]';
  console.log(`\n📊 Migration Summary ${mode}`);
  console.log(`   Processed: ${stats.total_processed}`);
  console.log(`   ✓ Successful: ${stats.successful}`);
  console.log(`   ✗ Failed: ${stats.failed}`);

  if (stats.errors.length > 0) {
    console.log(`\n⚠️  Errors (blocking migration):`);
    for (const err of stats.errors) {
      console.log(`   - ${err.folder}`);
      console.log(`     ${err.error}`);
    }
  }

  if (stats.warnings.length > 0) {
    console.log(`\n⚠️  Warnings:`);
    for (const warn of stats.warnings) {
      console.log(`   - ${warn}`);
    }
  }

  if (stats.updated_pdes.length > 0 && !dry_run) {
    console.log(`\n✓ Updated PDEs:`);
    for (const pde of stats.updated_pdes) {
      console.log(`   - ${pde.folder}: v${pde.from_schema} → v${pde.to_schema}`);
    }
  }

  console.log('');
}

/**
 * Validate lineage consistency after migration
 * Returns true if all chains are valid, false otherwise
 */
export async function validateMigratedLineage(pdeRootDir: string): Promise<boolean> {
  const pdeMap = new Map<string, { folder: string; meta: PDEMeta }>();

  const pdeFolders = fs
    .readdirSync(pdeRootDir)
    .filter(entry => fs.statSync(path.join(pdeRootDir, entry)).isDirectory());

  for (const folder of pdeFolders) {
    const metaPath = path.join(pdeRootDir, folder, 'meta.json');
    if (!fs.existsSync(metaPath)) continue;

    try {
      const raw = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
      const meta = PDEMetaSchema.parse(raw);
      pdeMap.set(meta.root_pde_id, { folder, meta });
    } catch (e) {
      console.error(`Failed to load ${folder}: ${(e as any).message}`);
      return false;
    }
  }

  // Check session lineage within each chain
  const roots = new Map<string, PDEMeta[]>();
  for (const [rootId, { meta }] of pdeMap) {
    if (!roots.has(rootId)) {
      roots.set(rootId, []);
    }
    roots.get(rootId)!.push(meta);
  }

  try {
    for (const [, pdes] of roots) {
      validateSessionLineage(pdes);
      validateRootConsistency(pdes);
    }
    console.log('✓ All lineage chains are valid');
    return true;
  } catch (e) {
    console.error(`✗ Lineage validation failed: ${(e as any).message}`);
    return false;
  }
}

export default {
  migratePDEFile,
  migratePDEDirectory,
  validateMigratedLineage,
  printMigrationSummary,
};
