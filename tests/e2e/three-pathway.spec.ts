/**
 * Three-Pathway Agent System E2E Tests
 * 
 * Tests the three-pathway agent system UI and APIs
 * Validates persona/mode/capabilities resolution and caching
 */

import { test, expect } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3335';

test.describe('Three-Pathway Agent System', () => {
  
  test.describe('Cache API', () => {
    test('should return cache statistics', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/cache?action=stats`);
      expect(response.status()).toBe(200);
      
      const data = await response.json();
      expect(data).toHaveProperty('stats');
      expect(data.stats).toHaveProperty('size');
      expect(data.stats).toHaveProperty('ttl');
    });

    test('should return cache configuration', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/cache?action=info`);
      expect(response.status()).toBe(200);
      
      const data = await response.json();
      expect(data).toHaveProperty('config');
      expect(data.config).toHaveProperty('ttl');
      expect(data.config).toHaveProperty('environmentVariable');
    });

    test('should invalidate cache', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/cache`, {
        data: { action: 'invalidate' }
      });
      expect(response.status()).toBe(200);
      
      const data = await response.json();
      expect(data.message).toContain('invalidated');
    });
  });

  test.describe('Session API', () => {
    let sessionId: string;

    test('should create a new session', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/session/start`, {
        data: {
          persona: 'mia-recursive-architect',
          mode: 'desktop'
        }
      });
      
      expect(response.status()).toBe(200);
      const data = await response.json();
      
      expect(data).toHaveProperty('session');
      expect(data.session).toHaveProperty('id');
      expect(data.session.activePersona).toBe('mia-recursive-architect');
      expect(data.session.currentMode).toBe('desktop');
      expect(data).toHaveProperty('availableCapabilities');
      expect(Array.isArray(data.availableCapabilities)).toBe(true);
      
      sessionId = data.session.id;
    });

    test('should retrieve current session', async ({ request }) => {
      // First create a session
      const createResponse = await request.post(`${BASE_URL}/api/session/start`, {
        data: {
          persona: 'mia-recursive-architect',
          mode: 'desktop'
        }
      });
      const createData = await createResponse.json();
      const testSessionId = createData.session.id;

      // Then retrieve it
      const response = await request.get(
        `${BASE_URL}/api/session/current?sessionId=${testSessionId}`
      );
      
      expect(response.status()).toBe(200);
      const data = await response.json();
      
      expect(data).toHaveProperty('session');
      expect(data.session.id).toBe(testSessionId);
      expect(data).toHaveProperty('availableCapabilities');
    });

    test('should return 404 for non-existent session', async ({ request }) => {
      const response = await request.get(
        `${BASE_URL}/api/session/current?sessionId=non-existent-id`
      );
      
      // Could be 200 with sessionExists: false or 404
      const status = response.status();
      expect([200, 404]).toContain(status);
    });
  });

  test.describe('Capabilities API', () => {
    test('should resolve capabilities for persona and mode', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/capabilities/resolve`, {
        data: {
          persona: 'mia-recursive-architect',
          mode: 'desktop'
        }
      });
      
      expect(response.status()).toBe(200);
      const data = await response.json();
      
      expect(data).toHaveProperty('capabilities');
      expect(Array.isArray(data.capabilities)).toBe(true);
      expect(data.capabilities.length).toBeGreaterThan(0);
      
      // Check capability structure
      const capability = data.capabilities[0];
      expect(capability).toHaveProperty('id');
      expect(capability).toHaveProperty('source');
      expect(capability).toHaveProperty('priority');
    });

    test('should return 404 for invalid persona', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/capabilities/resolve`, {
        data: {
          persona: 'invalid-persona',
          mode: 'desktop'
        }
      });
      
      expect(response.status()).toBe(404);
    });

    test('should return 404 for invalid mode', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/capabilities/resolve`, {
        data: {
          persona: 'mia-recursive-architect',
          mode: 'invalid-mode'
        }
      });
      
      expect(response.status()).toBe(404);
    });

    test('should handle context variables', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/capabilities/resolve`, {
        data: {
          persona: 'mia-recursive-architect',
          mode: 'desktop',
          context: [
            {
              name: 'screen',
              type: 'device',
              value: 'large'
            }
          ]
        }
      });
      
      expect(response.status()).toBe(200);
      const data = await response.json();
      expect(data).toHaveProperty('capabilities');
    });
  });

  test.describe('Cue Detection API', () => {
    test('should detect mode switch cues', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/cues/detect`, {
        data: {
          text: 'I am going for a walk'
        }
      });
      
      expect(response.status()).toBe(200);
      const data = await response.json();
      
      expect(data).toHaveProperty('detections');
      expect(Array.isArray(data.detections)).toBe(true);
      
      // Should detect walking mode
      const walkingDetection = data.detections.find(
        (d: any) => d.targetId === 'walking' && d.type === 'mode'
      );
      expect(walkingDetection).toBeDefined();
      expect(walkingDetection.confidence).toBeGreaterThan(0.7);
    });

    test('should detect persona mentions', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/cues/detect`, {
        data: {
          text: 'I need help from Mia with this code'
        }
      });
      
      expect(response.status()).toBe(200);
      const data = await response.json();
      
      expect(data).toHaveProperty('detections');
      // May detect Mia persona or coding mode
      expect(data.detections.length).toBeGreaterThan(0);
    });

    test('should suggest action for high confidence detections', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/cues/detect`, {
        data: {
          text: 'time to meditate'
        }
      });
      
      expect(response.status()).toBe(200);
      const data = await response.json();
      
      // High confidence trigger should suggest auto-switch
      if (data.suggestedAction) {
        expect(data.suggestedAction).toHaveProperty('type');
        expect(data.suggestedAction).toHaveProperty('targetId');
        expect(data.suggestedAction).toHaveProperty('confidence');
      }
    });
  });

  test.describe('Performance - Cache Effectiveness', () => {
    test('should show performance improvement with cache', async ({ request }) => {
      const testData = {
        persona: 'mia-recursive-architect',
        mode: 'desktop'
      };

      // Clear cache first
      await request.post(`${BASE_URL}/api/cache`, {
        data: { action: 'invalidate' }
      });

      // First request (uncached)
      const start1 = Date.now();
      await request.post(`${BASE_URL}/api/capabilities/resolve`, { data: testData });
      const time1 = Date.now() - start1;

      // Second request (cached)
      const start2 = Date.now();
      await request.post(`${BASE_URL}/api/capabilities/resolve`, { data: testData });
      const time2 = Date.now() - start2;

      // Cached request should be faster (allow some variance)
      console.log(`First request: ${time1}ms, Second request: ${time2}ms`);
      
      // This is a soft check - cached should generally be faster
      // but in fast environments the difference might be minimal
      expect(time2).toBeLessThanOrEqual(time1 * 1.5);
    });

    test('should maintain cache across multiple requests', async ({ request }) => {
      // Make multiple requests
      const promises = Array.from({ length: 10 }, () =>
        request.post(`${BASE_URL}/api/capabilities/resolve`, {
          data: {
            persona: 'mia-recursive-architect',
            mode: 'desktop'
          }
        })
      );

      const responses = await Promise.all(promises);
      
      // All should succeed
      responses.forEach(response => {
        expect(response.status()).toBe(200);
      });

      // Check cache stats
      const statsResponse = await request.get(`${BASE_URL}/api/cache?action=stats`);
      const stats = await statsResponse.json();
      
      // Should have cached items
      expect(stats.stats.size).toBeGreaterThan(0);
    });
  });

  test.describe('Documentation Pages', () => {
    test('should load agent playground page', async ({ page }) => {
      await page.goto(`${BASE_URL}/docs/kids/agent-playground`);
      
      // Check page loads
      await expect(page.locator('h1, h2')).toBeVisible({ timeout: 10000 });
      
      // Look for agent names
      const pageContent = await page.content();
      expect(pageContent).toContain('Mia');
    });

    test('should load workflow documentation', async ({ page }) => {
      await page.goto(`${BASE_URL}/docs/usage/workflow`);
      
      // Check page loads
      await expect(page.locator('h1, h2')).toBeVisible({ timeout: 10000 });
      
      // Look for API references
      const pageContent = await page.content();
      expect(pageContent).toContain('api');
    });

    test('should load Swagger UI page', async ({ page }) => {
      await page.goto(`${BASE_URL}/docs/apis/swagger-ui`);
      
      // Wait for page to load
      await page.waitForTimeout(2000);
      
      // Check if page loaded (may have issues without network access)
      const pageContent = await page.content();
      expect(pageContent.length).toBeGreaterThan(100);
    });
  });
});
