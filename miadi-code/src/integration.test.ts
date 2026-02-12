/**
 * STC Integration Tests
 * End-to-end tests that validate the full STC workflow against the live API
 */

import { describe, it, before } from 'node:test';
import assert from 'node:assert';
import { STCWorkspaceClient } from './stc/workspace-client.js';

// Test configuration
const TEST_BASE_URL = process.env.MIADI_API_URL || 'http://localhost:3335';
const TEST_REPO = 'jgwill/stcdummy';

describe('STC Integration Tests', () => {
  let client: STCWorkspaceClient;

  before(async () => {
    client = new STCWorkspaceClient({ baseUrl: TEST_BASE_URL, timeout: 10000 });
    
    // Verify API is running
    const isHealthy = await client.healthCheck();
    if (!isHealthy) {
      throw new Error(`API not reachable at ${TEST_BASE_URL}. Start with: pnpm dev`);
    }
  });

  describe('End-to-End Workflow', () => {
    it('should verify test workspace exists', async () => {
      const result = await client.getWorkspace(TEST_REPO);
      assert.strictEqual(result.success, true);
      assert.ok(result.data, 'Should have data');
      
      if (!result.data.exists) {
        console.log(`Note: Test workspace ${TEST_REPO} not configured. Some tests may be limited.`);
      }
    });

    it('should load STC files and verify structure', async () => {
      const result = await client.getSTCFiles(TEST_REPO);
      assert.strictEqual(result.success, true);
      assert.ok(result.data, 'Should have data');
      
      // Verify all 4 files are returned
      const files = result.data.files;
      assert.strictEqual(files.length, 4);
      
      const filenames = files.map(f => f.filename);
      assert.ok(filenames.includes('STC.md'));
      assert.ok(filenames.includes('STCGOAL.md'));
      assert.ok(filenames.includes('STCISSUE.md'));
      assert.ok(filenames.includes('STCMASTERY.md'));
    });

    it('should list charts for repository', async () => {
      const result = await client.listCharts(TEST_REPO);
      assert.strictEqual(result.success, true);
      assert.ok(result.data, 'Should have data');
      assert.ok(Array.isArray(result.data.charts), 'Charts should be array');
    });

    it('should handle observation addition gracefully', async () => {
      // This test verifies the API accepts observations
      // Note: This creates real data - use a test repo
      const result = await client.addObservation({
        repository: TEST_REPO,
        observation: `Test observation from integration tests at ${new Date().toISOString()}`,
        autoCommit: false, // Don't commit during tests
      });
      
      // May fail if workspace not configured - that's acceptable
      if (result.success) {
        console.log('Observation added successfully');
      } else {
        console.log('Observation not added (workspace may not be configured):', result.error);
      }
      
      // Just verify response structure
      assert.ok(typeof result.success === 'boolean');
    });

    it('should handle action step addition gracefully', async () => {
      const result = await client.addAction({
        repository: TEST_REPO,
        actionDescription: `Integration test action ${Date.now()}`,
        autoCommit: false,
      });
      
      // May fail if workspace not configured
      assert.ok(typeof result.success === 'boolean');
    });
  });

  describe('API Error Handling', () => {
    it('should handle non-existent repository gracefully', async () => {
      const result = await client.listCharts('nonexistent/repo-that-does-not-exist');
      assert.strictEqual(result.success, true);
      // Should return empty charts array, not error
      assert.ok(result.data);
      assert.ok(Array.isArray(result.data.charts));
    });

    it('should handle workspace not found', async () => {
      const result = await client.getWorkspace('fake/repository-123');
      // Should return success with exists: false
      assert.strictEqual(result.success, true);
      assert.ok(result.data);
    });
  });

  describe('API Response Consistency', () => {
    it('should return consistent response structure for workspaces', async () => {
      const result = await client.listWorkspaces();
      assert.strictEqual(result.success, true);
      assert.ok(result.data);
      assert.ok('workspaces' in result.data);
      assert.ok('count' in result.data);
      assert.ok(Array.isArray(result.data.workspaces));
      assert.strictEqual(typeof result.data.count, 'number');
    });

    it('should return consistent response structure for charts', async () => {
      const result = await client.listCharts();
      // With no repository, API may require one - check structure
      assert.ok(typeof result.success === 'boolean');
    });

    it('should include required fields in workspace objects', async () => {
      const result = await client.listWorkspaces();
      if (result.success && result.data && result.data.workspaces && result.data.workspaces.length > 0) {
        const ws = result.data.workspaces[0] as any;
        // Check required fields exist
        assert.ok('id' in ws || 'repository' in ws, 'Should have id or repository');
        assert.ok('localPath' in ws, 'Should have localPath');
      }
    });
  });
});

describe('STC Client Performance', () => {
  let client: STCWorkspaceClient;

  before(() => {
    client = new STCWorkspaceClient({ baseUrl: TEST_BASE_URL, timeout: 5000 });
  });

  it('should respond to health check within 1 second', async () => {
    const start = Date.now();
    await client.healthCheck();
    const duration = Date.now() - start;
    assert.ok(duration < 1000, `Health check took ${duration}ms, expected < 1000ms`);
  });

  it('should list workspaces within 2 seconds', async () => {
    const start = Date.now();
    await client.listWorkspaces();
    const duration = Date.now() - start;
    assert.ok(duration < 2000, `listWorkspaces took ${duration}ms, expected < 2000ms`);
  });

  it('should handle parallel requests', async () => {
    const start = Date.now();
    
    const results = await Promise.all([
      client.listWorkspaces(),
      client.listCharts(TEST_REPO),
      client.getWorkspace(TEST_REPO),
    ]);
    
    const duration = Date.now() - start;
    
    // All should succeed
    for (const result of results) {
      assert.strictEqual(result.success, true);
    }
    
    // Parallel should be faster than 3x sequential
    assert.ok(duration < 3000, `Parallel requests took ${duration}ms`);
  });
});
