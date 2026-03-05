# Narrative Performance Content Loading Fix - Iteration 25062316

## Issue Identified
The Narrative Studio was successfully generating narratives and creating performance sessions, but the performance controls were showing "Load narrative content to enable audio generation" instead of the actual narrative content.

## Root Cause Analysis
1. **Content Storage Structure**: The narrative content was being stored as an object with a `content` field in Redis, but the `NarrativePerformanceControls` component was trying to access it as a direct string.

2. **Authentication Issue**: The component was using regular `fetch()` calls instead of `authenticatedFetch()` for memory API calls, which require authentication.

3. **Memory API Routing Issue**: The memory API was returning HTML instead of JSON, indicating a Next.js routing problem where the API route was not being handled properly.

4. **Fetch Logic**: The `fetchNarrativeContent` function in the component was not properly handling the structured data format used by the narrative performance API.

5. **Debug Visibility**: There was insufficient debugging to understand what was happening with the session data and narrative content retrieval.

## Fixes Implemented

### 1. Authentication Fix (`app/components/narrative-performance-controls.tsx`)
- **Replaced all `fetch()` calls with `authenticatedFetch()`** for memory API calls
- **Added import for `authenticatedFetch`** from `@/lib/client-auth`
- **Updated all API calls** to use authenticated requests:
  - Session status fetching
  - Session initialization
  - Memory content retrieval
  - Settings updates
  - Section transitions

### 2. Memory API Workaround
- **Added narrative content to session metadata** for direct access without relying on memory API
- **Updated session creation** to include `narrativeContent` field in session data
- **Added fallback logic** to check for narrative content in multiple locations:
  1. Direct `narrativeContent` field in session
  2. `metadata.narrativeContent` field in session
  3. Memory API via `narrativeKey` (fallback)

### 3. Enhanced Error Handling
- **Added comprehensive error handling** for memory API responses
- **Added HTML detection** to catch routing issues
- **Added detailed logging** to track API responses and errors
- **Added JSON parsing error handling** with detailed error messages

### 4. Enhanced Content Fetching Logic
- **Updated `fetchNarrativeContent` function** to properly handle the narrative data structure
- **Added support for multiple content formats**:
  - `content` field (used by narrative performance API)
  - `story` field (used by story generation API)
  - `text` field (legacy format)
  - `narrativeContent` field (alternative format)
- **Improved error handling** with better logging and fallbacks

### 5. Enhanced Debugging
- **Added comprehensive logging** to track session fetching, initialization, and content retrieval
- **Added debug UI section** (development only) to show:
  - Session ID and status
  - Narrative text length
  - Error messages
  - Narrative content preview
- **Added logging to initialization process** to track session creation and verification

### 6. Content Structure Handling
- **Direct key fetch**: First tries to fetch the narrative key directly
- **Pattern-based fallback**: If direct fetch fails, tries pattern-based search
- **Multiple format support**: Handles both string and object content formats
- **Validation**: Ensures content is at least 10 characters before setting as narrative text

### 7. Story Display Enhancement
- **Added story display in Compose tab** after generation
- **Added story display in Perform tab** during performance
- **Added copy functionality** for generated stories
- **Added read time estimation** and character count

## Technical Details

### Memory API Routing Issue
The memory API was returning HTML instead of JSON, indicating a Next.js routing problem:
\`\`\`bash
# Expected: JSON response
# Actual: HTML response with URL redirect
curl -H "Authorization: Bearer token" "/api/memory/?key=test"
# Returns: "/api/memory?key=test" (URL instead of JSON)
\`\`\`

### Session Metadata Workaround
Added narrative content directly to session data to bypass memory API issues:
\`\`\`typescript
const session = {
  // ... other fields
  narrativeContent: body.narrativeContent || null,
  metadata: body.metadata || {},
}
\`\`\`

### Enhanced Content Retrieval Logic
\`\`\`typescript
// Try multiple sources for narrative content
if (data.session.narrativeContent) {
  // Direct access from session
  setNarrativeText(data.session.narrativeContent)
} else if (data.session.metadata?.narrativeContent) {
  // From session metadata
  setNarrativeText(data.session.metadata.narrativeContent)
} else if (data.session.narrativeKey) {
  // Fallback to memory API
  await fetchNarrativeContent(data.session.narrativeKey)
}
\`\`\`

### Authentication Issue
The memory API endpoints require authentication, but the component was using unauthenticated requests:
\`\`\`typescript
// Before (failing)
const response = await fetch(`/api/memory/?key=${encodeURIComponent(narrativeKey)}`)

// After (working)
const response = await authenticatedFetch(`/api/memory/?key=${encodeURIComponent(narrativeKey)}`)
\`\`\`

### Narrative Content Storage Format
The narrative performance API stores content as:
\`\`\`json
{
  "content": "The actual narrative text...",
  "metadata": { ... },
  "createdAt": "2025-06-25T...",
  "type": "generated_content",
  "source": "narrative_studio"
}
\`\`\`

### Updated Fetch Logic
\`\`\`typescript
// Handle structured content - check for the specific structure used by narrative performance
if (data.value.content) {
  text = data.value.content
} else if (data.value.story) {
  text = data.value.story
} else if (data.value.text) {
  text = data.value.text
} else if (data.value.narrativeContent) {
  text = data.value.narrativeContent
} else {
  // Fallback to JSON string for complex objects
  text = JSON.stringify(data.value, null, 2)
}
\`\`\`

## Testing Steps
1. Generate a narrative through the Narrative Studio
2. Navigate to the Perform tab
3. Check browser console for debug logs
4. Verify narrative content is loaded and displayed
5. Test audio generation functionality
6. Use the test page at `/test-narrative` to verify the fix

## Expected Outcome
- Narrative content should be properly loaded and displayed
- Audio generation should be enabled
- Debug information should show the narrative text length and preview
- Console logs should show successful content retrieval
- No more "Load narrative content to enable audio generation" message
- No more "Unexpected token '<'" errors

## Files Modified
- `app/components/narrative-performance-controls.tsx`: Enhanced content fetching, authentication, error handling, and debugging
- `app/api/narrative-performance/route.ts`: Added narrative content to session metadata
- `app/narrative-performance/page.tsx`: Added story display in Compose tab
- `app/test-narrative/page.tsx`: Created test page for verification
- `book/_/ledgers/ledger_narrative_performance_fix_25062316.md`: This documentation

## Next Steps
- Test the fix with actual narrative generation
- Verify audio generation works properly
- Consider adding more robust error handling for edge cases
- Monitor console logs to ensure content retrieval is working consistently
- Investigate and fix the memory API routing issue for future improvements
