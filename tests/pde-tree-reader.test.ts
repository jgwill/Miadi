import { describe, it, expect } from 'vitest';
import path from 'path';
import {
  readTree,
  readTreeAuto,
  readTreeLegacy,
  walkTree,
  harvestArtifacts,
  validateTree,
  extractPDEId,
  readPDEMeta,
  printTree,
} from '@/lib/pde/tree-reader';

/**
 * PDE Tree-Reader Tests
 *
 * Test fixtures:
 * - Chain 5 (nested v4): .pde/2605021130--1d3b9dec.../2605021440--caee75fa.../
 * - Legacy flat (v2): .pde/2604291405--c8768ccc.../
 */

const TEST_PDE_ROOT = '/a/src/Miadi-18/.pde';
const CHAIN5_ROOT = path.join(TEST_PDE_ROOT, '2605021130--1d3b9dec-0c8d-43dc-b477-f0a082b51bda');
const CHAIN5_CHILD = path.join(CHAIN5_ROOT, '2605021440--caee75fa-bc79-4d6b-8cab-5accbbd15c5f');

describe('PDE Tree-Reader', () => {
  describe('extractPDEId', () => {
    it('should extract pde_id from folder name', () => {
      const id = extractPDEId(CHAIN5_ROOT);
      expect(id).toBe('2605021130--1d3b9dec-0c8d-43dc-b477-f0a082b51bda');
    });

    it('should throw on invalid format', () => {
      expect(() => extractPDEId('/path/to/invalid-folder')).toThrow();
    });
  });

  describe('readPDEMeta', () => {
    it('should read and parse meta.json from Chain 5 root', async () => {
      const meta = await readPDEMeta(path.join(CHAIN5_ROOT, 'meta.json'));
      expect(meta.root_pde_id).toBe('1d3b9dec-0c8d-43dc-b477-f0a082b51bda');
      expect(meta.schema_version).toBe(4);
      expect(meta.session_id).toBe('c42f6a3b-eb9d-4cad-8519-7d39eaf60a25');
    });

    it('should read meta.json from Chain 5 child', async () => {
      const meta = await readPDEMeta(path.join(CHAIN5_CHILD, 'meta.json'));
      expect(meta.parent_pde_id).toBe('1d3b9dec-0c8d-43dc-b477-f0a082b51bda');
      expect(meta.root_pde_id).toBe('1d3b9dec-0c8d-43dc-b477-f0a082b51bda');
      expect(meta.session_id).toBe('c42f6a3b-eb9d-4cad-8519-7d39eaf60a25'); // Same as root
    });

    it('should throw on missing meta.json', async () => {
      await expect(readPDEMeta('/nonexistent/meta.json')).rejects.toThrow();
    });
  });

  describe('readTree (Nested Structure)', () => {
    it('should read Chain 5 root PDE', async () => {
      const tree = await readTree(CHAIN5_ROOT);

      expect(tree.pde_id).toBe('2605021130--1d3b9dec-0c8d-43dc-b477-f0a082b51bda');
      expect(tree.root_pde_id).toBe('1d3b9dec-0c8d-43dc-b477-f0a082b51bda');
      expect(tree.kind).toBe('root');
      expect(tree.depth).toBe(0);
      expect(tree.children.length).toBeGreaterThan(0); // Has children
    });

    it('should read Chain 5 with nested children', async () => {
      const tree = await readTree(CHAIN5_ROOT);

      expect(tree.children.length).toBe(1);
      const child = tree.children[0];

      expect(child.pde_id).toBe('2605021440--caee75fa-bc79-4d6b-8cab-5accbbd15c5f');
      expect(child.parent_pde_id).toBe('1d3b9dec-0c8d-43dc-b477-f0a082b51bda');
      expect(child.kind).toBe('child');
      expect(child.depth).toBe(1);
    });

    it('should extract artifacts from PDE folder', async () => {
      const artifacts = await harvestArtifacts(CHAIN5_ROOT);
      expect(artifacts.length).toBeGreaterThan(0);

      // Check artifact types
      const hasMD = artifacts.some(a => a.kind === 'markdown');
      const hasJSON = artifacts.some(a => a.kind === 'json');
      expect(hasMD || hasJSON).toBe(true);
    });
  });

  describe('validateTree (Session Lineage)', () => {
    it('should validate Chain 5 session lineage as pure', async () => {
      const tree = await readTree(CHAIN5_ROOT);
      const validation = validateTree(tree);

      expect(validation.valid).toBe(true);
      expect(validation.session_lineage_pure).toBe(true);
      expect(validation.root_consistent).toBe(true);
      expect(validation.errors.length).toBe(0);
    });

    it('should have matching session_ids across tree', async () => {
      const tree = await readTree(CHAIN5_ROOT);

      const rootSession = tree.session_id;
      tree.children.forEach(child => {
        expect(child.session_id).toBe(rootSession);
      });
    });
  });

  describe('walkTree', () => {
    it('should visit all nodes in breadth-first order', async () => {
      const tree = await readTree(CHAIN5_ROOT);
      const visited: string[] = [];

      await walkTree(tree, async node => {
        visited.push(node.pde_id);
      });

      expect(visited.length).toBeGreaterThan(1);
      expect(visited[0]).toBe(tree.pde_id); // Root is first
      expect(visited).toContain(tree.children[0].pde_id); // Child is included
    });
  });

  describe('readTreeAuto', () => {
    it('should read tree by path', async () => {
      const tree = await readTreeAuto(CHAIN5_ROOT);
      expect(tree.kind).toBe('root');
      expect(tree.children.length).toBeGreaterThan(0);
    });

    it('should read tree by UUID prefix', async () => {
      const tree = await readTreeAuto('1d3b9dec', TEST_PDE_ROOT);
      expect(tree.root_pde_id).toBe('1d3b9dec-0c8d-43dc-b477-f0a082b51bda');
    });

    it('should throw on missing PDE', async () => {
      await expect(readTreeAuto('nonexistent-uuid', TEST_PDE_ROOT)).rejects.toThrow();
    });
  });

  describe('printTree', () => {
    it('should generate readable tree output', async () => {
      const tree = await readTree(CHAIN5_ROOT);
      const output = printTree(tree);

      expect(output).toContain('📦'); // Root marker
      expect(output).toContain(tree.pde_id);
      expect(output).toContain('root:');
      expect(output).toContain('session:');

      if (tree.children.length > 0) {
        expect(output).toContain('📄'); // Child marker
      }
    });
  });

  describe('Legacy Backward Compat', () => {
    it('should read legacy flat PDEs with glob fallback', async () => {
      // Legacy v2 PDE in flat structure: .pde/2604291405--c8768ccc.../
      const legacyTree = await readTreeLegacy('c8768ccc', TEST_PDE_ROOT);

      if (legacyTree) {
        // Legacy PDEs should still be readable
        expect(legacyTree.root_pde_id).toContain('c8768ccc');
        expect(legacyTree.kind).toBe('root');
      }
    });
  });

  describe('Integration: Full Workflow', () => {
    it('should read, validate, and print Chain 5 end-to-end', async () => {
      // 1. Read the tree
      const tree = await readTree(CHAIN5_ROOT);
      expect(tree.children.length).toBeGreaterThan(0);

      // 2. Validate lineage
      const validation = validateTree(tree);
      expect(validation.valid).toBe(true);

      // 3. Walk and collect pde_ids
      const allIds: string[] = [];
      await walkTree(tree, async node => {
        allIds.push(node.pde_id);
      });
      expect(allIds.length).toBeGreaterThan(1);

      // 4. Print for human inspection
      const output = printTree(tree);
      expect(output.length).toBeGreaterThan(0);

      console.log('Chain 5 Tree Output:\n' + output);
    });
  });
});
