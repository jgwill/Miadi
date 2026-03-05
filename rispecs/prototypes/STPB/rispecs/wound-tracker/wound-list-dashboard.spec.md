# RISE Specification: Wound List Dashboard

## Desired Outcome

Users can view, search, filter, and organize their documented wounds to discover patterns across the Eight Feelings framework. The dashboard serves as both an overview and a gateway to deeper healing insights.

**Success Looks Like:**
- See all wounds at a glance
- Filter by specific feeling (1-8)
- Search across descriptions and relationships
- Sort by date or feeling
- Quick access to edit/delete
- Visual indicators of wound distribution
- Patterns become visible over time

---

## Current Reality

Without a structured dashboard, users:
- Have wounds scattered across notebooks, apps, memory
- Can't see patterns across developmental stages
- Struggle to connect related wounds
- Don't notice relationship patterns
- Can't quantify wound distribution
- Have no overview of healing journey

**Existing Solutions Fall Short:**
- Generic list apps: No Eight Feelings context
- Therapy journals: Text-heavy, no structure
- Note apps: No filtering, no pattern recognition
- Nothing connects wounds to developmental framework

---

## Structural Tension

**The Gap:**
Between **scattered, fragmented wound documentation** and **organized, pattern-revealing overview** that supports healing insights.

Users need to:
- Quickly scan all documented wounds
- Filter to specific developmental stages
- Search for relationship patterns
- Understand wound distribution
- Access specific wounds for review/editing

**Core Tension:**
Balancing **comprehensive overview** with **focused detail** without overwhelming the user.

---

## Implementation Details

### Dashboard Layout

\`\`\`
┌─────────────────────────────────────────────────┐
│  Eight Feelings Wound Tracker          [+ Add]  │
├─────────────────────────────────────────────────┤
│                                                  │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐        │
│  │ Filter   │ │ Sort     │ │ Search   │        │
│  │ Feeling  │ │ Newest ▼ │ │ [____]   │        │
│  └──────────┘ └──────────┘ └──────────┘        │
│                                                  │
│  ┌─────────────────────────────────────────┐   │
│  │ 📊 Overview                              │   │
│  │ 12 total wounds across 6 feelings        │   │
│  │ Most common: Autonomy (4), Identity (3)  │   │
│  └─────────────────────────────────────────┘   │
│                                                  │
│  ┌─── Feeling 2: Autonomy/Independence ─────┐  │
│  │                                  [4 wounds]│  │
│  ├─────────────────────────────────────────┤   │
│  │ 🟦 Never allowed to make my own choices  │   │
│  │    • Father controlled every decision    │   │
│  │    🏷️ father, Ava • 3 days ago          │   │
│  │    [Edit] [Delete]                       │   │
│  ├─────────────────────────────────────────┤   │
│  │ 🟦 Shamed for wanting independence       │   │
│  │    • Made fun of for trying new things   │   │
│  │    🏷️ father • 1 week ago               │   │
│  │    [Edit] [Delete]                       │   │
│  └─────────────────────────────────────────┘   │
│                                                  │
│  ┌─── Feeling 4: Accomplishment ────────────┐  │
│  │                                  [3 wounds]│  │
│  │ [Collapsed - click to expand]            │   │
│  └─────────────────────────────────────────┘   │
│                                                  │
│  [Load more...]                                 │
│                                                  │
└─────────────────────────────────────────────────┘
\`\`\`

### Core Features

**1. Filter by Feeling**
- Dropdown or visual selector for feelings 1-8
- "All Feelings" option (default)
- Shows count per feeling: "Autonomy (4 wounds)"
- Filter updates URL: `/wounds?feeling=2`
- Persists across sessions (localStorage)

**2. Sort Options**
- Newest first (default)
- Oldest first
- By feeling number (1→8 or 8→1)
- By relationship frequency
- Most recently updated

**3. Search**
- Full-text search across:
  - Wound descriptions
  - Bullet points
  - Relationship names
  - Source field
  - Notes
- Real-time filtering (debounced 300ms)
- Highlight matching terms
- Shows match count: "3 results for 'father'"

**4. Overview Summary**
- Total wound count
- Feelings distribution (visual bar chart)
- Most common feelings
- Most mentioned relationships
- Recent activity (last 7 days, 30 days)
- Can be collapsed/hidden

**5. Wound Cards**
- **Compact View (default):**
  - Feeling badge (number + name + color)
  - First 100 chars of description (with "...more")
  - Bullet points (first 2, then "...X more")
  - Relationship tags as chips
  - Timestamp (relative: "3 days ago")
  - Quick actions: Edit | Delete | View Full
  
- **Expanded View (on click):**
  - Full description
  - All bullet points
  - All relationships with metadata
  - Source field
  - Notes
  - Full timestamp
  - Actions: Edit | Delete | Duplicate | Export Single

**6. Collapsible Sections**
- Each feeling is a collapsible section
- Shows wound count in header
- Expand/collapse all button
- Remember state in localStorage
- Smooth animations (300ms ease-in-out)

**7. Empty States**
- **No wounds yet:** Beautiful illustration + "Start your healing journey" CTA
- **No results:** "No wounds match your search" + clear filters button
- **Specific feeling:** "No wounds for [Feeling Name] yet" + add wound CTA

**8. Quick Actions**
- Floating Action Button (FAB): Add new wound
- Bulk actions (select multiple):
  - Export selected
  - Delete selected (with confirmation)
  - Change feeling (re-categorize)
- Keyboard shortcuts: `N` for new, `?` for help

---

## UI Component Specifications

### Wound Card Component

\`\`\`typescript
interface WoundCardProps {
  wound: Wound;
  expanded?: boolean;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onToggle: (id: string) => void;
}

function WoundCard({ wound, expanded = false, onEdit, onDelete, onToggle }: WoundCardProps) {
  const feeling = getFeelingById(wound.feelingId);
  
  return (
    <Card 
      className="hover:shadow-md transition-shadow cursor-pointer"
      style={{ borderLeftColor: feeling?.color, borderLeftWidth: 4 }}
      onClick={() => onToggle(wound.id)}
    >
      <CardHeader>
        <div className="flex items-center justify-between">
          <Badge style={{ backgroundColor: feeling?.color }}>
            {wound.feelingId} - {feeling?.name}
          </Badge>
          <span className="text-sm text-muted-foreground">
            {formatDistanceToNow(wound.createdAt)} ago
          </span>
        </div>
      </CardHeader>
      
      <CardContent>
        <p className="line-clamp-3 mb-2">
          {wound.description}
        </p>
        
        {wound.bulletPoints.length > 0 && (
          <ul className="list-disc list-inside space-y-1 text-sm">
            {wound.bulletPoints.slice(0, expanded ? undefined : 2).map((point, i) => (
              <li key={i}>{point}</li>
            ))}
            {!expanded && wound.bulletPoints.length > 2 && (
              <li className="text-muted-foreground">
                ...{wound.bulletPoints.length - 2} more
              </li>
            )}
          </ul>
        )}
        
        {wound.relationships.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {wound.relationships.map((rel, i) => (
              <Badge key={i} variant="outline">
                {rel.name} ({rel.role})
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
      
      <CardFooter className="justify-end space-x-2">
        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); onEdit(wound.id); }}>
          Edit
        </Button>
        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); onDelete(wound.id); }}>
          Delete
        </Button>
      </CardFooter>
    </Card>
  );
}
\`\`\`

### Overview Summary Component

\`\`\`typescript
interface OverviewSummaryProps {
  wounds: Wound[];
  onFilterFeeling: (feelingId: number) => void;
}

function OverviewSummary({ wounds, onFilterFeeling }: OverviewSummaryProps) {
  const distribution = wounds.reduce((acc, wound) => {
    acc[wound.feelingId] = (acc[wound.feelingId] || 0) + 1;
    return acc;
  }, {} as Record<number, number>);
  
  const sortedFeelings = Object.entries(distribution)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 3);
  
  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="text-lg">Overview</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div>
            <p className="text-sm text-muted-foreground">Total wounds</p>
            <p className="text-3xl font-bold">{wounds.length}</p>
          </div>
          
          <div>
            <p className="text-sm text-muted-foreground mb-2">Most common feelings</p>
            {sortedFeelings.map(([feelingId, count]) => {
              const feeling = getFeelingById(Number(feelingId));
              return (
                <button
                  key={feelingId}
                  onClick={() => onFilterFeeling(Number(feelingId))}
                  className="flex items-center justify-between w-full py-2 hover:bg-accent rounded-md px-2"
                >
                  <span>{feeling?.name}</span>
                  <Badge>{count} wounds</Badge>
                </button>
              );
            })}
          </div>
          
          <div>
            <p className="text-sm text-muted-foreground mb-2">Feeling distribution</p>
            <div className="space-y-2">
              {EIGHT_FEELINGS.map(feeling => {
                const count = distribution[feeling.id] || 0;
                const percentage = (count / wounds.length) * 100;
                
                return (
                  <div key={feeling.id}>
                    <div className="flex justify-between text-xs mb-1">
                      <span>{feeling.id} - {feeling.name}</span>
                      <span>{count} ({percentage.toFixed(0)}%)</span>
                    </div>
                    <div className="h-2 bg-secondary rounded-full overflow-hidden">
                      <div 
                        className="h-full transition-all duration-300"
                        style={{ 
                          width: `${percentage}%`,
                          backgroundColor: feeling.color
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
\`\`\`

### Collapsible Feeling Section

\`\`\`typescript
interface FeelingSectionProps {
  feeling: FeelingStage;
  wounds: Wound[];
  expanded: boolean;
  onToggle: () => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

function FeelingSection({ feeling, wounds, expanded, onToggle, onEdit, onDelete }: FeelingSectionProps) {
  return (
    <div className="mb-6">
      <button
        onClick={onToggle}
        className="flex items-center justify-between w-full p-4 bg-card hover:bg-accent rounded-lg border"
        style={{ borderLeftColor: feeling.color, borderLeftWidth: 4 }}
      >
        <div>
          <h3 className="text-lg font-semibold">
            Feeling {feeling.id}: {feeling.name}
          </h3>
          <p className="text-sm text-muted-foreground">{feeling.ageRange}</p>
        </div>
        <div className="flex items-center gap-4">
          <Badge>{wounds.length} wounds</Badge>
          {expanded ? <ChevronUp /> : <ChevronDown />}
        </div>
      </button>
      
      {expanded && (
        <div className="mt-4 space-y-4 pl-4">
          {wounds.map(wound => (
            <WoundCard
              key={wound.id}
              wound={wound}
              onEdit={onEdit}
              onDelete={onDelete}
              onToggle={() => {}}
            />
          ))}
        </div>
      )}
    </div>
  );
}
\`\`\`

---

## Data Operations

### Fetching Wounds

\`\`\`typescript
// hooks/use-wounds.ts

export function useWounds() {
  const [wounds, setWounds] = useState<Wound[]>([]);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    loadWounds();
  }, []);
  
  async function loadWounds() {
    try {
      const allWounds = await db.wounds
        .orderBy('createdAt')
        .reverse()
        .toArray();
      setWounds(allWounds);
    } catch (error) {
      console.error('Failed to load wounds:', error);
      toast.error('Could not load wounds');
    } finally {
      setLoading(false);
    }
  }
  
  return {
    wounds,
    loading,
    reload: loadWounds
  };
}
\`\`\`

### Filtering

\`\`\`typescript
function useWoundFilters() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFeeling, setSelectedFeeling] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'feeling'>('newest');
  
  function filterWounds(wounds: Wound[]): Wound[] {
    let filtered = [...wounds];
    
    // Filter by feeling
    if (selectedFeeling !== null) {
      filtered = filtered.filter(w => w.feelingId === selectedFeeling);
    }
    
    // Search
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(wound => 
        wound.description.toLowerCase().includes(query) ||
        wound.bulletPoints.some(bp => bp.toLowerCase().includes(query)) ||
        wound.relationships.some(r => r.name.toLowerCase().includes(query)) ||
        wound.source?.toLowerCase().includes(query) ||
        wound.notes?.toLowerCase().includes(query)
      );
    }
    
    // Sort
    if (sortBy === 'newest') {
      filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    } else if (sortBy === 'oldest') {
      filtered.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    } else if (sortBy === 'feeling') {
      filtered.sort((a, b) => a.feelingId - b.feelingId);
    }
    
    return filtered;
  }
  
  return {
    searchQuery,
    setSearchQuery,
    selectedFeeling,
    setSelectedFeeling,
    sortBy,
    setSortBy,
    filterWounds
  };
}
\`\`\`

### Delete with Confirmation

\`\`\`typescript
function useWoundDelete() {
  const [isDeleting, setIsDeleting] = useState(false);
  
  async function deleteWound(id: string) {
    // Show confirmation dialog
    const confirmed = await showConfirmDialog({
      title: 'Delete Wound?',
      description: 'This action cannot be undone. The wound will be permanently deleted.',
      confirmText: 'Delete',
      confirmVariant: 'destructive'
    });
    
    if (!confirmed) return;
    
    setIsDeleting(true);
    try {
      await db.wounds.delete(id);
      toast.success('Wound deleted');
      return true;
    } catch (error) {
      console.error('Failed to delete wound:', error);
      toast.error('Could not delete wound');
      return false;
    } finally {
      setIsDeleting(false);
    }
  }
  
  return { deleteWound, isDeleting };
}
\`\`\`

---

## Accessibility

**Keyboard Navigation:**
- `Tab` - Navigate between interactive elements
- `Enter` - Expand/collapse section, open wound
- `Space` - Toggle checkboxes, activate buttons
- `Escape` - Close modals, clear search
- `/` - Focus search input
- `N` - New wound (global)
- `?` - Show keyboard shortcuts

**Screen Reader Support:**
- Announce wound count changes
- Announce filter/search results
- ARIA labels on all buttons
- Live regions for dynamic updates
- Semantic HTML (proper headings, lists)

**Visual Accessibility:**
- Sufficient color contrast (4.5:1 minimum)
- Focus indicators on all interactive elements
- Color not sole indicator (use icons + text)
- Responsive text sizing
- Animations respect prefers-reduced-motion

---

## Performance Considerations

**Optimization Strategies:**

1. **Virtual Scrolling** (if > 100 wounds):
   - Render only visible wounds
   - Use `react-virtual` or similar
   - Maintain scroll position on filter

2. **Debounced Search:**
   - Wait 300ms after last keystroke
   - Cancel pending searches
   - Show loading indicator

3. **Memoization:**
   - Memoize filtered/sorted arrays
   - Memo components that don't need re-render
   - Use React.memo for WoundCard

4. **Lazy Loading:**
   - Load 20 wounds initially
   - "Load more" button or infinite scroll
   - Pagination in URL: `?page=2`

5. **IndexedDB Optimization:**
   - Index by feelingId for fast filtering
   - Index relationships for autocomplete
   - Batch operations where possible

**Performance Targets:**
- Initial load: < 500ms (20 wounds)
- Search results: < 100ms
- Filter change: < 50ms
- Smooth 60fps animations

---

## Acceptance Criteria

✅ Display all wounds grouped by feeling
✅ Filter by specific feeling or "All"
✅ Search across all wound fields
✅ Sort by newest, oldest, or feeling
✅ Overview summary with distribution
✅ Expand/collapse feeling sections
✅ Edit/delete wounds from dashboard
✅ Empty states for no wounds/no results
✅ Keyboard accessible
✅ Screen reader friendly
✅ Mobile responsive
✅ Handles 100+ wounds smoothly
✅ Real-time search with debouncing
✅ Delete confirmation required
✅ Persists filter/sort preferences
✅ Works completely offline

---

## Testing Scenarios

### Happy Path
1. User loads dashboard
2. Sees all 12 wounds grouped by feeling
3. Overview shows distribution
4. Clicks "Filter: Autonomy"
5. Sees 4 Autonomy wounds
6. Types "father" in search
7. Sees 3 matching wounds
8. Clicks wound to expand
9. Sees full details
10. Clicks Edit
11. Modifies wound
12. Saves
13. Returns to dashboard
14. Change persisted

### Empty States
1. New user with no wounds
2. Sees beautiful empty state
3. Clicks "Start your healing journey"
4. Opens new wound form
5. Adds first wound
6. Returns to dashboard
7. Sees wound displayed

### Search
1. User searches "shame"
2. Sees 2 results
3. Clears search
4. All wounds visible again
5. Searches "nonexistent"
6. Sees "No results" empty state
7. Clears search

### Delete
1. User clicks Delete on wound
2. Sees confirmation dialog
3. Clicks Cancel - nothing happens
4. Clicks Delete again
5. Clicks Confirm
6. Wound removed
7. Toast: "Wound deleted"
8. Can't undo (permanent)

---

## Future Enhancements

- **Pattern Recognition:** "You have 5 wounds in Autonomy with 'father'"
- **Timeline View:** Visual timeline of wound documentation
- **Relationship Graph:** Network diagram of people → wounds
- **Stats Dashboard:** Insights, trends, patterns over time
- **Export Filtered:** Export search results as markdown
- **Bulk Edit:** Select multiple, change feeling
- **Archive:** Hide healed wounds without deleting
- **Tags:** Custom tags beyond feelings
- **Reminders:** "Document your weekly healing reflection"

---

This dashboard serves as the central hub for wound tracking and pattern discovery. Build with care for the healing journey. 🔥
