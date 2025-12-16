# Guitar Tablature Component Specification

**Document ID**: guitar-tablature-spec-v1.0  
**Framework**: RISE (Reverse-engineer → Intent-extract → Specify → Export)  
**Last Updated**: 2025-11-26  
**Parent Specification**: `app.specs.md`

---

## Desired Outcome Definition

The Guitar Tablature component enables users to **visualize and learn guitar fingerings** for each chord in the progression. Users naturally discover how to play the chords themselves, creating a bridge from passive listening to active musical participation.

---

## Natural Language Description

### Creative Vision

The Guitar Tablature transforms abstract chord names into **visual fingering diagrams** that any guitarist can understand. It adapts dynamically to show the relevant fret range for each chord, making both open-position and barre chords equally accessible. The design echoes traditional guitar chord charts while integrating seamlessly with the dark, immersive aesthetic.

### Structural Tension Dynamics

**Current Reality**: User hears a chord progression but doesn't know how to play it on guitar.

**Desired Outcome**: User can see exactly where to place their fingers to play the current chord.

**Natural Progression**: As each chord plays, the tablature updates automatically, showing the fingering. Users can also click chords in the progression to preview their fingerings before hearing them.

### Creative Advancement Scenario

**User Intent**: Learn to play the Trust progression on guitar

**Current Structural Reality**: User is listening to Trust's healthy progression, seeing 'C' chord

**Natural Progression Steps**:
1. Tablature displays C chord diagram with open position fingering
2. Chord name appears above the fretboard
3. User sees which strings are muted (x), open (o), or fretted (dots)
4. Progression advances to F chord
5. Tablature dynamically updates to show F barre chord
6. Fret number indicator ("1fr") appears since lowest fret is 1

**Achieved Outcome**: User can follow along and practice each chord as it plays

### Feature Specifications

#### Visual Design
- **SVG Dimensions**: 100×150 (viewBox: 0 0 120 150)
- **Fretboard Height**: 110 units
- **Strings**: 6 vertical lines (guitar's 6 strings, low E to high e)
- **Frets**: 4-5 horizontal lines (dynamic based on chord)
- **Colors**: Light grays on dark background for visibility

#### Dynamic Fret Range Calculation
\`\`\`
If max fret ≤ 4: Show frets 1-5 (open position)
Else: Show from minFret with enough range to include all notes
\`\`\`

#### Diagram Elements

**Chord Name Display**:
- Position: Centered above fretboard
- Size: 16px, bold, light color
- Includes duration indicator (whole note symbol)

**Fret Position Indicator**:
- Only shown when startFret > 1
- Position: Left of first fret
- Format: "{n}fr" (e.g., "3fr")
- Size: 12px, monospace, bold

**String Markers (Above Nut)**:
| Symbol | Meaning | Style |
|--------|---------|-------|
| x | Muted string | Gray text, bold |
| o | Open string | Circle outline, unfilled |

**Finger Dots**:
- Shape: Filled circles
- Size: 6 unit radius
- Color: Light gray/white
- Position: Centered in fret space

#### Input/Output Interface

**Props (Inputs)**:
| Prop | Type | Description |
|------|------|-------------|
| `chordName` | `string` | Name of chord to display (e.g., 'C', 'Am', 'Fmaj7') |

**Empty States**:
- No chord: Shows "..." placeholder
- Silence chord: Shows "Silence" text

#### Chord to Fingering Mapping

The component uses `GUITAR_CHORD_MAP` from constants:
\`\`\`typescript
// Format: [E, A, D, G, B, e] (low to high)
// Values: 'x' = muted, 0 = open, n = fret number
const GUITAR_CHORD_MAP = {
  'C': ['x', 3, 2, 0, 1, 0],
  'Am': ['x', 0, 2, 2, 1, 0],
  'F': [1, 3, 3, 2, 1, 1],
  // ... etc
};
\`\`\`

#### Accessibility
- SVG includes `aria-label` describing the chord
- Visual symbols are clear and high-contrast
- Works in grayscale for color-blind users

### Dependencies

- **Constants**: `GUITAR_CHORD_MAP` from `../constants.ts`
- **React**: Functional component with props
- **SVG**: Native SVG elements for rendering

---

## Evaluation Criterion

**If another LLM were to take this specification, would they implement the functionality adequately?**

✅ Yes - This specification provides:
- Complete SVG layout and dimensions
- Dynamic fret range algorithm
- All visual elements with positioning
- Fingering data structure format
- Empty state handling
- Accessibility requirements

---

## Quality Assurance Checklist

- ✅ **Creative Orientation Preserved**: Enables users to learn and create music themselves
- ✅ **Structural Dynamics Maintained**: Automatic updates as chords change
- ✅ **Advancing Patterns**: Bridges passive listening to active participation
- ✅ **Desired Outcomes Clear**: Visual understanding of chord fingerings
- ✅ **Natural Progression**: Follows the music naturally, updating in real-time
