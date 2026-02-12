# Seven Emerald Rings Data

> **RISE Framework Data Document** | Version 1.0
>
> Complete definitions of the Seven Emerald Rings relational commitments.

---

## Overview

The Seven Emerald Rings are **relational ethics commitments** that form the foundation of sacred container in the LightHouse Platform. They represent promises we make to each other to create space for vulnerability, growth, and authentic connection.

---

## Ring Definitions

### 1. Truthful Speaking

**ID**: `truthful_speaking`

**Description**:
> Speak what you know to be true. Not what you think others want to hear, not what sounds good, but what lives as truth in your body and heart.

**Reflection Prompts**:
- When did you speak a difficult truth today?
- What truth are you still holding back?
- How does it feel in your body when you speak truthfully?
- What makes truthful speaking hard for you?

**Evidence Examples**:
- I told my friend I was hurt instead of saying 'it's fine'
- I admitted I don't know instead of pretending
- I shared my real feelings instead of performing happiness
- I named what I needed instead of expecting others to guess

**Renewal Frequency**: Weekly

---

### 2. Deeper Listening

**ID**: `deeper_listening`

**Description**:
> Listen with full presence and without agenda. Not listening to respond, not listening to fix, but listening to truly hear what is being offered.

**Reflection Prompts**:
- When did you listen without planning your response?
- What did you hear beneath the words today?
- How do you know when you're truly listening vs waiting to speak?
- What makes deep listening hard for you?

**Evidence Examples**:
- I stayed quiet and really heard what they were saying
- I asked a question to understand, not to lead
- I noticed the emotion beneath the story
- I resisted the urge to offer solutions

**Renewal Frequency**: Weekly

---

### 3. Consistent Showing Up

**ID**: `consistent_showing_up`

**Description**:
> Be reliable and honor your word. Not perfect attendance, but trustworthy presence. When you say you'll be there, be there. When you can't, say so with honesty.

**Reflection Prompts**:
- Did you do what you said you would do?
- When did you show up even though it was hard?
- What commitments are you struggling to keep?
- How do you feel about your reliability right now?

**Evidence Examples**:
- I showed up to the circle even though I was tired
- I called to say I couldn't make it instead of just disappearing
- I followed through on the promise I made last week
- I was honest about my capacity before overcommitting

**Renewal Frequency**: Weekly

---

### 4. Sacred Container Protection

**ID**: `sacred_container_protection`

**Description**:
> Keep what is shared in sacred trust. Stories told in vulnerability are not yours to repeat. What happens in ceremony stays in ceremony unless explicit permission is given.

**Reflection Prompts**:
- Have you protected what was shared with you in confidence?
- When were you tempted to share someone's story?
- How do you maintain boundaries around sacred information?
- What does it feel like to be a trusted witness?

**Evidence Examples**:
- I kept their story private even when others were curious
- I asked permission before sharing what they told me
- I redirected gossip without participating
- I honored the sacredness of what was revealed

**Renewal Frequency**: Monthly

---

### 5. Right Timing of Help

**ID**: `right_timing_of_help`

**Description**:
> Offer support when requested, not when convenient. Wait to be asked. Trust that people know what they need. Help that comes too soon can rob someone of their own discovery.

**Reflection Prompts**:
- Did you wait to be asked before helping?
- When did you resist the urge to fix something?
- How do you know when help is wanted vs when space is needed?
- What makes waiting so hard?

**Evidence Examples**:
- I asked 'do you want help or do you want to be heard?'
- I sat with their struggle instead of rushing to solve it
- I offered help and accepted their 'no thank you'
- I waited until they asked instead of assuming

**Renewal Frequency**: Weekly

---

### 6. Reciprocal Obligation

**ID**: `reciprocal_obligation`

**Description**:
> Relationship flows both ways. Neither martyr nor taker. Give and receive with equal grace. Accept help as graciously as you offer it.

**Reflection Prompts**:
- When did you receive help with grace today?
- Are you giving more than receiving, or vice versa?
- How comfortable are you asking for what you need?
- Where is the balance in your relationships?

**Evidence Examples**:
- I asked for help instead of struggling alone
- I accepted their offer without diminishing myself
- I offered support without expecting something back
- I noticed the flow between us and adjusted

**Renewal Frequency**: Monthly

---

### 7. Community Empowerment

**ID**: `community_empowerment`

**Description**:
> Elevate others, never diminish. Your growth doesn't require their smallness. Build others up. Share power. Make space for new voices.

**Reflection Prompts**:
- Who did you elevate today?
- When did you make space for someone else's voice?
- Are you hoarding knowledge or sharing it?
- How are you using your privilege to empower others?

**Evidence Examples**:
- I amplified someone else's good idea
- I stepped back so someone new could lead
- I shared credit instead of claiming it all
- I celebrated someone's success without jealousy

**Renewal Frequency**: Weekly

---

## TypeScript Types

\`\`\`typescript
type EmeraldRing =
  | "truthful_speaking"
  | "deeper_listening"
  | "consistent_showing_up"
  | "sacred_container_protection"
  | "right_timing_of_help"
  | "reciprocal_obligation"
  | "community_empowerment"

interface EmeraldRingDefinition {
  id: EmeraldRing
  name: string
  description: string
  reflection_prompts: string[]
  evidence_examples: string[]
  renewal_frequency: "daily" | "weekly" | "monthly" | "seasonal"
}
\`\`\`

---

## Implementation Location

`lib/ceremony/seven-rings.ts`

---

## Utility Functions

### getAllRings()
Returns all seven ring definitions as array.

### getRingById(id: EmeraldRing)
Returns single ring definition.

### getRingsByFrequency(frequency)
Returns rings due for renewal at given frequency.

### getRandomPrompt(ring: EmeraldRing)
Returns random reflection prompt for a ring.

### isDueForRenewal(lastRenewalDate, frequency)
Checks if a commitment is due for renewal.

### getRingsDueForRenewal(userCommitments)
Returns all rings user needs to renew.

---

## Usage in UI

### Commitment Form

\`\`\`tsx
const EMERALD_RINGS = [
  {
    name: "truthful_speaking",
    label: "Truthful Speaking",
    description: "I commit to speaking my truth with care and courage",
  },
  // ... all seven rings
]

{EMERALD_RINGS.map((ring) => (
  <Checkbox
    key={ring.name}
    id={ring.name}
    checked={selectedRings.has(ring.name)}
    onCheckedChange={() => toggleRing(ring.name)}
  />
))}
\`\`\`

---

## Cultural Context

The Seven Emerald Rings draw from **relational ethics** traditions, particularly:

- **Indigenous relational worldviews** - All things are connected
- **Wellbriety movement** - Healing in community
- **Circle practices** - Sacred container agreements

They are not rules to follow but **invitations to practice** relational ethics in daily life.

---

## Related Specifications

- [commitment-page.spec.md](./commitment-page.spec.md) - Page using rings
- [phase-forms.spec.md](./phase-forms.spec.md) - Commitment form
- [ceremony-service.spec.md](./ceremony-service.spec.md) - Ring renewal logic
