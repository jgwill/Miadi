# UI Validation Checklist - Immediate Action Items

## Purpose

This document provides a checklist for validating that existing UI pages work properly. Based on feedback that "most of them except the cluster search are unacceptable", this outlines what needs to be tested and fixed.

## Priority 1: Narrative Performance Studio

### Current Status
- ✅ Page exists at `/narrative-performance`
- ✅ API endpoints exist
- ✅ Sliders component exists
- ❓ **NEEDS VALIDATION:** Are sliders connected to API?
- ❓ **NEEDS VALIDATION:** Does session creation work?
- ❓ **NEEDS VALIDATION:** Does audio generation work?

### Action Items

1. **Test Basic Page Load**
   ```bash
   # Start server
   npm run dev
   
   # Open browser to http://localhost:3333/narrative-performance
   # Check: Does page load without errors?
   # Check: Are all tabs visible (Discover, Compose, Perform)?
   ```

2. **Test Discovery Tab**
   - [ ] Can search for content (redstones, stories, workflows)
   - [ ] Can select multiple items
   - [ ] Search results display properly
   - [ ] Content preview works

3. **Test Compose Tab**
   - [ ] Can configure performance mode (Soft Ritual, Emotional, Technical Epic)
   - [ ] Can set narrative perspective
   - [ ] Can add custom prompt
   - [ ] Generate button is enabled when content selected

4. **Test Perform Tab**
   - [ ] Session is created successfully
   - [ ] Session ID is displayed
   - [ ] Slider controls are visible
   - [ ] Sliders update values (Voice Intensity, Musical Presence, Breathing Cadence)
   - [ ] Can advance through sections (Breath → Voice → Visual)

5. **Test API Integration**
   ```bash
   # Test session creation
   curl -X POST http://localhost:3333/api/narrative-performance/initialize \
     -H "Content-Type: application/json" \
     -d '{
       "narrativeKey": "test-narrative",
       "mode": "emotional_storytelling"
     }'
   
   # Should return sessionId
   ```

6. **Test Slider Controls**
   ```bash
   # Test updating settings
   curl -X POST http://localhost:3333/api/narrative-performance/update-settings \
     -H "Content-Type: application/json" \
     -d '{
       "sessionId": "YOUR_SESSION_ID",
       "voiceIntensity": 75,
       "musicalPresence": 60,
       "breathingCadence": 45
     }'
   
   # Should return success
   ```

### Known Issues to Fix

1. **Slider Disconnect**: If sliders don't send values to API
   - Fix: Add API call in slider onChange handler
   - File: `app/components/narrative-performance-controls.tsx`

2. **Session Not Persisting**: If session lost on refresh
   - Fix: Store sessionId in localStorage or URL params
   - File: `app/narrative-performance/page.tsx`

3. **Audio Not Playing**: If audio generation fails
   - Check: Audio generation API endpoints
   - Files: `app/api/narrative-performance/audio/*`

## Priority 2: Documentation Pages

### Pages to Validate

#### 1. Narrative Performance Documentation (`/docs/narrative-performance`)
- [ ] Page loads without errors
- [ ] All sections render (Overview, Performance Modes, Architecture)
- [ ] Code examples display properly
- [ ] Links to studio work
- [ ] Images/diagrams load (if any)

**Test:**
```bash
# Open http://localhost:3333/docs/narrative-performance
# Check all sections visible
# Click "Try the Performance Studio" button
```

#### 2. Kids Narrative Performance Sliders (`/docs/kids/narrative-performance-sliders`)
- [ ] Page loads with playful design
- [ ] Three sliders are visible and interactive
- [ ] Values update when sliders move
- [ ] Explanations are kid-friendly

**Test:**
```bash
# Open http://localhost:3333/docs/kids/narrative-performance-sliders
# Move each slider
# Verify percentage updates
```

#### 3. Agent Playground (`/docs/kids/agent-playground`)
- [ ] Page loads without errors
- [ ] "Begin the Ritual" button works
- [ ] Animation sequence plays
- [ ] All 4 agents displayed (Mia, Miette, ResoNova, Seraphine)
- [ ] Step-by-step visualization works

**Test:**
```bash
# Open http://localhost:3333/docs/kids/agent-playground
# Click "Begin the Ritual"
# Watch animation sequence
```

#### 4. Workflow Dashboard (`/docs/usage/workflow-dashboard`)
- [ ] Page loads without errors
- [ ] Dashboard displays workflow list
- [ ] Status indicators work
- [ ] Action buttons functional
- [ ] Can create new workflows

**Test:**
```bash
# Open http://localhost:3333/docs/usage/workflow-dashboard
# Check if workflows display
# Try interacting with dashboard
```

#### 5. Swagger UI (`/docs/apis/swagger-ui`)
- [ ] Page loads Swagger UI component
- [ ] API endpoints listed
- [ ] Can expand endpoints
- [ ] Try out functionality works

**Test:**
```bash
# Open http://localhost:3333/docs/apis/swagger-ui
# Wait for Swagger to load (may take time)
# Try expanding an endpoint
```

## Priority 3: Three-Pathway System Pages

### Session Management
- [ ] Can create sessions via `/api/session/start`
- [ ] Can retrieve sessions via `/api/session/current`
- [ ] Can switch modes via `/api/session/switch-mode`
- [ ] Can switch personas via `/api/session/switch-persona`

**Test:**
```bash
# Create session
curl -X POST http://localhost:3333/api/session/start \
  -H "Content-Type: application/json" \
  -d '{
    "persona": "mia-recursive-architect",
    "mode": "desktop"
  }'

# Get session (replace SESSION_ID)
curl http://localhost:3333/api/session/current?sessionId=SESSION_ID
```

### Capabilities Resolution
- [ ] Can resolve capabilities for persona+mode
- [ ] Returns correct capability list
- [ ] Handles context variables

**Test:**
```bash
curl -X POST http://localhost:3333/api/capabilities/resolve \
  -H "Content-Type: application/json" \
  -d '{
    "persona": "mia-recursive-architect",
    "mode": "desktop"
  }'
```

### Cue Detection
- [ ] Detects mode switches in text
- [ ] Detects persona mentions
- [ ] Returns confidence scores

**Test:**
```bash
curl -X POST http://localhost:3333/api/cues/detect \
  -H "Content-Type: application/json" \
  -d '{
    "text": "I am going for a walk"
  }'
```

## Priority 4: Cluster Search

**Status:** Reportedly working ✅

**Quick Validation:**
```bash
# Open cluster search page (find the URL)
# Test basic search functionality
# Verify results display
```

## Common Issues and Fixes

### Issue: Page Shows Blank/White Screen
**Symptoms:** Page loads but nothing renders

**Debug Steps:**
1. Open browser dev tools (F12)
2. Check Console tab for JavaScript errors
3. Check Network tab for failed requests
4. Look for 404s or 500 errors

**Common Causes:**
- Missing component imports
- API endpoint not responding
- Environment variables not set
- Build artifacts out of date

**Fix:**
```bash
# Clear build and reinstall
npm run clean
rm -rf node_modules
npm install
npm run dev
```

### Issue: API Returns 401/403 Unauthorized
**Symptoms:** Requests fail with auth errors

**Fix:**
1. Check environment variables
2. Add authentication headers if needed
3. Use `authenticatedFetch` utility

**Code Fix:**
```typescript
// In component, use authenticatedFetch
import { authenticatedFetch } from "@/lib/client-auth"

const response = await authenticatedFetch('/api/endpoint')
```

### Issue: Sliders Don't Update Backend
**Symptoms:** Moving sliders doesn't change performance

**Fix in `narrative-performance-controls.tsx`:**
```typescript
const handleSliderChange = async (name: string, value: number) => {
  // Add API call
  try {
    await authenticatedFetch('/api/narrative-performance/update-settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        [name]: value
      })
    })
  } catch (error) {
    console.error('Failed to update setting:', error)
  }
}
```

### Issue: Session Not Found on Refresh
**Symptoms:** Session lost when page reloads

**Fix: Store session in URL or localStorage:**
```typescript
// On session creation
const sessionId = response.sessionId
window.history.pushState({}, '', `?sessionId=${sessionId}`)

// On page load
const urlParams = new URLSearchParams(window.location.search)
const sessionId = urlParams.get('sessionId')
```

## Automated Testing

### Run Playwright Tests
```bash
# Install Playwright (first time)
npm install -D @playwright/test
npx playwright install

# Run all tests
npx playwright test

# Run narrative performance tests only
npx playwright test tests/e2e/narrative-performance-studio.spec.ts

# Run with UI mode
npx playwright test --ui

# Run and see browser
npx playwright test --headed
```

### Run Performance Tests
```bash
# Test caching effectiveness
./scripts/test-cache-performance.sh

# Should show:
# - Cached requests: 5-15ms
# - Uncached requests: 20-60ms
# - Cache hit rate: >90%
```

## Manual Testing Workflow

### Day 1: Core Functionality
1. Start server: `npm run dev`
2. Test Narrative Performance Studio (3 tabs)
3. Test sliders and API integration
4. Document any errors in GitHub issue

### Day 2: Documentation Pages
1. Test all `/docs/*` pages
2. Check links work
3. Verify code examples
4. Test interactive elements

### Day 3: Three-Pathway System
1. Test session management
2. Test capabilities resolution
3. Test cue detection
4. Verify caching works

### Day 4: Fixes and Refinement
1. Fix issues found in Days 1-3
2. Re-test fixed items
3. Run automated tests
4. Update documentation

## Reporting Issues

### Issue Template
```markdown
**Page/Component:** [Name of page or component]
**URL:** [Full URL if applicable]
**Expected Behavior:** [What should happen]
**Actual Behavior:** [What actually happens]
**Steps to Reproduce:**
1. Go to...
2. Click on...
3. See error...

**Console Errors:** [Any JavaScript errors]
**Network Errors:** [Any failed API requests]
**Screenshots:** [If visual issue]
```

## Success Criteria

### Narrative Performance Studio
- ✅ All 3 tabs load and work
- ✅ Can create performance session
- ✅ Sliders update backend values
- ✅ Can navigate between sections
- ✅ No console errors

### Documentation Pages
- ✅ All pages load without errors
- ✅ Links work
- ✅ Interactive elements functional
- ✅ Mobile responsive

### Three-Pathway System
- ✅ Sessions create successfully
- ✅ Mode switching works
- ✅ Capabilities resolve correctly
- ✅ Cue detection functional
- ✅ Caching improves performance

### Overall
- ✅ No broken pages
- ✅ No JavaScript errors in console
- ✅ All APIs respond correctly
- ✅ User can complete key workflows
- ✅ Automated tests pass

## Next Steps After Validation

1. **Document Findings**
   - Create GitHub issues for broken items
   - Update this checklist with results
   - Prioritize fixes

2. **Implement Fixes**
   - Start with highest priority (Narrative Performance Studio)
   - Test each fix thoroughly
   - Commit incrementally

3. **Enhance Features**
   - Once basic functionality works, add improvements
   - Implement real-time preview
   - Add more visual feedback

4. **Begin NCP Studio Development**
   - Start Scene Builder prototype
   - Begin Character Generator
   - Follow NCP_STUDIO_VISION.md roadmap

---

**Last Updated:** 2025-10-10
**Status:** Ready for validation
**Next:** Start testing with Priority 1 items
