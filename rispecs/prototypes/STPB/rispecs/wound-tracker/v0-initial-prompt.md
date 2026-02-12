# Initial v0 Prompt - Eight Feelings Wound Tracking System

## Project Overview

Build a Next.js 14+ therapeutic tracking application for documenting emotional wounds using the Eight Feelings Indigenous developmental psychology framework. Privacy-first, local-storage based, with markdown export capabilities.

---

## Core Requirements

### Technology Stack
- **Framework:** Next.js 14+ (App Router)
- **Language:** TypeScript (strict mode)
- **Styling:** Tailwind CSS
- **UI Components:** shadcn/ui (install: button, card, form, input, textarea, select, dialog, badge, separator)
- **Icons:** Lucide React
- **Storage:** Browser localStorage + IndexedDB (use Dexie.js)
- **Forms:** React Hook Form + Zod validation
- **Date Handling:** date-fns

### Installation Commands
\`\`\`bash
npx create-next-app@latest eight-feelings-tracker --typescript --tailwind --app
cd eight-feelings-tracker
npx shadcn-ui@latest init
npx shadcn-ui@latest add button card form input textarea select dialog badge separator
npm install dexie react-hook-form zod @hookform/resolvers lucide-react date-fns
\`\`\`

---

## MVP Features (Build These First)

### 1. Quick Entry Form for Wounds
**Location:** `/wounds/new`

**Form Fields:**
- **Feeling Selection** (required): Dropdown or visual selector for feelings 1-8
  - Display: Feeling number + name + age range
  - Example: "2 - Autonomy/Independence (1-2 years)"
- **Wound Description** (required): Textarea, markdown-friendly
- **Bullet Points** (optional): Dynamic list for specific wound details
- **Origin Person** (optional): Free-text input with autocomplete from previous entries
- **Witness Person** (optional): Free-text input with autocomplete
- **Safety Level** (optional): Radio buttons (safe/unsafe/unknown)
- **Interaction Type** (optional): Checkboxes (witnessing/listening)
- **Source** (optional): Where this came from (e.g., "therapy session", "meditation")
- **Additional Notes** (optional): Free-form notes

**Validation:**
- Feeling ID (1-8) required
- Description must be at least 10 characters
- At least one of: description, bullet points, or relationships must be present

**UX:**
- Auto-save draft to localStorage every 30 seconds
- Keyboard shortcuts: Cmd/Ctrl+S to save, Cmd/Ctrl+K for command palette
- Clear visual feedback on save success

### 2. List View by Feeling Category
**Location:** `/` (main dashboard)

**Features:**
- **Filter by Feeling:** Dropdown to select feeling 1-8 or "All"
- **Sort Options:** 
  - Newest first (default)
  - Oldest first
  - By feeling number
- **Search:** Full-text search across descriptions, bullet points, relationships
- **Wound Cards:** Display:
  - Feeling name and number
  - First 100 characters of description (with "read more")
  - Relationship tags (origin/witness)
  - Timestamp
  - Edit/Delete actions
- **Empty State:** Beautiful illustration when no wounds yet

**Layout:**
- Collapsible sections for each feeling
- Visual indicator of wound count per feeling
- Click wound card to view/edit details

### 3. Markdown Export
**Location:** `/export` or button on dashboard

**Export Format:**
\`\`\`markdown
# Eight Feelings Wound Tracking

Exported: [Date and Time]

---

## Feeling 1: Trust (First year)
*Healthy: Trust in world and people | Out-of-harmony: Mistrust*

### Wound: [Description]
- [Bullet point 1]
- [Bullet point 2]

**Relationships:**
- Origin: [Name] (safety: [level])
- Witness: [Name] (interaction: [type])

**Source:** [Source]
**Documented:** [Date]

---

[Repeat for each wound, organized by feeling]

---

## Summary
- Total Wounds: [X]
- Most Common Feeling: [Y]
- Relationships Tracked: [Z]
\`\`\`

**Features:**
- Copy to clipboard button
- Download as .md file
- Export all or filtered wounds
- Preserve triple backtick formatting
- Include metadata (export date, version)

---

## Data Models

### TypeScript Types

\`\`\`typescript
// lib/types.ts

export type FeelingStage = {
  id: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  name: string;
  ageRange: string;
  developmentalAge: string;
  healthyCondition: string;
  outOfHarmony: string;
  description: string;
  color: string; // for visual distinction
};

export type RelationshipRole = "origin" | "witness" | "both";
export type SafetyLevel = "safe" | "unsafe" | "unknown";
export type InteractionType = "witnessing" | "listening" | "both";

export type WoundRelationship = {
  name: string;
  role: RelationshipRole;
  safetyLevel?: SafetyLevel;
  interactionType?: InteractionType;
  notes?: string;
};

export type Wound = {
  id: string; // UUID
  feelingId: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  description: string;
  bulletPoints: string[];
  relationships: WoundRelationship[];
  source?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
};

export type WoundDraft = Partial<Omit<Wound, "id" | "createdAt" | "updatedAt">>;
\`\`\`

### Eight Feelings Data

\`\`\`typescript
// lib/eight-feelings.ts

export const EIGHT_FEELINGS: FeelingStage[] = [
  {
    id: 1,
    name: "Trust",
    ageRange: "First year",
    developmentalAge: "0-1 years",
    healthyCondition: "Trust in world and people",
    outOfHarmony: "Mistrust - world feels unsafe",
    description: "Trust includes tender loving care and bodily contact. The infant must know that people are good and trustworthy.",
    color: "#E8F5E9" // Light green
  },
  {
    id: 2,
    name: "Autonomy/Independence",
    ageRange: "Second year",
    developmentalAge: "1-2 years",
    healthyCondition: "Independence and healthy decision-making",
    outOfHarmony: "Shame and Doubt",
    description: "The feeling of independence: 'I love this world and want all it offers.' Encouraged to explore and become one's own being.",
    color: "#E3F2FD" // Light blue
  },
  {
    id: 3,
    name: "Initiative",
    ageRange: "3-7 years",
    developmentalAge: "3-7 years",
    healthyCondition: "Active imagination and healthy boundaries",
    outOfHarmony: "Guilt - feeling foolish",
    description: "Initiative supports active imagination, role playing, and healthy testing of boundaries between imagination and reality.",
    color: "#F3E5F5" // Light purple
  },
  {
    id: 4,
    name: "Accomplishment",
    ageRange: "8-11 years",
    developmentalAge: "8-11 years",
    healthyCondition: "Feeling good at doing something",
    outOfHarmony: "Low Self-Esteem",
    description: "Learning to feel good for something and good at doing something. Receiving praise and recognition for accomplishments.",
    color: "#FFF9C4" // Light yellow
  },
  {
    id: 5,
    name: "Identity",
    ageRange: "12-18 years",
    developmentalAge: "12-18 years",
    healthyCondition: "Knowing who you are",
    outOfHarmony: "Inferiority - lack of self-worth",
    description: "Learning to belong and be somebody. Developing answers to: Who am I? Why am I here? Where am I going?",
    color: "#FFE0B2" // Light orange
  },
  {
    id: 6,
    name: "Intimacy",
    ageRange: "19-30 years",
    developmentalAge: "19-30 years",
    healthyCondition: "Sharing thoughts and feelings openly",
    outOfHarmony: "Isolation - unable to form close relationships",
    description: "Learning to share innermost thoughts and feelings with friends openly, without worrying about what others think.",
    color: "#FFCCBC" // Light coral
  },
  {
    id: 7,
    name: "Generativity",
    ageRange: "30-40 years",
    developmentalAge: "30-40 years",
    healthyCondition: "Unselfish giving and service",
    outOfHarmony: "Stagnation - self-centered",
    description: "Participating in unselfish giving and sharing. Giving to and guiding others without 'what's in it for me?'",
    color: "#C8E6C9" // Light sage
  },
  {
    id: 8,
    name: "Integrity",
    ageRange: "Remainder of life",
    developmentalAge: "40+ years",
    healthyCondition: "Sense of values and purpose",
    outOfHarmony: "Despair - fear and hopelessness",
    description: "Becoming a mentally healthy adult. Seeing order and value in the world. Living with one's own values and code of life.",
    color: "#D1C4E9" // Light lavender
  }
];

export function getFeelingById(id: number): FeelingStage | undefined {
  return EIGHT_FEELINGS.find(f => f.id === id);
}

export function getFeelingColor(id: number): string {
  return getFeelingById(id)?.color || "#FFFFFF";
}
\`\`\`

### Database Schema (Dexie/IndexedDB)

\`\`\`typescript
// lib/db.ts

import Dexie, { Table } from 'dexie';
import { Wound } from './types';

export class WoundDatabase extends Dexie {
  wounds!: Table<Wound, string>;

  constructor() {
    super('EightFeelingsDB');
    
    this.version(1).stores({
      wounds: 'id, feelingId, createdAt, updatedAt, *relationships.name'
    });
  }
}

export const db = new WoundDatabase();
\`\`\`

---

## UI/UX Requirements

### Design Language
- **Minimal and Calm:** Therapeutic tool should feel safe and non-intrusive
- **Accessible:** WCAG 2.1 AA compliance
- **Mobile-First:** Works beautifully on phones (many users document on-the-go)
- **Color Coding:** Each feeling has subtle color (see EIGHT_FEELINGS data)
- **Typography:** Readable fonts, sufficient line height, comfortable sizing

### Key Interactions
1. **Quick Add:** Floating action button (FAB) to add wound from anywhere
2. **Keyboard Shortcuts:** Power users love keyboard navigation
3. **Auto-Save:** Never lose work - draft auto-saves
4. **Confirmation:** Delete actions require confirmation
5. **Feedback:** Toast notifications for save/delete/export actions

### Respectful Language
- **Never use "fix" or "cure"** - use "reclaim" or "develop"
- **Avoid clinical terms** - use "wound" not "trauma" or "disorder"
- **Frame positively** - emphasis on growth and healing
- **Cultural respect** - acknowledge Indigenous framework source

### Empty States
- Beautiful, encouraging messages
- Clear next actions
- Optional onboarding for first-time users

---

## File Structure

\`\`\`
eight-feelings-tracker/
├── app/
│   ├── layout.tsx              # Root layout with providers
│   ├── page.tsx                # Dashboard (wound list)
│   ├── wounds/
│   │   ├── new/
│   │   │   └── page.tsx        # New wound form
│   │   └── [id]/
│   │       ├── page.tsx        # View/edit wound
│   │       └── edit/page.tsx   # Edit mode
│   ├── export/
│   │   └── page.tsx            # Export interface
│   └── settings/
│       └── page.tsx            # App settings (future)
├── components/
│   ├── ui/                     # shadcn components
│   ├── feelings-selector.tsx  # Visual feeling picker
│   ├── wound-form.tsx          # Reusable form component
│   ├── wound-card.tsx          # Display wound in list
│   ├── relationship-input.tsx  # Relationship entry with autocomplete
│   └── markdown-preview.tsx    # Preview exported markdown
├── lib/
│   ├── db.ts                   # Dexie database
│   ├── types.ts                # TypeScript types
│   ├── eight-feelings.ts       # Framework data
│   ├── export.ts               # Markdown export logic
│   ├── utils.ts                # General utilities
│   └── hooks/
│       ├── use-wounds.ts       # Wound CRUD operations
│       ├── use-relationships.ts # Relationship autocomplete
│       └── use-auto-save.ts    # Draft auto-save
└── public/
    └── eight-feelings-wheel.svg # Visual framework diagram (optional)
\`\`\`

---

## Implementation Checklist

### Phase 1: Foundation (Day 1)
- [ ] Initialize Next.js project with TypeScript + Tailwind
- [ ] Install and configure shadcn/ui
- [ ] Set up Dexie database schema
- [ ] Create TypeScript types
- [ ] Add Eight Feelings data constants
- [ ] Build basic layout and navigation

### Phase 2: Core Features (Day 2-3)
- [ ] Build wound entry form with validation
- [ ] Implement local storage (IndexedDB via Dexie)
- [ ] Create dashboard with wound list
- [ ] Add filter/search functionality
- [ ] Build relationship input with autocomplete
- [ ] Implement feeling selector component

### Phase 3: Polish (Day 4)
- [ ] Add markdown export functionality
- [ ] Implement auto-save for drafts
- [ ] Create empty states
- [ ] Add keyboard shortcuts
- [ ] Responsive design testing
- [ ] Accessibility audit (basic)

### Phase 4: Testing & Refinement (Day 5)
- [ ] User testing with sample wounds
- [ ] Edge case handling
- [ ] Performance optimization
- [ ] Export/import validation
- [ ] Documentation (README)

---

## Success Criteria

**The MVP is complete when:**
1. ✅ User can add a wound in under 2 minutes
2. ✅ Wounds are persisted in browser (survive refresh)
3. ✅ Can filter/search wounds by feeling
4. ✅ Markdown export produces well-formatted output
5. ✅ Works completely offline
6. ✅ Mobile-responsive and accessible
7. ✅ No data loss on export/import round-trip
8. ✅ Cultural framework accurately represented

---

## Important Notes

### Cultural Sensitivity
- This uses **Indigenous knowledge** from "Strengthening Our Families"
- Always attribute the Eight Feelings framework to its source
- Use **non-pathologizing language** throughout
- Frame as **developmental opportunity** not disorder
- **Two-eyed seeing:** Respect both Indigenous wisdom and Western tech

### Privacy & Ethics
- **No tracking or analytics** - user privacy paramount
- **Data sovereignty** - user owns and controls all data
- **Local-first** - works without internet
- **Export freedom** - get data out anytime
- This is a **therapeutic tool**, not medical software

### Technical Philosophy
- **Progressive enhancement** - works without JS (mostly)
- **Accessibility first** - WCAG 2.1 AA minimum
- **Performance** - fast, even with 100+ wounds
- **Simplicity** - don't add features that aren't essential
- **Offline-first** - assume no network

---

## Next Steps After MVP

**Post-Launch Enhancements:**
1. Pattern recognition dashboard (visual insights)
2. Relationship graph visualization
3. Cloud backup (optional, encrypted)
4. Mobile app (React Native wrapper)
5. Ceremonial session structure integration
6. Print/PDF export option
7. Import from other formats
8. Multi-language support

**Community Features (Optional):**
- Self-hosted deployment guide
- Therapist/client shared access
- Recovery circle group tracking
- Anonymous pattern aggregation (with consent)

---

## Questions for Developer

Before starting, ensure you understand:

1. **Eight Feelings Framework:** Do you understand the developmental stages and why this matters for Indigenous healing work?

2. **Privacy Requirements:** Are you comfortable building a truly local-first app with zero external dependencies?

3. **Cultural Respect:** Will you use non-pathologizing language and honor the Indigenous source?

4. **Simplicity First:** Can you resist feature creep and build the minimal viable product first?

5. **Accessibility:** Are you familiar with WCAG guidelines and semantic HTML?

If "yes" to all, you're ready to build something meaningful that serves healing work. 🙏

---

## Resources

- **Eight Feelings Source:** "Strengthening Our Families" (White Bison Wellbriety materials)
- **Cultural Context:** Indigenous developmental psychology framework
- **License Recommendation:** IKSL (Indigenous Knowledge Stewardship License)
- **Design Inspiration:** Minimal, calm, therapeutic apps
- **Accessibility:** WCAG 2.1 Quick Reference

---

**Let's build this with care, respect, and intention. This tool serves healing work.** 🔥
