/**
 * Engine Features Tests
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { 
  ENGINE_FEATURES,
  supportsFeature, 
  requiresFeature, 
  getEngineCapabilities 
} from './features.js';

describe('Engine Features', () => {
  describe('ENGINE_FEATURES constant', () => {
    it('should have all required engines', () => {
      const engines = Object.keys(ENGINE_FEATURES);
      assert.ok(engines.includes('claude'), 'Should have claude');
      assert.ok(engines.includes('gemini'), 'Should have gemini');
      assert.ok(engines.includes('copilot'), 'Should have copilot');
      assert.ok(engines.includes('ollama'), 'Should have ollama');
    });

    it('should define all feature flags for each engine', () => {
      const requiredFeatures = ['charts', 'mcp', 'webUI', 'multiChart', 'sessionPersistence'];
      for (const engine of Object.keys(ENGINE_FEATURES)) {
        for (const feature of requiredFeatures) {
          assert.ok(
            typeof ENGINE_FEATURES[engine as keyof typeof ENGINE_FEATURES][feature as keyof typeof ENGINE_FEATURES.claude] === 'boolean',
            `${engine} should have ${feature} as boolean`
          );
        }
      }
    });
  });

  describe('supportsFeature', () => {
    it('should return true for claude charts', () => {
      assert.strictEqual(supportsFeature('claude', 'charts'), true);
    });

    it('should return false for gemini charts', () => {
      assert.strictEqual(supportsFeature('gemini', 'charts'), false);
    });

    it('should return true for claude mcp', () => {
      assert.strictEqual(supportsFeature('claude', 'mcp'), true);
    });

    it('should return false for ollama sessionPersistence', () => {
      assert.strictEqual(supportsFeature('ollama', 'sessionPersistence'), false);
    });

    it('should return true for gemini sessionPersistence', () => {
      assert.strictEqual(supportsFeature('gemini', 'sessionPersistence'), true);
    });
  });

  describe('requiresFeature', () => {
    it('should not throw for claude charts', () => {
      assert.doesNotThrow(() => {
        requiresFeature('claude', 'charts');
      });
    });

    it('should throw for gemini charts', () => {
      assert.throws(
        () => { requiresFeature('gemini', 'charts'); },
        /Chart operations not available with gemini engine/
      );
    });

    it('should throw for ollama mcp', () => {
      assert.throws(
        () => { requiresFeature('ollama', 'mcp'); },
        /MCP protocol not available with ollama engine/
      );
    });

    it('should include supported engines in error message', () => {
      try {
        requiresFeature('gemini', 'mcp');
        assert.fail('Should have thrown');
      } catch (err) {
        const message = (err as Error).message;
        assert.ok(message.includes('claude'), 'Error should mention claude as supported');
      }
    });
  });

  describe('getEngineCapabilities', () => {
    it('should return claude capabilities', () => {
      const caps = getEngineCapabilities('claude');
      assert.strictEqual(caps.charts, true);
      assert.strictEqual(caps.mcp, true);
      assert.strictEqual(caps.webUI, true);
      assert.strictEqual(caps.multiChart, true);
      assert.strictEqual(caps.sessionPersistence, true);
    });

    it('should return gemini capabilities', () => {
      const caps = getEngineCapabilities('gemini');
      assert.strictEqual(caps.charts, false);
      assert.strictEqual(caps.mcp, false);
      assert.strictEqual(caps.sessionPersistence, true);
    });

    it('should return ollama capabilities', () => {
      const caps = getEngineCapabilities('ollama');
      assert.strictEqual(caps.charts, false);
      assert.strictEqual(caps.sessionPersistence, false);
    });
  });
});
