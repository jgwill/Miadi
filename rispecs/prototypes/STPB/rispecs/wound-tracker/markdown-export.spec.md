# RISE Specification: Markdown Export

## Desired Outcome

Users can export their wound documentation as beautifully formatted markdown that:
- Preserves all wound data (descriptions, bullets, relationships, metadata)
- Organizes wounds by Eight Feelings framework
- Uses triple backtick formatting for copy-paste
- Includes summary statistics
- Can be shared with therapists, recovery circles, or kept for personal records
- Downloads as .md file or copies to clipboard

**Success Looks Like:**
- Export completes in < 5 seconds for 100+ wounds
- Markdown is perfectly formatted and readable
- Can paste directly into any markdown viewer
- Zero data loss on export
- Beautiful even when viewed as plain text
- Respects Indigenous framework presentation

---

## Current Reality

Users currently struggle to:
- Share wound documentation with therapists
- Create backups of their healing journey
- Review wounds outside the app
- Print or save for offline access
- Migrate to other systems if needed

**Pain Points:**
- No portable format for therapeutic content
- Difficult to share with support network
- Can't create physical copies
- Risk of data loss if browser storage cleared
- No way to integrate with other healing tools

**Existing Alternatives:**
- Manual copy-paste (loses structure)
- Screenshots (not searchable or editable)
- JSON export (not human-readable)
- Browser print (poor formatting)

---

## Structural Tension

**The Gap:**
Between **locked-in digital data** and **portable, shareable, human-readable documentation** that serves the healing journey beyond the app.

Users need:
- Full data export at any time
- Beautiful, readable formatting
- Preservation of Eight Feelings structure
- Ability to share with trusted people
- Backup for data sovereignty

**Core Tension:**
Balancing **completeness** (all data) with **readability** (not overwhelming).

---

## Implementation Details

### Export Format Specification

\`\`\`markdown
# Eight Feelings Wound Tracking

**Exported:** Saturday, November 15, 2025 at 2:34 PM
**Total Wounds:** 12
**Feelings Covered:** 6 of 8

---

## Summary

### Wound Distribution
- **Trust (0-1 years):** 0 wounds
- **Autonomy (1-2 years):** 4 wounds ⭐ Most common
- **Initiative (3-7 years):** 1 wound
- **Accomplishment (8-11 years):** 3 wounds
- **Identity (12-18 years):** 2 wounds
- **Intimacy (19-30 years):** 2 wounds
- **Generativity (30-40 years):** 0 wounds
- **Integrity (40+ years):** 0 wounds

### Relationship Patterns
- **father:** 7 wounds (origin: 5, witness: 2)
- **Ava:** 4 wounds (witness: 4)
- **Ariane:** 2 wounds (witness: 2)

### Most Active Period
- Last 7 days: 3 wounds
- Last 30 days: 8 wounds
- Last 90 days: 12 wounds

---

## Feeling 1: Trust (First Year)
*Healthy: Trust in world and people • Out-of-harmony: Mistrust - world feels unsafe*

No wounds documented for this feeling yet.

---

## Feeling 2: Autonomy/Independence (Second Year)
*Healthy: Independence and healthy decision-making • Out-of-harmony: Shame and Doubt*

### Wound: Never allowed to make my own choices
**Documented:** November 12, 2025 at 9:15 AM

\`\`\`
Father controlled every decision I made as a child
- What to wear
- What to eat
- Who to be friends with
- What activities to do
\`\`\`

**Relationships:**
- **father** (origin person) - Safety: unknown
- **Ava** (witness person) - Interaction: listening

**Source:** Meeting with Ava - ceremonial session

**Notes:** This wound connects to current difficulty making decisions. 
Noticing pattern of asking others what they think before knowing my own mind.

---

### Wound: Shamed for wanting independence
**Documented:** November 8, 2025 at 3:42 PM

\`\`\`
Made to feel ashamed whenever I tried to do things on my own
- "You're too young for that"
- "You'll mess it up"
- Discouraged from trying new things
\`\`\`

**Relationships:**
- **father** (origin person) - Safety: unsafe

**Source:** Therapy session

---

[Continue for each wound...]

---

## Appendix: Eight Feelings Framework

This wound tracking uses the **Eight Feelings** framework from "Strengthening Our Families" - an Indigenous developmental psychology model.

### The Eight Stages

1. **Trust** (First year) → vs. Mistrust
2. **Autonomy/Independence** (Second year) → vs. Shame and Doubt
3. **Initiative** (3-7 years) → vs. Guilt
4. **Accomplishment** (8-11 years) → vs. Low Self-Esteem
5. **Identity** (12-18 years) → vs. Inferiority
6. **Intimacy** (19-30 years) → vs. Isolation
7. **Generativity** (30-40 years) → vs. Stagnation
8. **Integrity** (Remainder of life) → vs. Despair

### Core Teaching

"We can get back the strength of the eight feelings even if we missed them growing up. The traditional ceremonies were designed to awaken these eight feelings in tribal members. Our Circles of Recovery and Wellbriety can also help us get these feelings back."

---

*Exported from Eight Feelings Wound Tracker*
*Framework source: "Strengthening Our Families" - Indigenous developmental psychology*
*This is sacred healing work. Handle with care and respect. 🔥*
\`\`\`

---

## Export Options

### 1. Copy to Clipboard
- **Button:** "Copy Markdown"
- **Behavior:** 
  - Copies full markdown to system clipboard
  - Shows toast: "Markdown copied to clipboard"
  - Changes button text briefly: "Copied! ✓"
- **Format:** Exactly as shown above
- **Use Case:** Quick share to messaging apps, notes

### 2. Download as File
- **Button:** "Download .md File"
- **Filename:** `eight-feelings-wounds-[YYYY-MM-DD].md`
  - Example: `eight-feelings-wounds-2025-11-15.md`
- **Behavior:**
  - Generates markdown blob
  - Triggers browser download
  - Shows toast: "File downloaded"
- **Use Case:** Long-term backup, sharing via email

### 3. Export Filtered/Selected
- **Checkbox:** "Export all wounds" (default)
- **Alternative:** "Export filtered wounds only"
- **Behavior:**
  - If search/filter active, offer to export just those
  - Shows preview: "Exporting 4 of 12 wounds"
  - Updates summary section accordingly
- **Use Case:** Share specific feeling's wounds with therapist

### 4. Format Options (Advanced)
- **Toggle:** "Include metadata" (default: on)
  - Turns off source, notes, created dates
  - Minimal format for sharing
- **Toggle:** "Include framework appendix" (default: on)
  - Educational context for recipients
- **Toggle:** "Include summary statistics" (default: on)
  - Overview section

---

## Technical Implementation

### Markdown Generation

\`\`\`typescript
// lib/export.ts

import { Wound } from './types';
import { EIGHT_FEELINGS, getFeelingById } from './eight-feelings';
import { format } from 'date-fns';

interface ExportOptions {
  includeMetadata?: boolean;
  includeAppendix?: boolean;
  includeSummary?: boolean;
  wounds?: Wound[]; // If provided, export only these
}

export function generateMarkdown(
  allWounds: Wound[], 
  options: ExportOptions = {}
): string {
  const {
    includeMetadata = true,
    includeAppendix = true,
    includeSummary = true,
    wounds = allWounds
  } = options;
  
  const now = new Date();
  const dateStr = format(now, 'PPPP'); // "Saturday, November 15, 2025"
  const timeStr = format(now, 'p'); // "2:34 PM"
  
  let markdown = `# Eight Feelings Wound Tracking\n\n`;
  markdown += `**Exported:** ${dateStr} at ${timeStr}\n`;
  markdown += `**Total Wounds:** ${wounds.length}\n`;
  
  // Calculate feelings covered
  const feelingIds = new Set(wounds.map(w => w.feelingId));
  markdown += `**Feelings Covered:** ${feelingIds.size} of 8\n\n`;
  
  markdown += `---\n\n`;
  
  // Summary section
  if (includeSummary) {
    markdown += generateSummary(wounds);
    markdown += `---\n\n`;
  }
  
  // Wounds by feeling
  for (const feeling of EIGHT_FEELINGS) {
    markdown += `## Feeling ${feeling.id}: ${feeling.name} (${feeling.ageRange})\n`;
    markdown += `*Healthy: ${feeling.healthyCondition} • Out-of-harmony: ${feeling.outOfHarmony}*\n\n`;
    
    const feelingWounds = wounds.filter(w => w.feelingId === feeling.id);
    
    if (feelingWounds.length === 0) {
      markdown += `No wounds documented for this feeling yet.\n\n`;
      markdown += `---\n\n`;
      continue;
    }
    
    for (const wound of feelingWounds) {
      markdown += generateWoundSection(wound, includeMetadata);
    }
    
    markdown += `---\n\n`;
  }
  
  // Framework appendix
  if (includeAppendix) {
    markdown += generateAppendix();
  }
  
  // Footer
  markdown += `*Exported from Eight Feelings Wound Tracker*\n`;
  markdown += `*Framework source: "Strengthening Our Families" - Indigenous developmental psychology*\n`;
  markdown += `*This is sacred healing work. Handle with care and respect. 🔥*\n`;
  
  return markdown;
}

function generateSummary(wounds: Wound[]): string {
  let summary = `## Summary\n\n`;
  
  // Wound distribution
  summary += `### Wound Distribution\n`;
  const distribution = wounds.reduce((acc, w) => {
    acc[w.feelingId] = (acc[w.feelingId] || 0) + 1;
    return acc;
  }, {} as Record<number, number>);
  
  const maxCount = Math.max(...Object.values(distribution));
  
  for (const feeling of EIGHT_FEELINGS) {
    const count = distribution[feeling.id] || 0;
    const marker = count === maxCount && count > 0 ? ' ⭐ Most common' : '';
    summary += `- **${feeling.name} (${feeling.developmentalAge}):** ${count} wounds${marker}\n`;
  }
  summary += `\n`;
  
  // Relationship patterns
  summary += `### Relationship Patterns\n`;
  const relationships = wounds.flatMap(w => w.relationships);
  const relationshipCounts = relationships.reduce((acc, rel) => {
    if (!acc[rel.name]) {
      acc[rel.name] = { total: 0, origin: 0, witness: 0 };
    }
    acc[rel.name].total++;
    if (rel.role === 'origin' || rel.role === 'both') acc[rel.name].origin++;
    if (rel.role === 'witness' || rel.role === 'both') acc[rel.name].witness++;
    return acc;
  }, {} as Record<string, { total: number; origin: number; witness: number }>);
  
  const sortedRelationships = Object.entries(relationshipCounts)
    .sort(([, a], [, b]) => b.total - a.total)
    .slice(0, 5); // Top 5
  
  for (const [name, counts] of sortedRelationships) {
    summary += `- **${name}:** ${counts.total} wounds (origin: ${counts.origin}, witness: ${counts.witness})\n`;
  }
  summary += `\n`;
  
  // Most active period
  summary += `### Most Active Period\n`;
  const now = new Date();
  const last7Days = wounds.filter(w => (now.getTime() - w.createdAt.getTime()) / (1000 * 60 * 60 * 24) <= 7).length;
  const last30Days = wounds.filter(w => (now.getTime() - w.createdAt.getTime()) / (1000 * 60 * 60 * 24) <= 30).length;
  const last90Days = wounds.filter(w => (now.getTime() - w.createdAt.getTime()) / (1000 * 60 * 60 * 24) <= 90).length;
  
  summary += `- Last 7 days: ${last7Days} wounds\n`;
  summary += `- Last 30 days: ${last30Days} wounds\n`;
  summary += `- Last 90 days: ${last90Days} wounds\n`;
  summary += `\n`;
  
  return summary;
}

function generateWoundSection(wound: Wound, includeMetadata: boolean): string {
  let section = `### Wound: ${wound.description.substring(0, 100)}${wound.description.length > 100 ? '...' : ''}\n`;
  
  if (includeMetadata) {
    section += `**Documented:** ${format(wound.createdAt, 'PPPp')}\n\n`;
  }
  
  // Description and bullet points
  section += `\`\`\`\n`;
  section += `${wound.description}\n`;
  if (wound.bulletPoints.length > 0) {
    for (const point of wound.bulletPoints) {
      section += `- ${point}\n`;
    }
  }
  section += `\`\`\`\n\n`;
  
  // Relationships
  if (wound.relationships.length > 0) {
    section += `**Relationships:**\n`;
    for (const rel of wound.relationships) {
      section += `- **${rel.name}** (${rel.role} person)`;
      if (rel.safetyLevel) {
        section += ` - Safety: ${rel.safetyLevel}`;
      }
      if (rel.interactionType) {
        section += ` - Interaction: ${rel.interactionType}`;
      }
      section += `\n`;
      if (rel.notes) {
        section += `  ${rel.notes}\n`;
      }
    }
    section += `\n`;
  }
  
  // Source
  if (includeMetadata && wound.source) {
    section += `**Source:** ${wound.source}\n\n`;
  }
  
  // Notes
  if (includeMetadata && wound.notes) {
    section += `**Notes:** ${wound.notes}\n\n`;
  }
  
  section += `---\n\n`;
  
  return section;
}

function generateAppendix(): string {
  let appendix = `## Appendix: Eight Feelings Framework\n\n`;
  appendix += `This wound tracking uses the **Eight Feelings** framework from "Strengthening Our Families" - an Indigenous developmental psychology model.\n\n`;
  
  appendix += `### The Eight Stages\n\n`;
  for (const feeling of EIGHT_FEELINGS) {
    appendix += `${feeling.id}. **${feeling.name}** (${feeling.ageRange}) → vs. ${feeling.outOfHarmony}\n`;
  }
  appendix += `\n`;
  
  appendix += `### Core Teaching\n\n`;
  appendix += `"We can get back the strength of the eight feelings even if we missed them growing up. `;
  appendix += `The traditional ceremonies were designed to awaken these eight feelings in tribal members. `;
  appendix += `Our Circles of Recovery and Wellbriety can also help us get these feelings back."\n\n`;
  
  appendix += `---\n\n`;
  
  return appendix;
}
\`\`\`

### Copy to Clipboard

\`\`\`typescript
// components/export-button.tsx

async function copyToClipboard(markdown: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(markdown);
    return true;
  } catch (error) {
    console.error('Failed to copy to clipboard:', error);
    
    // Fallback: create temporary textarea
    const textarea = document.createElement('textarea');
    textarea.value = markdown;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    
    try {
      document.execCommand('copy');
      document.body.removeChild(textarea);
      return true;
    } catch (fallbackError) {
      document.body.removeChild(textarea);
      return false;
    }
  }
}

function ExportButton({ wounds }: { wounds: Wound[] }) {
  const [copied, setCopied] = useState(false);
  
  async function handleCopy() {
    const markdown = generateMarkdown(wounds);
    const success = await copyToClipboard(markdown);
    
    if (success) {
      setCopied(true);
      toast.success('Markdown copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error('Failed to copy to clipboard');
    }
  }
  
  return (
    <Button onClick={handleCopy} variant="outline">
      {copied ? (
        <>
          <Check className="mr-2 h-4 w-4" />
          Copied!
        </>
      ) : (
        <>
          <Copy className="mr-2 h-4 w-4" />
          Copy Markdown
        </>
      )}
    </Button>
  );
}
\`\`\`

### Download File

\`\`\`typescript
function downloadMarkdown(markdown: string, filename: string) {
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function DownloadButton({ wounds }: { wounds: Wound[] }) {
  function handleDownload() {
    const markdown = generateMarkdown(wounds);
    const filename = `eight-feelings-wounds-${format(new Date(), 'yyyy-MM-dd')}.md`;
    downloadMarkdown(markdown, filename);
    toast.success('File downloaded');
  }
  
  return (
    <Button onClick={handleDownload}>
      <Download className="mr-2 h-4 w-4" />
      Download .md File
    </Button>
  );
}
\`\`\`

---

## UI/UX Design

### Export Page Layout

\`\`\`
┌────────────────────────────────────────────┐
│  Export Wounds                   [✕ Close] │
├────────────────────────────────────────────┤
│                                             │
│  📊 Ready to Export                         │
│  12 wounds across 6 feelings                │
│                                             │
│  ┌─────────────────────────────────────┐  │
│  │ Export Options                       │  │
│  │                                      │  │
│  │ ☑ Include all wounds (12)           │  │
│  │ ☐ Export filtered only (4)          │  │
│  │                                      │  │
│  │ ☑ Include metadata                  │  │
│  │ ☑ Include summary statistics        │  │
│  │ ☑ Include framework appendix        │  │
│  └─────────────────────────────────────┘  │
│                                             │
│  ┌─────────────────────────────────────┐  │
│  │ Preview                              │  │
│  │                                      │  │
│  │ # Eight Feelings Wound Tracking     │  │
│  │                                      │  │
│  │ **Exported:** Saturday, Nov 15...   │  │
│  │ **Total Wounds:** 12                │  │
│  │                                      │  │
│  │ [... markdown preview ...]          │  │
│  │                                      │  │
│  │ [Scroll to see full preview]        │  │
│  └─────────────────────────────────────┘  │
│                                             │
│  [Copy to Clipboard]  [Download .md File]  │
│                                             │
└────────────────────────────────────────────┘
\`\`\`

### Export Flow

1. **Access Export:**
   - From dashboard: "Export" button in header
   - From wound view: "Export this wound" option
   - Keyboard: `Cmd/Ctrl + E`

2. **Configure Options:**
   - Choose: all wounds or filtered
   - Toggle metadata inclusion
   - Toggle summary statistics
   - Toggle appendix

3. **Preview:**
   - Live markdown preview
   - Scrollable if long
   - Syntax highlighted (optional)

4. **Export:**
   - Copy to clipboard OR
   - Download .md file
   - Both show success toast

5. **Post-Export:**
   - Stay on export page (allow multiple exports)
   - Option to return to dashboard
   - Share suggestions (optional)

---

## Acceptance Criteria

✅ Generates well-formatted markdown
✅ Preserves all wound data
✅ Organizes by Eight Feelings
✅ Uses triple backticks for code blocks
✅ Includes summary statistics
✅ Framework appendix present
✅ Copy to clipboard works
✅ Download .md file works
✅ Export all or filtered wounds
✅ Configure export options
✅ Preview before export
✅ Filename includes date
✅ Handles 100+ wounds (< 5s)
✅ Zero data loss on export
✅ Readable as plain text
✅ Works offline

**Quality Targets:**
- Export generation: < 2s for 100 wounds
- File size: ~100KB per 100 wounds
- Markdown validates (linter)
- Respects Indigenous framework
- Non-pathologizing language

---

## Testing Scenarios

### Basic Export
1. User has 12 wounds documented
2. Clicks "Export" from dashboard
3. Export page opens with preview
4. Clicks "Copy to Clipboard"
5. Markdown copied successfully
6. Pastes into Obsidian
7. Perfect formatting, all data present

### Filtered Export
1. User filters to "Autonomy" (4 wounds)
2. Clicks "Export"
3. Sees option: "Export filtered only"
4. Selects that option
5. Preview shows only 4 wounds
6. Downloads file
7. File contains only Autonomy wounds

### Minimal Export
1. User wants to share with therapist
2. Unchecks "Include metadata"
3. Unchecks "Include appendix"
4. Preview updates (no timestamps, no framework)
5. Copies to clipboard
6. Cleaner, focused markdown

### Large Dataset
1. User has 150 wounds
2. Clicks "Export all"
3. Export completes in < 5 seconds
4. Downloads 200KB .md file
5. Opens in VS Code
6. Perfect formatting, searchable

---

## Error Handling

**Clipboard API Unavailable:**
- Fall back to textarea method
- Still show success toast if fallback works
- If both fail: show manual copy dialog

**Download Fails:**
- Retry once automatically
- Show error: "Download failed. Try again?"
- Offer to copy instead

**Empty Export:**
- No wounds: show message
- "No wounds to export yet"
- Link to create first wound

**Browser Storage Full:**
- Unlikely to affect export (read-only)
- But if can't read wounds: clear error message

---

## Privacy & Security

**What's Included:**
- Wound descriptions and metadata
- Relationship names
- Timestamps
- Source attribution
- Framework information

**What's NOT Included:**
- User identification (no names/emails)
- Device information
- Export history
- Analytics

**User Awareness:**
- Clear message: "This file contains sensitive therapeutic content"
- Reminder to handle exported files securely
- Suggest encrypted storage if sharing

---

## Future Enhancements

- **PDF Export:** Generate PDF with better print formatting
- **Encrypted Export:** Password-protected export file
- **Selective Export:** Choose specific wounds (checkboxes)
- **Export Templates:** Different formats (detailed, minimal, therapist)
- **Scheduled Exports:** Auto-export weekly to cloud
- **Import:** Re-import markdown to restore wounds
- **Diff View:** Compare exports over time
- **Print View:** Beautiful print formatting
- **Share Link:** Temporary encrypted share link
- **Multiple Formats:** JSON, CSV, HTML

---

## Cultural Considerations

**Framework Attribution:**
- Always include framework source
- Credit "Strengthening Our Families"
- Respect Indigenous knowledge sharing protocols
- Never commercialize exported content

**Language:**
- Non-pathologizing throughout
- Emphasis on reclaiming and healing
- Respectful of sacred practice
- Clear that this is developmental work

**Data Sovereignty:**
- User owns their wounds
- Export is their right
- No restrictions on use
- Encourage proper storage

---

This export feature ensures data sovereignty and enables sharing as part of the healing journey. Build with respect for the sacred work. 🔥
