# UI Testing Guide for Three-Pathway Agent System

## Overview

This document provides a comprehensive guide for testing the UI pages of the three-pathway agent system, based on the ROADMAP.md and implementation status.

## Prerequisites

1. **Server Running**: Start the development server
   ```bash
   npm run dev
   # Server runs on http://localhost:3333
   ```

2. **Environment Variables**: Ensure required variables are set
   ```bash
   KV_REST_API_URL=your_redis_url
   KV_REST_API_TOKEN=your_redis_token
   PORTAL_USER=your_username
   PORTAL_PASSWORD=your_password
   ```

## Documentation Pages to Test

### 1. API Documentation Pages

#### Swagger UI (`/docs/apis/swagger-ui`)
**Purpose**: Interactive API documentation

**What to Test**:
- Page loads without errors
- Swagger UI component renders
- API endpoints are listed
- Can expand and test endpoints
- Try out functionality works

**Expected Issues**:
- May need network access for Swagger UI assets
- Some API calls may require authentication

#### API Magic (`/docs/kids/api-magic`)
**Purpose**: Kid-friendly API introduction

**What to Test**:
- Page loads with animations
- Content is readable
- Code examples are properly formatted
- Interactive elements work

### 2. Agent System Pages

#### Agent Playground (`/docs/kids/agent-playground`)
**Purpose**: Interactive demonstration of agent workflow

**What to Test**:
- Page loads without errors
- "Begin the Ritual" button works
- Animation sequence plays correctly
- All 4 agents are shown (Mia, Miette, ResoNova, Seraphine)
- Step-by-step workflow visualization

**Implementation Status**: ✅ Should be working

#### Agent Powers (`/docs/kids/agent-powers`)
**Purpose**: Display agent capabilities

**What to Test**:
- All agent cards render
- Capability lists are shown
- Icons and styling are correct
- Interactive elements work

#### Agent Workflow (`/docs/kids/agent-workflow` and `/docs/usage/agent-workflow`)
**Purpose**: Explain agent workflow system

**What to Test**:
- Workflow diagrams render
- Code examples are formatted
- Links to API endpoints work
- Example requests/responses display correctly

### 3. Narrative Performance Pages

#### Narrative Performance (`/docs/narrative-performance`)
**Purpose**: Text-to-audio transformation system

**What to Test**:
- Page loads without errors
- Performance mode selectors work
- Audio controls are present
- Example text displays correctly

**Potential Issues**:
- Audio generation may require backend API
- Performance sliders may need state management

#### Narrative Performance Sliders (`/docs/kids/narrative-performance-sliders`)
**Purpose**: Kid-friendly narrative performance interface

**What to Test**:
- Sliders render and are interactive
- Slider values update correctly
- Preview functionality works
- Visual feedback is present

**Known Issues**:
- Real-time preview not yet implemented (per ROADMAP)

### 4. Workflow Pages

#### Workflow API Usage (`/docs/usage/workflow`)
**Purpose**: Documentation for workflow API

**What to Test**:
- All code examples render
- Example responses are shown
- Links to endpoints work
- Syntax highlighting is correct

#### Workflow Dashboard (`/docs/usage/workflow-dashboard`)
**Purpose**: Workflow management interface

**What to Test**:
- Dashboard loads
- Workflow list displays
- Status indicators work
- Action buttons are functional

**Potential Issues**:
- May need active workflows to display data
- Requires Redis connection

### 5. Session Management (Three-Pathway System)

#### Session Pages (Not in /docs, but APIs exist)

**Available Endpoints**:
- `/api/session/start` - Create new session
- `/api/session/current` - Get session details
- `/api/session/switch-mode` - Change mode
- `/api/session/switch-persona` - Change persona
- `/api/session/list` - List sessions
- `/api/session/content` - Store session content
- `/api/session/voice` - Voice content storage
- `/api/session/walking` - Walking mode content

**What to Test**:
```bash
# Start a session
curl -X POST http://localhost:3333/api/session/start \
  -H "Content-Type: application/json" \
  -d '{
    "persona": "mia-recursive-architect",
    "mode": "desktop"
  }'

# Get current session
curl http://localhost:3333/api/session/current?sessionId=<session-id>

# Switch mode
curl -X PUT http://localhost:3333/api/session/switch-mode \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "<session-id>",
    "newMode": "walking"
  }'
```

## Testing with Playwright

### Setup Playwright Testing

1. **Install Playwright** (if not already installed):
   ```bash
   npm install -D @playwright/test
   npx playwright install
   ```

2. **Create Test File** (`tests/ui/three-pathway.spec.ts`):
   ```typescript
   import { test, expect } from '@playwright/test';

   test.describe('Three-Pathway Agent System UI', () => {
     test.beforeEach(async ({ page }) => {
       // Navigate to the app
       await page.goto('http://localhost:3333');
     });

     test('Agent Playground loads and displays agents', async ({ page }) => {
       await page.goto('http://localhost:3333/docs/kids/agent-playground');
       
       // Check page title
       await expect(page.locator('h1')).toContainText('Agent Playground');
       
       // Check for agent cards
       await expect(page.locator('text=Mia')).toBeVisible();
       await expect(page.locator('text=Miette')).toBeVisible();
       await expect(page.locator('text=ResoNova')).toBeVisible();
       await expect(page.locator('text=Seraphine')).toBeVisible();
       
       // Test the ritual button
       const ritualButton = page.locator('button:has-text("Begin the Ritual")');
       await expect(ritualButton).toBeVisible();
       await ritualButton.click();
       
       // Check animation starts
       await page.waitForTimeout(1000);
     });

     test('Swagger UI page loads', async ({ page }) => {
       await page.goto('http://localhost:3333/docs/apis/swagger-ui');
       
       // Wait for Swagger UI to load
       await page.waitForSelector('.swagger-ui', { timeout: 10000 });
       
       // Check for API title
       await expect(page.locator('.title')).toContainText('EdgeHub API');
     });

     test('Workflow documentation page loads', async ({ page }) => {
       await page.goto('http://localhost:3333/docs/usage/workflow');
       
       // Check for code examples
       await expect(page.locator('pre')).toBeVisible();
       
       // Check for API endpoint documentation
       await expect(page.locator('text=/api/workflow')).toBeVisible();
     });

     test('Cache API is functional', async ({ page }) => {
       // Test cache stats endpoint
       const response = await page.request.get('http://localhost:3333/api/cache?action=stats');
       expect(response.status()).toBe(200);
       
       const data = await response.json();
       expect(data).toHaveProperty('stats');
     });

     test('Session API creates sessions', async ({ page }) => {
       const response = await page.request.post('http://localhost:3333/api/session/start', {
         headers: {
           'Content-Type': 'application/json',
         },
         data: {
           persona: 'mia-recursive-architect',
           mode: 'desktop',
         },
       });
       
       expect(response.status()).toBe(200);
       const data = await response.json();
       expect(data).toHaveProperty('session');
       expect(data.session).toHaveProperty('id');
       expect(data.session.activePersona).toBe('mia-recursive-architect');
       expect(data.session.currentMode).toBe('desktop');
     });
   });
   ```

3. **Run Playwright Tests**:
   ```bash
   npx playwright test
   npx playwright test --headed  # Run with browser visible
   npx playwright test --ui      # Run with UI mode
   ```

## Manual Testing Checklist

### Pre-Testing Setup
- [ ] Server is running on port 3333
- [ ] Redis connection is configured
- [ ] Environment variables are set
- [ ] Clear browser cache

### API Endpoints
- [ ] `/api/cache?action=stats` returns cache statistics
- [ ] `/api/cache?action=info` returns cache configuration
- [ ] `/api/capabilities/resolve` resolves capabilities (POST)
- [ ] `/api/cues/detect` detects mode/persona cues (POST)
- [ ] `/api/session/start` creates sessions (POST)
- [ ] `/api/session/current` retrieves sessions (GET)
- [ ] `/api/session/switch-mode` changes mode (PUT)
- [ ] `/api/session/switch-persona` changes persona (PUT)

### Documentation Pages
- [ ] `/docs/apis/swagger-ui` - Swagger UI loads
- [ ] `/docs/kids/agent-playground` - Agent playground works
- [ ] `/docs/kids/agent-powers` - Agent capabilities display
- [ ] `/docs/kids/agent-workflow` - Workflow explanation renders
- [ ] `/docs/usage/workflow` - Workflow API docs display
- [ ] `/docs/usage/workflow-dashboard` - Dashboard loads
- [ ] `/docs/narrative-performance` - Performance page works
- [ ] `/docs/kids/narrative-performance-sliders` - Sliders work

### Interactive Features
- [ ] Agent playground animation sequence
- [ ] Narrative performance sliders
- [ ] Mode switcher (if implemented)
- [ ] Persona switcher (if implemented)
- [ ] Cache invalidation button (if implemented)

## Common Issues and Solutions

### Issue: Page Won't Load
**Symptoms**: Blank page, loading spinner forever
**Solutions**:
- Check browser console for errors
- Verify server is running
- Check for missing environment variables
- Clear browser cache
- Check for TypeScript compilation errors

### Issue: API Returns 500 Error
**Symptoms**: API calls fail with Internal Server Error
**Solutions**:
- Check server logs for error messages
- Verify data files exist: `data/personas.json`, `data/modes.json`, `data/capabilities.json`
- Check Redis connection
- Verify cache is working: `curl http://localhost:3333/api/cache?action=stats`

### Issue: Swagger UI Doesn't Load
**Symptoms**: Swagger UI component not rendering
**Solutions**:
- Check network tab for failed requests
- May need to allow external resource loading
- Check if swagger-ui-react is installed
- Try accessing `/docs/apis/swagger-ui` directly

### Issue: Session Creation Fails
**Symptoms**: POST to `/api/session/start` returns error
**Solutions**:
- Verify persona ID is valid (check `data/personas.json`)
- Verify mode ID is valid (check `data/modes.json`)
- Check Redis connection
- Review server logs for specific error

### Issue: Cache Not Working
**Symptoms**: Slow API responses, high file system I/O
**Solutions**:
- Check cache stats: `curl http://localhost:3333/api/cache?action=stats`
- Verify DATA_CACHE_TTL environment variable
- Try invalidating cache: `curl -X POST http://localhost:3333/api/cache -d '{"action":"invalidate"}'`
- Check for memory issues

## Performance Testing

Use the provided script to test cache performance:

```bash
./scripts/test-cache-performance.sh
```

Expected results:
- Cached requests: 5-15ms
- Uncached requests: 20-60ms
- Cache hit rate should be > 90% after warm-up

## Reporting Issues

When reporting UI issues, include:
1. **Page URL**: Full URL of the page
2. **Browser**: Browser type and version
3. **Console Errors**: Copy from browser dev tools
4. **Server Logs**: Copy relevant server output
5. **Steps to Reproduce**: Exact steps to trigger issue
6. **Expected vs Actual**: What should happen vs what happens
7. **Screenshots**: If visual issue

## Next Steps

After UI testing:
1. Document any broken pages
2. Create issues for specific problems
3. Prioritize fixes based on impact
4. Test fixes with Playwright
5. Update this guide with new findings
