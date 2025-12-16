# Eight Feelings Wound Tracking System - Project Brief

## Executive Summary

A Next.js web application for tracking and documenting emotional wounds in relation to the Eight Feelings developmental framework. This therapeutic tool helps users understand patterns across developmental stages, track relationships, and document healing journeys through Indigenous developmental psychology.

---

## Answers to v0 Implementation Questions

### 1. Development Framework
**Answer: Next.js 14+ with App Router**

**Technology Stack:**
- **Framework:** Next.js 14+ (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **Storage:** Initially local browser storage (localStorage + IndexedDB)
- **Future:** Optional cloud sync via Supabase
- **UI Components:** shadcn/ui for consistent design system
- **Icons:** Lucide React
- **Forms:** React Hook Form + Zod validation
- **Date/Time:** date-fns for temporal handling

**Rationale:** Next.js provides excellent developer experience, built-in routing, and easy deployment. Privacy-sensitive therapeutic content starts local but architecture allows future cloud sync.

---

### 2. Data Persistence Strategy

**Phase 1 (MVP): Local Browser Storage**
- **Primary:** IndexedDB via Dexie.js for structured wound data
- **Backup:** localStorage for user preferences and settings
- **Export:** Markdown files with triple backtick formatting
- **Import:** JSON and Markdown parsing for data migration

**Phase 2 (Optional): Cloud Sync**
- **Backend:** Supabase (PostgreSQL + Auth + Storage)
- **Sync Strategy:** Local-first with optional cloud backup
- **Privacy:** End-to-end encryption for therapeutic content
- **Authentication:** Email/password (Supabase Auth)

**Data Ownership:** User owns all data. Export at any time. No vendor lock-in.

**Rationale:** Therapeutic content is privacy-sensitive. Local-first ensures data sovereignty while allowing optional cloud backup for multi-device access.

---

### 3. Eight Feelings Framework - Complete Specification

**The 8 Feeling Categories (with age ranges):**

\`\`\`typescript
type FeelingStage = {
  id: number;
  name: string;
  ageRange: string;
  developmentalAge: string;
  healthyCondition: string;
  outOfHarmony: string;
  description: string;
}

const EIGHT_FEELINGS: FeelingStage[] = [
  {
    id: 1,
    name: "Trust",
    ageRange: "First year",
    developmentalAge: "0-1 years",
    healthyCondition: "Trust in world and people",
    outOfHarmony: "Mistrust - world feels unsafe",
    description: "Trust includes tender loving care and bodily contact. The infant must know that people are good and trustworthy and that the world is a good place."
  },
  {
    id: 2,
    name: "Autonomy/Independence",
    ageRange: "Second year",
    developmentalAge: "1-2 years",
    healthyCondition: "Independence and healthy decision-making",
    outOfHarmony: "Shame and Doubt - fearful, over-controlled",
    description: "The feeling of independence says, 'I love this world and want all it offers.' The child must be encouraged to become its own being through exploration."
  },
  {
    id: 3,
    name: "Initiative",
    ageRange: "3-7 years",
    developmentalAge: "3-7 years",
    healthyCondition: "Active imagination and healthy boundaries",
    outOfHarmony: "Guilt - feeling foolish, living in fantasy",
    description: "Initiative supports active imagination, role playing and pretending, and a healthy testing of the boundaries between imagination and reality."
  },
  {
    id: 4,
    name: "Accomplishment",
    ageRange: "8-11 years",
    developmentalAge: "8-11 years",
    healthyCondition: "Feeling good at doing something",
    outOfHarmony: "Low Self-Esteem - overly critical, lacks confidence",
    description: "A young person must learn to feel good for something, and good at doing something. They need to receive praise and recognition for their accomplishments."
  },
  {
    id: 5,
    name: "Identity",
    ageRange: "12-18 years",
    developmentalAge: "12-18 years",
    healthyCondition: "Knowing who you are and where you're going",
    outOfHarmony: "Inferiority - lack of self-worth, depression",
    description: "To have healthy identity, a young person must learn to belong and to be somebody. They develop answers to: Who am I?, Why am I here?, Where am I going?"
  },
  {
    id: 6,
    name: "Intimacy",
    ageRange: "19-30 years",
    developmentalAge: "19-30 years",
    healthyCondition: "Sharing thoughts and feelings openly",
    outOfHarmony: "Isolation - unable to form close relationships",
    description: "A person must learn to share ideas with friends, as well as openly sharing innermost thoughts and feelings, without worrying about what others think."
  },
  {
    id: 7,
    name: "Generativity",
    ageRange: "30-40 years",
    developmentalAge: "30-40 years",
    healthyCondition: "Unselfish giving and service to others",
    outOfHarmony: "Stagnation - self-centered, materialistic",
    description: "A person is able to participate in unselfish giving and sharing with others. Ability to give to and guide others without looking for 'what's in it for me?'"
  },
  {
    id: 8,
    name: "Integrity",
    ageRange: "Remainder of life",
    developmentalAge: "40+ years",
    healthyCondition: "Sense of values and worthwhileness",
    outOfHarmony: "Despair - fear, hopelessness, 'if only...'",
    description: "A person must become a mentally healthy adult. Involves seeing order and value in the world. A sense of one's own values, rules, and code of life."
  }
];
\`\`\`

**Wound Categories:**
- **No standard categories** - free-form documentation
- Users describe wounds in their own words
- System helps recognize patterns across feelings
- Bullet-point format for wound descriptions

**Example Wound Structure:**
\`\`\`
Feeling: 2 - Autonomy/Independence
Wound: Being made to feel ashamed for wanting to explore
- Father would criticize my curiosity
- Told to "stop asking questions"
- Made to feel my desires were wrong
\`\`\`

---

### 4. Relationship Tracking Specification

**Answer: Free-text entries with intelligent autocomplete**

**Relationship Types:**
- **Origin Person:** Who caused/inflicted the wound (e.g., "father", "mother", "teacher")
- **Witness Person:** Who saw you process the wound (e.g., "Ava", "Ariane", "therapist")
- **Relationship Context:** Nature of interaction (witnessing vs. listening)

**Implementation:**
\`\`\`typescript
type RelationshipRole = "origin" | "witness" | "both";

type Wound = {
  id: string;
  feelingId: number; // 1-8
  description: string;
  bulletPoints: string[];
  relationships: {
    name: string; // free-text: "father", "Ava", etc.
    role: RelationshipRole;
    safetyLevel?: "safe" | "unsafe" | "unknown";
    interactionType?: "witnessing" | "listening" | "both";
    notes?: string;
  }[];
  createdAt: Date;
  updatedAt: Date;
  source?: string; // e.g., "meeting notes", "ceremonial session"
};
\`\`\`

**Features:**
- Free-text entry (no rigid predefined lists)
- Autocomplete from previously entered names
- Relationship history tracking (see all wounds related to "father")
- Safety indicators for relationships
- Distinguish witnessing (observing) vs. listening (active engagement)

**No Timeline Tracking Initially** - focus on wound documentation and patterns

---

### 5. Priority Features (MVP)

**Must Have First (MVP):**

1. **Quick Entry Form for Wounds**
   - Select feeling (1-8) from visual selector
   - Text area for wound description
   - Bullet-point formatting support
   - Relationship tagging (origin/witness)
   - Timestamp and source tracking

2. **Markdown Export Functionality**
   - Export all wounds as markdown
   - Triple backtick code blocks for formatting
   - Organized by feeling category
   - Includes relationships and timestamps
   - Copy-to-clipboard button

3. **Simple List View by Feeling Category**
   - Filter by feeling (1-8)
   - Sort by date (newest/oldest)
   - Search across all wound descriptions
   - Collapsible sections for each feeling

**Nice to Have (Post-MVP):**

4. **Pattern Recognition Dashboard**
   - Visual overview of wounds by feeling
   - Relationship frequency analysis
   - Timeline view of wound documentation
   - Pattern insights (e.g., "Most wounds in Autonomy stage")

5. **Relationship Mapping Visualization**
   - Graph view of person → wounds connections
   - Safety indicators visualization
   - Witnessing vs. listening breakdown

6. **Advanced Search/Filter**
   - Full-text search across all fields
   - Filter by relationship, date range, feeling
   - Tag-based organization

---

### 6. Privacy/Security Requirements

**Use Case: Personal therapeutic tool (single-user initially)**

**Privacy Requirements:**
- **Data Sovereignty:** User owns all data
- **Local-First:** Data stored in browser by default
- **No Tracking:** No analytics, no telemetry
- **Export Freedom:** Export to markdown/JSON anytime
- **Deletion:** Complete data deletion on demand

**Security Features:**
- **Client-Side Encryption:** Optional password protection for local data
- **No Server Initially:** Eliminates server-side vulnerabilities
- **Future Cloud Sync:** End-to-end encryption if cloud backup added
- **Session Security:** Auto-lock after inactivity

**Multi-User Considerations (Future):**
- Self-hosted option
- Therapist-client shared access (with consent)
- Family sharing (e.g., recovery circles)
- NOT a commercial SaaS - community-owned infrastructure

**Therapeutic Content Protection:**
- This is NOT medical records software
- User responsible for their own data security
- Clear disclaimers about data sensitivity
- Encourage regular exports as backup

---

## Design Principles

**1. Ceremony-Aware Design**
- Respect for Indigenous knowledge framework
- Non-pathologizing language
- Emphasis on reclaiming vs. fixing
- Cultural humility in presentation

**2. Minimal and Focused**
- No unnecessary features
- Clean, distraction-free interface
- Mobile-first responsive design
- Accessibility (WCAG 2.1 AA)

**3. User Empowerment**
- Full data ownership
- Export at any time
- No vendor lock-in
- Clear, honest communication

**4. Privacy-First**
- Local-first architecture
- Optional cloud sync
- Transparent data handling
- User consent for everything

---

## Success Criteria

**MVP is successful if:**
1. User can document wounds by feeling in under 2 minutes
2. Export produces readable markdown in under 5 seconds
3. Can track at least 50 wounds without performance issues
4. Works offline completely
5. Zero data loss on export/import round-trip

**Long-term success if:**
1. User finds patterns they didn't see before
2. Supports healing/recovery journey meaningfully
3. Respects Indigenous framework authentically
4. Community adoption (therapists, recovery circles)
5. Remains free and open-source

---

## Cultural Context

**Indigenous Knowledge Framework:**
- Based on "Strengthening Our Families" teachings
- Eight Feelings developmental psychology
- Ceremony and circle work integration
- Red Road and Medicine Wheel principles
- 12 Steps recovery methodology

**Ethical Considerations:**
- This is sacred knowledge being used for healing
- Attribution to source material required
- No commercialization of Indigenous framework
- Reciprocity and accountability to community
- Two-eyed seeing: Western tech + Indigenous wisdom

**License Consideration:**
Recommend Indigenous Knowledge Stewardship License (IKSL) to protect framework while enabling ethical use.

---

## Technical Architecture

**Directory Structure:**
\`\`\`
eight-feelings-tracker/
├── app/
│   ├── layout.tsx
│   ├── page.tsx (dashboard)
│   ├── wounds/
│   │   ├── new/page.tsx
│   │   ├── [id]/page.tsx
│   │   └── components/
│   ├── export/page.tsx
│   └── settings/page.tsx
├── components/
│   ├── ui/ (shadcn components)
│   ├── feelings-selector.tsx
│   ├── wound-form.tsx
│   ├── wound-list.tsx
│   └── relationship-input.tsx
├── lib/
│   ├── db.ts (Dexie/IndexedDB)
│   ├── types.ts
│   ├── eight-feelings.ts (framework data)
│   └── export.ts (markdown generation)
├── hooks/
│   ├── use-wounds.ts
│   └── use-relationships.ts
└── public/
    └── eight-feelings-wheel.svg
\`\`\`

**Key Libraries:**
- `dexie` - IndexedDB wrapper
- `react-hook-form` - Form handling
- `zod` - Validation
- `date-fns` - Date formatting
- `lucide-react` - Icons
- `cmdk` - Command palette (future)

---

## Next Steps

1. **v0 Implementation:** Use this brief to build initial prototype
2. **Feedback Loop:** Test with user, iterate on UX
3. **Data Model Refinement:** Adjust based on actual usage
4. **Pattern Recognition:** Add intelligence for wound pattern analysis
5. **Community Review:** Share with Indigenous knowledge keepers for cultural accuracy

---

## Important Notes for v0

- **Start Simple:** MVP is quick entry + markdown export + list view
- **Free-Form Data:** No rigid structures - let user tell their story
- **Respectful Language:** Non-pathologizing, healing-focused
- **Indigenous Framework:** Accurately represent Eight Feelings teachings
- **Privacy-First:** Local storage, no external dependencies
- **Beautiful but Minimal:** Clean design that doesn't distract from therapeutic work

---

## Contact & Attribution

**Framework Source:** "Strengthening Our Families" - Indigenous developmental psychology
**Developer:** Guillaume (ceremonial technology researcher)
**Purpose:** Healing, recovery, and consciousness research
**License:** IKSL (Indigenous Knowledge Stewardship License) recommended
