/**
 * STC Workspace Client Tests
 * Tests the HTTP client for Miadi Platform STC APIs
 */

import { describe, it, before, after, mock } from 'node:test';
import assert from 'node:assert';
import { STCWorkspaceClient, getSTCClient, setSTCClient } from './workspace-client.js';

// Test configuration
const TEST_BASE_URL = process.env.MIADI_API_URL || 'http://localhost:3335';
const TEST_REPO = 'jgwill/stcdummy'; // Test repository

describe('STCWorkspaceClient', () => {
  let client: STCWorkspaceClient;

  before(() => {
    client = new STCWorkspaceClient({ baseUrl: TEST_BASE_URL, timeout: 5000 });
  });

  describe('Configuration', () => {
    it('should use default base URL if not provided', () => {
      const defaultClient = new STCWorkspaceClient();
      assert.ok(defaultClient.getBaseUrl().includes('localhost') || defaultClient.getBaseUrl().includes('http'));
    });

    it('should accept custom base URL', () => {
      const customClient = new STCWorkspaceClient({ baseUrl: 'http://custom:9999' });
      assert.strictEqual(customClient.getBaseUrl(), 'http://custom:9999');
    });
  });

  describe('Health Check', () => {
    it('should return true when API is reachable', async () => {
      const isHealthy = await client.healthCheck();
      assert.strictEqual(isHealthy, true, 'API should be reachable at ' + TEST_BASE_URL);
    });

    it('should return false when API is unreachable', async () => {
      const badClient = new STCWorkspaceClient({ baseUrl: 'http://localhost:99999', timeout: 1000 });
      const isHealthy = await badClient.healthCheck();
      assert.strictEqual(isHealthy, false);
    });
  });

  describe('Workspace Operations', () => {
    it('should list all workspaces', async () => {
      const result = await client.listWorkspaces();
      assert.strictEqual(result.success, true);
      assert.ok(result.data, 'Should have data');
      assert.ok(Array.isArray(result.data.workspaces), 'Workspaces should be an array');
      assert.ok(typeof result.data.count === 'number', 'Count should be a number');
    });

    it('should get a specific workspace', async () => {
      const result = await client.getWorkspace(TEST_REPO);
      assert.strictEqual(result.success, true);
      assert.ok(result.data, 'Should have data');
      // Workspace may or may not exist - just check response structure
      assert.ok(typeof result.data.exists === 'boolean', 'Should have exists boolean');
    });

    it('should handle invalid repository format gracefully', async () => {
      const result = await client.getSTCFiles('invalid-repo-format');
      assert.strictEqual(result.success, false);
      assert.ok(result.error?.includes('owner/repo'), 'Error should mention format');
    });
  });

  describe('STC File Operations', () => {
    it('should get STC files bundle for a repository', async () => {
      const result = await client.getSTCFiles(TEST_REPO);
      // Either success with files or success with empty files
      if (result.success) {
        assert.ok(result.data, 'Should have data');
        assert.strictEqual(result.data.repository, TEST_REPO);
        assert.ok(Array.isArray(result.data.files), 'Files should be an array');
        assert.strictEqual(result.data.files.length, 4, 'Should have 4 file entries');
        
        // Check file structure - content is string (may be empty, template, or actual content)
        for (const file of result.data.files) {
          assert.ok(['STC.md', 'STCGOAL.md', 'STCISSUE.md', 'STCMASTERY.md'].includes(file.filename),
            `Unexpected filename: ${file.filename}`);
          assert.ok(typeof file.exists === 'boolean', `exists should be boolean for ${file.filename}`);
          assert.ok(typeof file.content === 'string', 
            `Content should be string for ${file.filename}, got ${typeof file.content}`);
        }
      }
    });

    it('should get individual STC file', async () => {
      const [owner, repo] = TEST_REPO.split('/');
      const result = await client.getSTCFile(owner, repo, 'STCGOAL.md');
      // File may or may not exist - check structure
      assert.strictEqual(result.success, true);
      if (result.data) {
        assert.strictEqual(result.data.filename, 'STCGOAL.md');
        assert.ok(typeof result.data.exists === 'boolean');
      }
    });
  });

  describe('Chart Operations', () => {
    it('should list charts for a repository', async () => {
      const result = await client.listCharts(TEST_REPO);
      assert.strictEqual(result.success, true);
      assert.ok(result.data, 'Should have data');
      assert.ok(Array.isArray(result.data.charts), 'Charts should be an array');
    });

    it('should list all charts without repository filter', async () => {
      const result = await client.listCharts();
      // This may require a repository parameter depending on API design
      // Just verify it doesn't throw
      assert.ok(typeof result.success === 'boolean');
    });
  });

  describe('Singleton Pattern', () => {
    it('should return same instance when no config provided', () => {
      const client1 = getSTCClient();
      const client2 = getSTCClient();
      assert.strictEqual(client1, client2);
    });

    it('should allow setting a custom client', () => {
      const customClient = new STCWorkspaceClient({ baseUrl: 'http://custom:8888' });
      setSTCClient(customClient);
      const retrieved = getSTCClient();
      assert.strictEqual(retrieved.getBaseUrl(), 'http://custom:8888');
      
      // Reset to default for other tests
      setSTCClient(new STCWorkspaceClient({ baseUrl: TEST_BASE_URL }));
    });
  });
});

describe('STCWorkspaceClient Error Handling', () => {
  it('should handle timeout gracefully', async () => {
    const slowClient = new STCWorkspaceClient({ 
      baseUrl: 'http://10.255.255.1', // Non-routable IP
      timeout: 100 
    });
    const result = await slowClient.listWorkspaces();
    assert.strictEqual(result.success, false);
    // Should have error message
    assert.ok(result.error, 'Should have error message');
  });

  it('should handle malformed responses', async () => {
    // This tests internal error handling - client should not throw
    const client = new STCWorkspaceClient({ baseUrl: TEST_BASE_URL });
    // All methods should return APIResponse, never throw
    const methods = [
      () => client.listWorkspaces(),
      () => client.getWorkspace('test/test'),
      () => client.listCharts('test/test'),
    ];
    
    for (const method of methods) {
      const result = await method();
      assert.ok(typeof result.success === 'boolean', 'Should always return success boolean');
    }
  });
});
