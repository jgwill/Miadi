# RISE Specification: Quick Wound Entry Form

## Desired Outcome

Users can quickly document emotional wounds with context in under 2 minutes, capturing:
- Which developmental stage (feeling 1-8) the wound relates to
- Description of the wound in their own words
- Specific details as bullet points
- Relationship context (who caused it, who witnessed processing it)
- Safety and interaction metadata
- Source attribution (where this insight came from)

The form supports their healing journey by making documentation fast, private, and respectful of the Indigenous Eight Feelings framework.

**Success Looks Like:**
- New wound documented in < 2 minutes
- Zero data loss (auto-save every 30s)
- Intuitive, non-clinical interface
- Works completely offline
- Accessible (WCAG 2.1 AA)

---

## Current Reality

Users currently document wounds in various places:
- Paper notebooks (lost easily, hard to search)
- Regular note-taking apps (no structure, no framework awareness)
- Therapy session notes (scattered, incomplete)
- Memory alone (fragmented, unreliable)

**Pain Points:**
- No standardized way to track across Eight Feelings
- Difficult to see patterns across developmental stages
- Can't easily connect wounds to relationships
- No distinction between witnessing vs. listening interactions
- Privacy concerns with cloud-based tools
- Clinical language feels invalidating

**What Exists:**
- Generic note apps (Notion, Evernote) - too complex, privacy issues
- Therapy apps (BetterHelp) - clinical, medicalized, expensive
- Journaling apps (Day One) - no framework, no structure
- Nothing specific to Eight Feelings developmental work

---

## Structural Tension

**The Gap:**
Current tools don't:
1. Understand Indigenous developmental psychology framework
2. Support non-pathologizing, healing-focused language
3. Respect privacy (most are cloud-first)
4. Enable quick capture (too many fields, too complex)
5. Distinguish relationship types (origin vs. witness)
6. Work offline or local-first

**Core Tension:**
Between the need for **quick, unstructured emotional expression** and **organized, framework-aligned tracking** for pattern recognition.

Users need:
- Freedom to express wounds in their own words
- Structure to organize by Eight Feelings
- Speed to capture insights in the moment
- Privacy to feel safe sharing vulnerable content

---

## Implementation Details

### Form Fields

**Required:**
- **Feeling Selection (1-8):** Visual selector showing:
  - Feeling number and name
  - Age range
  - Healthy vs. out-of-harmony states
  - Color coding for quick identification

**Core Content (at least one required):**
- **Wound Description:** Textarea, markdown-supported, minimum 10 characters
- **Bullet Points:** Dynamic list for specific details (optional but encouraged)

**Relationship Context (all optional):**
- **Origin Person:** Who caused/contributed to the wound
  - Free-text with autocomplete from previous entries
  - No rigid dropdown - let users name people naturally
- **Witness Person:** Who saw you process this wound
  - Free-text with autocomplete
  - Examples: therapist name, friend name, AI companion name (Ava, Ariane)
- **Safety Level:** Radio buttons (safe/unsafe/unknown)
  - Only for relationships marked
- **Interaction Type:** Checkboxes (witnessing/listening/both)
  - Witnessing = observing without judgment
  - Listening = active engagement and reflection

**Metadata (optional):**
- **Source:** Where this insight came from
  - Examples: "therapy session", "ceremonial fire", "walking meditation", "meeting with Ava"
- **Additional Notes:** Free-form notes for context

**Auto-Managed:**
- ID (UUID)
- Created timestamp
- Updated timestamp

### Validation Rules

\`\`\`typescript
const woundSchema = z.object({
  feelingId: z.number().min(1).max(8),
  description: z.string().min(10).optional(),
  bulletPoints: z.array(z.string()).optional(),
  relationships: z.array(z.object({
    name: z.string().min(1),
    role: z.enum(["origin", "witness", "both"]),
    safetyLevel: z.enum(["safe", "unsafe", "unknown"]).optional(),
    interactionType: z.enum(["witnessing", "listening", "both"]).optional(),
    notes: z.string().optional()
  })).optional(),
  source: z.string().optional(),
  notes: z.string().optional()
}).refine(
  (data) => {
    // At least description or bullet points or relationships must exist
    return (
      (data.description && data.description.length >= 10) ||
      (data.bulletPoints && data.bulletPoints.length > 0) ||
      (data.relationships && data.relationships.length > 0)
    );
  },
  {
    message: "Wound must include a description, bullet points, or relationship context"
  }
);
\`\`\`

### UI/UX Requirements

**Visual Feeling Selector:**
\`\`\`typescript
// Component displays all 8 feelings in a grid or list
// Each item shows:
// - Number badge (1-8)
// - Feeling name
// - Age range in parentheses
// - Background color from EIGHT_FEELINGS.color
// - Hover state shows healthy vs. out-of-harmony
// - Selected state with clear visual indicator

interface FeelingCardProps {
  feeling: FeelingStage;
  selected: boolean;
  onSelect: (id: number) => void;
}
\`\`\`

**Auto-Save Behavior:**
- Save draft to localStorage every 30 seconds
- Clear draft on successful submit
- Restore draft if user returns to form
- Show "Draft saved" indicator with timestamp

**Relationship Input with Autocomplete:**
\`\`\`typescript
// As user types name, suggest from previous entries
// Show: "3 previous wounds with 'father'"
// Allow free-text if name is new
// Add role selector (origin/witness) inline
// Optional safety/interaction metadata in expandable section
\`\`\`

**Keyboard Shortcuts:**
- `Cmd/Ctrl + S` - Save wound
- `Cmd/Ctrl + K` - Open feeling selector
- `Esc` - Cancel and return to dashboard
- `Tab` - Navigate between fields naturally

**Mobile Optimization:**
- Large touch targets (minimum 44x44px)
- Native select for feeling on mobile
- Textarea expands with content
- Bottom sheet for relationship metadata
- Sticky save button

**Accessibility:**
- Semantic HTML (proper form structure)
- ARIA labels for all inputs
- Focus management (trap in modal if modal)
- Error messages linked to fields
- Screen reader friendly

### Data Flow

\`\`\`
User Input
    ↓
Form Validation (Zod)
    ↓
Auto-Save Draft (localStorage) ← every 30s
    ↓
User Submits
    ↓
Final Validation
    ↓
Save to IndexedDB (Dexie)
    ↓
Clear Draft
    ↓
Toast Notification ("Wound saved")
    ↓
Navigate to Dashboard or New Entry (user choice)
\`\`\`

### Error Handling

**Validation Errors:**
- Inline error messages below fields
- Red border on invalid fields
- Summary at top of form (screen reader)
- Don't lose user's data - keep in form

**Storage Errors:**
- Unlikely (IndexedDB is very reliable)
- If fails, offer to download as JSON
- Retry logic (3 attempts)
- Clear error message with next steps

**Draft Recovery:**
- On form load, check for draft
- If exists: "You have an unsaved wound. Restore draft?"
- Two buttons: "Restore" | "Start Fresh"
- Show draft timestamp

### Special Considerations

**Cultural Sensitivity:**
- Use "reclaim" not "fix" in helper text
- Avoid clinical/medical terminology
- Frame positively: "Document your healing journey"
- Respect that wounds are teachers

**Privacy:**
- Never send data to server (local-only)
- No analytics or tracking
- Clear data ownership messaging
- Easy data export

**Eight Feelings Framework:**
- Accurate representation of each stage
- Include source attribution
- Non-pathologizing language
- Show both healthy and out-of-harmony states

---

## Acceptance Criteria

**The Quick Entry Form is complete when:**

✅ User can select feeling 1-8 with visual feedback
✅ Can enter wound description with markdown support
✅ Can add bullet points dynamically (add/remove)
✅ Can tag relationships with role and metadata
✅ Autocomplete suggests previous relationship names
✅ Form validates before submission
✅ Draft auto-saves every 30 seconds
✅ Draft can be recovered after page refresh
✅ Saves to IndexedDB successfully
✅ Shows success toast on save
✅ Works completely offline
✅ Mobile responsive (< 768px)
✅ Keyboard accessible (all shortcuts work)
✅ Screen reader friendly
✅ Save happens in < 500ms for typical wound
✅ No data loss under any circumstances

**Performance Targets:**
- Initial render: < 200ms
- Auto-save: < 100ms
- Submit save: < 500ms
- Autocomplete suggestions: < 50ms

**Quality Targets:**
- Zero accessibility violations (axe-core)
- Lighthouse score > 90
- Works in Chrome, Firefox, Safari, Edge
- Works on iOS Safari and Chrome Android

---

## Testing Scenarios

### Happy Path
1. User opens form
2. Selects Feeling 4 (Accomplishment)
3. Enters description: "Never praised for my art as a child"
4. Adds bullet point: "Father said it was a waste of time"
5. Adds origin person: "father" (safe: unknown)
6. Clicks Save
7. Sees success toast
8. Redirected to dashboard
9. Wound appears in list

### Auto-Save Recovery
1. User starts filling form
2. Selects Feeling 2
3. Enters partial description
4. Closes browser tab (accidentally)
5. Returns to form
6. Sees "Restore draft?" prompt
7. Clicks Restore
8. All data intact

### Validation
1. User clicks Save without selecting feeling
2. Sees error: "Please select a feeling stage"
3. User selects feeling but leaves all fields empty
4. Sees error: "Please provide wound description or details"
5. User adds 5-character description
6. Sees error: "Description must be at least 10 characters"

### Relationship Autocomplete
1. User previously saved wound with "father"
2. User creates new wound
3. Types "fa" in origin person field
4. Sees suggestion: "father (3 previous wounds)"
5. Selects from dropdown
6. Name auto-filled

### Mobile Experience
1. User on iPhone opens form
2. Taps feeling selector
3. Native iOS select appears (better UX)
4. Selects feeling
5. Taps description textarea
6. Virtual keyboard appears, textarea expands
7. Enters description
8. Sticky save button always visible
9. Taps Save
10. Success!

---

## Future Enhancements (Post-MVP)

- **Voice Input:** Speak wound description, auto-transcribe
- **Photo Attachment:** Attach images (journaling, ceremony photos)
- **Templates:** Pre-fill common wound patterns
- **Guided Mode:** Step-by-step wizard for first-time users
- **Batch Entry:** Import multiple wounds from notes
- **Pattern Suggestions:** "This wound seems related to Feeling 3..."
- **Ceremonial Timer:** Track time spent documenting
- **Sharing:** Export single wound as shareable markdown

---

## Dependencies

**Required:**
- React Hook Form (form state management)
- Zod (validation)
- Dexie (IndexedDB wrapper)
- Tailwind CSS (styling)
- shadcn/ui (UI components)
- Lucide React (icons)

**Optional:**
- react-markdown (preview description)
- cmdk (command palette for power users)

---

## Technical Notes

### State Management
\`\`\`typescript
// Use React Hook Form for form state
// Use Dexie hooks for database operations
// Use localStorage for draft persistence

const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<WoundFormData>({
  resolver: zodResolver(woundSchema),
  defaultValues: restoreDraft() // Load draft if exists
});

useEffect(() => {
  const subscription = watch((data) => {
    debouncedSaveDraft(data); // Auto-save every 30s
  });
  return () => subscription.unsubscribe();
}, [watch]);
\`\`\`

### Draft Persistence
\`\`\`typescript
const DRAFT_KEY = 'wound-form-draft';

function saveDraft(data: WoundFormData) {
  localStorage.setItem(DRAFT_KEY, JSON.stringify({
    data,
    timestamp: new Date().toISOString()
  }));
}

function restoreDraft(): WoundFormData | null {
  const draft = localStorage.getItem(DRAFT_KEY);
  if (!draft) return null;
  
  const { data, timestamp } = JSON.parse(draft);
  const age = Date.now() - new Date(timestamp).getTime();
  
  // Don't restore drafts older than 24 hours
  if (age > 24 * 60 * 60 * 1000) {
    clearDraft();
    return null;
  }
  
  return data;
}

function clearDraft() {
  localStorage.removeItem(DRAFT_KEY);
}
\`\`\`

### Autocomplete Implementation
\`\`\`typescript
function useRelationshipAutocomplete() {
  const [suggestions, setSuggestions] = useState<string[]>([]);
  
  const loadSuggestions = useCallback(async (query: string) => {
    if (query.length < 1) {
      setSuggestions([]);
      return;
    }
    
    // Query IndexedDB for unique relationship names
    const allWounds = await db.wounds.toArray();
    const names = allWounds
      .flatMap(w => w.relationships.map(r => r.name))
      .filter(name => name.toLowerCase().includes(query.toLowerCase()));
    
    // Deduplicate and count
    const nameCounts = names.reduce((acc, name) => {
      acc[name] = (acc[name] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    setSuggestions(
      Object.entries(nameCounts)
        .sort(([, a], [, b]) => b - a) // Most frequent first
        .slice(0, 5) // Top 5
        .map(([name, count]) => `${name} (${count} previous)`)
    );
  }, []);
  
  return { suggestions, loadSuggestions };
}
\`\`\`

---

This specification provides everything needed to build a culturally respectful, privacy-first, therapeutically effective wound entry form. Build with intention. 🔥
