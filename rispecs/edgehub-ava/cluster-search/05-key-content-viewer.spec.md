# Key Content Viewer Specification

**Version**: 1.0
**Component**: KeyContentOverlay
**Component File**: `KeyContentOverlay`
**Framework**: RISE Phase 2 (Intent Refinement)

## Desired Outcome Definition

### What Users Want to Create

Users want to **create deep understanding** of individual key data by:
- **Inspecting content** in readable, formatted views
- **Navigating between keys** without leaving the viewer
- **Copying key names and content** for use elsewhere
- **Editing content** directly when needed
- **Operating efficiently** through keyboard shortcuts

### How Users Know They've Achieved This Outcome

- Content displays clearly with appropriate formatting (JSON, Markdown, plain text)
- Copy operations confirm success with visual feedback
- Keyboard navigation flows naturally (Previous/Next seamlessly browse keys)
- Editing mode preserves structure (JSON validation, Markdown preview)
- Modal closes cleanly with all operations confirmed
- Understanding compounds through sequential key viewing

### What Makes This Outcome Valuable

- **Zero-context-switch** key inspection (modal overlay, not page navigation)
- **Efficient exploration** through keyboard shortcuts
- **Type-aware rendering** makes complex data comprehensible
- **In-place editing** enables quick content updates
- **Navigation continuity** maintains exploration momentum

## Structural Tension Analysis

### Current Structural Reality

- User clicked "view" icon on a key in cluster visualization
- Key content exists in Redis (unknown type/format)
- User needs to see content without navigating away
- Multiple related keys may need sequential viewing
- Content might need editing

### Desired Structural State

- Content displayed in readable, formatted view
- User understands key's data structure and purpose
- Navigation to related keys is frictionless
- Copying and editing operations are effortless
- Modal experience feels fluid and responsive

### How Tension Naturally Progresses Toward Desired State

The viewer creates progression through:
1. **Modal overlay**: Maintains cluster view context while focusing on key content
2. **Type-aware rendering**: JSON formatted, Markdown rendered, plain text shown appropriately
3. **Keyboard shortcuts**: K (copy key), C (copy content), E/U (navigate), Esc (close)
4. **Inline editing**: Ctrl+E enters edit mode, Ctrl+S saves, Esc cancels
5. **Visual feedback**: Loading states, copy confirmations, error messages
6. **Navigation controls**: Previous/Next buttons with keyboard equivalents
7. **Position indicators**: "X of Y" shows progress through key list

## Creative Advancement Scenarios

### Scenario: Understanding JSON Configuration

**User Intent**: Inspect a complex JSON configuration key to understand its structure

**Current Structural Reality**: User sees `config:database` key in cluster view, wants to see contents

**Natural Progression Steps**:
1. User clicks Eye icon on `config:database` key
2. Modal overlay opens immediately
3. Loading spinner shows while fetching (1-2s)
4. JSON content appears formatted with syntax highlighting
5. User scans structure: sees `host`, `port`, `credentials` objects
6. Recognizes nested configuration pattern
7. Presses C to copy entire JSON
8. Confirmation toast: "Content copied to clipboard"
9. Presses Esc to close modal
10. Returns to cluster view with understanding of database config structure

**Achieved Outcome**: User creates mental model of configuration structure and obtains copy for use in documentation/setup

**Supporting Features**:
- Automatic JSON parsing and formatting
- Syntax highlighting for readability
- Copy-to-clipboard with confirmation
- Keyboard shortcuts for efficiency
- Smooth modal transitions

### Scenario: Sequential Key Exploration

**User Intent**: Review all persona-related keys to understand system personas

**Current Structural Reality**: User searched for "persona" and sees 10 matching keys

**Natural Progression Steps**:
1. User clicks Eye icon on first persona key: `persona:🧠`
2. Modal opens showing persona details (JSON or Markdown)
3. User reads strategic persona definition
4. Presses U (Next) to advance to second persona
5. Modal smoothly transitions to `persona:🌸`
6. Reads nurturing persona definition
7. Continues pressing U through all 10 personas
8. Position indicator shows "7 of 10", "8 of 10", etc.
9. Presses E (Previous) to go back and review one
10. Completes review of all personas without closing modal

**Achieved Outcome**: User creates comprehensive understanding of all system personas through continuous navigation, maintaining exploration flow

**Supporting Features**:
- Previous/Next navigation (E/U keys)
- Position indicators (X of Y)
- Smooth content transitions
- Maintained modal context
- Keyboard-driven workflow

### Scenario: In-Place Content Editing

**User Intent**: Fix a typo in a Markdown documentation key

**Current Structural Reality**: User viewing `docs:installation` key with identified typo

**Natural Progression Steps**:
1. User opens key content viewer for `docs:installation`
2. Sees Markdown content rendered with typo visible
3. Presses Ctrl+E to enter edit mode
4. Modal switches to Markdown editor
5. User fixes typo in raw Markdown
6. Preview pane shows corrected rendering
7. Presses Ctrl+S to save
8. Save confirmation toast appears: "Content saved. Continue editing."
9. Editor remains open for further edits if needed
10. Presses Esc to close editor and return to view mode
11. Content refreshes showing corrected version

**Achieved Outcome**: User corrects content efficiently without leaving cluster exploration context

**Supporting Features**:
- Edit mode toggle (Ctrl+E)
- Type-aware editors (JSON editor vs. Markdown editor)
- Save and continue (Ctrl+S) vs. Save and close
- Cancel without saving (Esc)
- Content refresh after save
- Validation (JSON syntax checking)

## Supporting Structures

### Application Features Enabling Natural Progression

1. **Modal Overlay Design**
   - Full-screen backdrop (semi-transparent black)
   - Centered content card (max-width, max-height constraints)
   - Click-outside-to-close (with confirmation if editing)
   - Esc key to close (with confirmation if unsaved changes)
   - Smooth entrance/exit transitions

2. **Header Section**
   - Key name display (truncated if too long)
   - Keyboard shortcuts button (? toggle)
   - Copy key button (K) with checkmark feedback
   - Copy content button (C) with checkmark feedback
   - Edit button (Ctrl+E) - only in view mode
   - Close button (Esc, X icon)

3. **Navigation Bar** (when navigation enabled)
   - Previous button (E key) with disabled state
   - Position indicator (X of Y)
   - Next button (U key) with disabled state
   - Styled with kbd tags showing keyboard shortcuts

4. **Content Display**
   - Loading state (spinner animation)
   - Error state (red background, clear message)
   - Empty state ("No content available")
   - View mode:
     - ContentRenderer component (handles JSON, Markdown, plain text)
     - Minimum height for visual stability
     - Scrollable for long content
   - Edit mode:
     - JsonEditor for JSON content (with validation)
     - MarkdownEditor for Markdown content (with preview)
     - Save/Cancel buttons
     - Keyboard hints

5. **Keyboard Shortcuts**
   - K: Copy key name to clipboard
   - C: Copy content to clipboard
   - E: Previous key (when navigation enabled)
   - U: Next key (when navigation enabled)
   - Esc: Close modal (or cancel editing)
   - Ctrl+E: Enter edit mode
   - Ctrl+S: Save and continue editing
   - ?: Toggle shortcuts panel

6. **Keyboard Shortcuts Panel**
   - Collapsible info bar below header
   - Grid of kbd tags with labels
   - Shows context-appropriate shortcuts
   - Different shortcuts when editing vs. viewing

7. **Footer Section**
   - Contextual hints (edit mode shows Ctrl+S, Esc)
   - Navigation arrow buttons (E/U) in view mode
   - Minimal visual weight

8. **State Management**
   - `content`: Current key content (string)
   - `isLoading`: Fetching state
   - `error`: Error message if fetch failed
   - `copied`: Which item was copied (key | content | null)
   - `showShortcuts`: Shortcuts panel visibility
   - `isEditing`: Edit mode state
   - `isSaving`: Save operation in progress

### How Features Support Advancing Rather Than Oscillating Patterns

**Advancing**:
- Sequential navigation (E/U) enables continuous exploration
- Edit-in-place avoids navigation to separate edit page
- Save-and-continue allows multiple edits without modal reopening
- Keyboard shortcuts eliminate mouse movement delays
- Position indicators show progress through key list
- Copy operations provide exit points with data retention

**Not Oscillating**:
- No need to close and reopen modal for navigation
- No toggling between view and edit pages
- No save-then-reload cycles (content refreshes seamlessly)
- No hunting for buttons (keyboard shortcuts are primary)
- No ambiguity about position in key list (clear indicators)

### Structural Relationships Ensuring Inevitable Movement Toward Desired Outcomes

1. **Content Fetch → Understanding**: Auto-formatting makes structure immediately obvious
2. **Navigation → Exploration**: E/U keys create fluid sequential browsing
3. **Copy → Usage**: Clipboard operations enable external workflow advancement
4. **Edit → Correction**: In-place editing maintains exploration context
5. **Shortcuts → Efficiency**: Keyboard control eliminates interaction friction
6. **Indicators → Orientation**: Position display provides exploration progress awareness

## Technical Implementation Requirements

### Component Interface

**TypeScript Props**:
\`\`\`typescript
interface KeyContentOverlayProps {
  keyName: string                                    // Key to display
  onClose: () => void                                // Close modal callback
  onNavigate?: (direction: "prev" | "next") => void  // Navigation callback (optional)
  hasPrevious?: boolean                              // Previous key exists
  hasNext?: boolean                                  // Next key exists
  totalKeys?: number                                 // Total keys in list
  currentIndex?: number                              // Current position (0-based)
}
\`\`\`

**State Types**:
\`\`\`typescript
type CopiedItem = "key" | "content" | null

interface ComponentState {
  content: string            // Key content value
  isLoading: boolean         // Fetch in progress
  error: string | null       // Error message
  copied: CopiedItem         // Which item was copied
  showShortcuts: boolean     // Shortcuts panel visible
  isEditing: boolean         // Edit mode active
  isSaving: boolean          // Save operation in progress
}
\`\`\`

### Content Fetching

**Fetch Function**:
\`\`\`typescript
async function fetchContent() {
  setIsLoading(true)
  setError(null)

  try {
    const { authenticatedFetch } = await import('@/lib/client-auth')
    const response = await authenticatedFetch(
      `/api/cluster/view-key?key=${encodeURIComponent(keyName)}`
    )

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new Error(errorData.message || `Failed to fetch content: ${response.status}`)
    }

    const data = await response.json()

    // Convert objects to JSON strings
    let contentStr = data.value
    if (typeof data.value === "object") {
      contentStr = JSON.stringify(data.value, null, 2)
    }

    setContent(contentStr)
  } catch (err) {
    setError(err instanceof Error ? err.message : "Failed to load content")
  } finally {
    setIsLoading(false)
  }
}
\`\`\`

**Trigger Fetching**:
\`\`\`typescript
useEffect(() => {
  fetchContent()
}, [keyName])  // Refetch when key changes
\`\`\`

### Keyboard Event Handling

**Event Listener Setup**:
\`\`\`typescript
useEffect(() => {
  const handleKeyDown = (event: KeyboardEvent) => {
    // Skip if input/textarea is focused
    if (
      document.activeElement instanceof HTMLInputElement ||
      document.activeElement instanceof HTMLTextAreaElement
    ) {
      return
    }

    // Route keyboard shortcuts
    if (event.key === "Escape") {
      if (isEditing) {
        setIsEditing(false)
        fetchContent()  // Reload original
      } else {
        onClose()
      }
    } else if (event.key === "k" || event.key === "K") {
      copyKeyToClipboard()
      event.preventDefault()
    } else if (event.key === "c" || event.key === "C") {
      if (!event.ctrlKey && !event.metaKey) {
        copyContentToClipboard()
        event.preventDefault()
      }
    } else if (event.key === "?") {
      setShowShortcuts(prev => !prev)
    } else if ((event.key === "e" || event.key === "E") && !isEditing) {
      if (onNavigate && hasPrevious) {
        onNavigate("prev")
        event.preventDefault()
      }
    } else if ((event.key === "u" || event.key === "U") && !isEditing) {
      if (onNavigate && hasNext) {
        onNavigate("next")
        event.preventDefault()
      }
    } else if (event.key === "e" && event.ctrlKey && !isEditing) {
      setIsEditing(true)
      event.preventDefault()
    } else if (event.key === "s" && event.ctrlKey && isEditing) {
      handleSaveContent(content, true)  // Save and continue
      event.preventDefault()
    }
  }

  document.addEventListener("keydown", handleKeyDown)
  return () => document.removeEventListener("keydown", handleKeyDown)
}, [keyName, onClose, onNavigate, hasPrevious, hasNext, isEditing, content])
\`\`\`

### Click-Outside-to-Close

**Event Listener**:
\`\`\`typescript
useEffect(() => {
  const handleClickOutside = (event: MouseEvent) => {
    if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
      if (isEditing) {
        if (window.confirm("You have unsaved changes. Are you sure you want to close?")) {
          setIsEditing(false)
          onClose()
        }
      } else {
        onClose()
      }
    }
  }

  document.addEventListener("mousedown", handleClickOutside)
  return () => document.removeEventListener("mousedown", handleClickOutside)
}, [modalRef, isEditing, onClose])
\`\`\`

### Copy Operations

**Copy Key**:
\`\`\`typescript
function copyKeyToClipboard() {
  if (isLoading || error) return

  navigator.clipboard.writeText(keyName)
  setCopied("key")

  toast({
    title: "Key copied to clipboard",
    description: keyName,
    duration: 2000
  })

  setTimeout(() => setCopied(null), 2000)
}
\`\`\`

**Copy Content**:
\`\`\`typescript
function copyContentToClipboard() {
  if (isLoading || error || !content) return

  navigator.clipboard.writeText(content)
  setCopied("content")

  toast({
    title: "Content copied to clipboard",
    duration: 2000
  })

  setTimeout(() => setCopied(null), 2000)
}
\`\`\`

### Navigation Handlers

**Previous/Next**:
\`\`\`typescript
function handlePrevious() {
  if (onNavigate && hasPrevious) {
    onNavigate("prev")
  }
}

function handleNext() {
  if (onNavigate && hasNext) {
    onNavigate("next")
  }
}
\`\`\`

### Editing Functionality

**Enter Edit Mode**:
\`\`\`typescript
function handleEditContent() {
  setIsEditing(true)
}
\`\`\`

**Cancel Edit**:
\`\`\`typescript
function handleCancelEdit() {
  setIsEditing(false)
  fetchContent()  // Reload original content
}
\`\`\`

**Save Content**:
\`\`\`typescript
async function handleSaveContent(newContent: string, keepEditing = false) {
  try {
    setIsSaving(true)

    // Use server action to update key
    const result = await updateKeyContent(keyName, newContent)

    if (!result.success) {
      throw new Error(result.message)
    }

    // Update local state
    setContent(newContent)

    // Exit edit mode unless keepEditing is true
    if (!keepEditing) {
      setIsEditing(false)
    }

    toast({
      title: "Content saved successfully",
      description: keepEditing
        ? "Changes saved. Continue editing."
        : "Changes saved and editor closed.",
      duration: 3000
    })

    // Refresh if not continuing to edit
    if (!keepEditing) {
      await fetchContent()
    }
  } catch (err) {
    toast({
      title: "Error saving content",
      description: err instanceof Error ? err.message : "Save failed",
      variant: "destructive",
      duration: 5000
    })
  } finally {
    setIsSaving(false)
  }
}
\`\`\`

### Content Rendering

**View Mode**:
\`\`\`typescript
{!isEditing && (
  <ContentRenderer content={content} />
)}
\`\`\`

**Edit Mode**:
\`\`\`typescript
{isEditing && (
  isJsonContent(content) ? (
    <JsonEditor
      content={content}
      onSave={(newContent, keepEditing) => handleSaveContent(newContent, keepEditing)}
      onCancel={handleCancelEdit}
      isLoading={isSaving}
      showKeyboardHints={false}
    />
  ) : (
    <MarkdownEditor
      content={content}
      onSave={(newContent, keepEditing) => handleSaveContent(newContent, keepEditing)}
      onCancel={handleCancelEdit}
      isLoading={isSaving}
      showKeyboardHints={false}
    />
  )
)}
\`\`\`

### Visual Layout

**Modal Structure**:
\`\`\`
Backdrop (fixed, full-screen, semi-transparent)
  └─ Modal Card (centered, constrained, white/gray-800)
      ├─ Header
      │   ├─ Key Name (truncated)
      │   ├─ Shortcuts Toggle (?)
      │   ├─ Copy Key (K)
      │   ├─ Copy Content (C)
      │   ├─ Edit Button (Ctrl+E)
      │   └─ Close (X, Esc)
      ├─ Navigation Bar (if onNavigate provided, not in edit mode)
      │   ├─ Previous Button (E, disabled if !hasPrevious)
      │   ├─ Position (X of Y)
      │   └─ Next Button (U, disabled if !hasNext)
      ├─ Shortcuts Panel (if showShortcuts && !isEditing)
      │   └─ Grid of kbd + label pairs
      ├─ Content Area (flex-1, scrollable)
      │   ├─ Loading Spinner (if isLoading)
      │   ├─ Error Message (if error)
      │   ├─ Empty State (if !content)
      │   ├─ View Mode (ContentRenderer)
      │   └─ Edit Mode (JsonEditor or MarkdownEditor)
      └─ Footer
          ├─ Hints (edit mode hints)
          └─ Navigation Arrows (E/U, if onNavigate && !isEditing)
\`\`\`

### Styling Requirements

**Backdrop**:
- `fixed inset-0`
- `bg-black/50 dark:bg-black/70`
- `z-50`
- Flex center alignment

**Modal Card**:
- `bg-white dark:bg-gray-800`
- `rounded-lg shadow-xl`
- `w-full max-w-4xl`
- `max-h-[90vh]`
- Flex column layout

**Header**:
- Flex row, space-between
- `p-4 border-b`
- Truncated key name
- Icon buttons (rounded, hover states)

**Navigation Bar**:
- `bg-gray-100 dark:bg-gray-700`
- Flex row, space-between
- `px-4 py-2 border-b`
- Kbd styled shortcuts

**Content Area**:
- `flex-1 overflow-auto p-4`
- `min-h-[60vh]`
- Scrollable content

**Footer**:
- `border-t p-2`
- Flex row, space-between
- Small text, subtle colors

### Responsive Behavior

**Mobile**:
- `max-w-full` (full width modal)
- Smaller button sizes
- Stacked navigation buttons
- Simplified shortcuts panel

**Tablet/Desktop**:
- `max-w-4xl` (constrained width)
- Comfortable button sizes
- Inline navigation
- Full shortcuts grid

### Dark Mode Support

All elements adapt:
- Modal background (white → gray-800)
- Borders (gray-200 → gray-700)
- Text (gray-900 → gray-100)
- Buttons (hover states adjust)
- Navigation bar (gray-100 → gray-700)

## Integration Points

### Parent Components

**AdvancedClusterView**:
\`\`\`typescript
const [viewingKey, setViewingKey] = useState<string | null>(null)

// Render overlay
{viewingKey && (
  <KeyContentOverlay
    keyName={viewingKey}
    onClose={() => setViewingKey(null)}
  />
)}
\`\`\`

**KeyClusterVisualization** (with navigation):
\`\`\`typescript
const [viewingKey, setViewingKey] = useState<string | null>(null)
const [viewingKeyIndex, setViewingKeyIndex] = useState<number>(-1)

function navigateToKey(direction: "prev" | "next") {
  let newIndex = viewingKeyIndex
  if (direction === "prev") {
    newIndex = newIndex > 0 ? newIndex - 1 : filteredKeys.length - 1
  } else {
    newIndex = newIndex < filteredKeys.length - 1 ? newIndex + 1 : 0
  }
  setViewingKeyIndex(newIndex)
  setViewingKey(filteredKeys[newIndex].fullKey)
}

// Render overlay with navigation
{viewingKey && (
  <KeyContentOverlay
    keyName={viewingKey}
    onClose={() => { setViewingKey(null); setViewingKeyIndex(-1); }}
    onNavigate={navigateToKey}
    hasPrevious={viewingKeyIndex > 0}
    hasNext={viewingKeyIndex < filteredKeys.length - 1}
    totalKeys={filteredKeys.length}
    currentIndex={viewingKeyIndex}
  />
)}
\`\`\`

### Child Components

**ContentRenderer**:
- Handles JSON formatting and syntax highlighting
- Renders Markdown with proper styling
- Displays plain text with whitespace preservation

**JsonEditor**:
- Monaco-based JSON editor
- Syntax validation
- Save/Cancel actions
- Keyboard hints (Ctrl+S, Esc)

**MarkdownEditor**:
- Textarea for raw Markdown
- Live preview pane
- Save/Cancel actions
- Keyboard hints

### API Dependencies

**Cluster View Key API**:
- `/api/cluster/view-key?key={keyName}`
- Returns: `{ key, type, value, timestamp }`
- Authentication required (Bearer token)

**Update Key Content** (Server Action):
- `updateKeyContent(keyName, newContent)`
- Returns: `{ success, message }`
- Updates Redis key value

### Helper Libraries

**client-auth**:
- `authenticatedFetch()` - Adds auth headers to requests

**json-utils**:
- `isJsonContent(content)` - Detects if content is JSON

**Toast Notifications**:
- `toast()` - Shows temporary notifications

## Quality Criteria Validation

- ✅ **Creating Focus**: Emphasizes what users understand through inspection
- ✅ **Structural Dynamics**: Content rendering and navigation enable natural comprehension
- ✅ **Advancing Patterns**: Sequential viewing builds cumulative knowledge
- ✅ **Desired Outcomes**: Clear focus on understanding and efficient operation
- ✅ **Natural Progression**: Keyboard shortcuts and inline editing eliminate friction

## Anti-Patterns Avoided

- ❌ No forced connection thinking: "Bridges gap between list view and content"
- ❌ No reactive approach: "Eliminates need to navigate to separate page"
- ❌ No force-based language: "Users must close modal to..."
- ❌ No oscillating patterns: No close-reopen cycles for navigation
- ❌ No traditional BDD: Using Creative Advancement Scenarios

## Success Validation

Users successfully use this viewer when:

1. **Inspection is instant**: Click view → content appears <2s
2. **Navigation is fluid**: E/U keys browse without friction
3. **Copying is effortless**: K/C shortcuts work intuitively
4. **Editing is natural**: Ctrl+E → edit → Ctrl+S → continue
5. **Shortcuts are discovered**: ? toggle reveals all keyboard commands
6. **Understanding compounds**: Sequential viewing builds system knowledge

## Future Enhancement Opportunities

While maintaining structural advancement patterns:

- **Diff view**: Compare key content across versions
- **Related keys panel**: Show keys with similar prefixes
- **Content history**: View previous values of edited keys
- **Search within content**: Find text in long JSON/Markdown
- **Export options**: Download content as file
- **Share links**: Generate shareable URLs to specific keys
- **Annotations**: Add notes to frequently viewed keys

All enhancements must preserve advancing pattern of efficient, keyboard-driven exploration.

---

**Implementation Reference**: `/components/key-content-overlay.tsx`
**Related Components**: `ContentRenderer`, `JsonEditor`, `MarkdownEditor`
**Framework Compliance**: RISE Phase 2 - Intent Refinement
**Specification Autonomy**: Codebase-agnostic, sufficient for independent implementation
