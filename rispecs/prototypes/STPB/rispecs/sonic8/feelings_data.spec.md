# Feelings Data Model Specification

**Document ID**: feelings-data-spec-v1.0  
**Framework**: RISE (Reverse-engineer → Intent-extract → Specify → Export)  
**Last Updated**: 2025-11-26  
**Parent Specification**: `app.specs.md`

---

## Desired Outcome Definition

The Feelings Data Model defines the **eight developmental feelings** and their sonic representations. This data structure enables users to explore the full spectrum of human psychosocial development through carefully crafted chord progressions that embody each feeling's healthy and wounded expressions.

---

## Natural Language Description

### Creative Vision

Based on Erik Erikson's stages of psychosocial development, each feeling represents a fundamental developmental virtue or its opposite wound. The data model captures not just the conceptual description but the **musical essence** of each feeling through chord progressions that evoke the emotional quality of that developmental stage.

### Structural Tension Dynamics

**Current Reality**: Eight abstract psychological concepts (Trust, Autonomy, Initiative, etc.)

**Desired Outcome**: Concrete, experienceable sonic expressions that users can hear and feel.

**Natural Progression**: Each feeling's data provides the bridge from concept to experience: the name identifies it, the descriptions contextualize it, the colors visualize it, and the progressions sonify it.

### The Eight Feelings

#### 1. Trust (Erikson Stage 1: Infancy)
| Attribute | Healthy | Wound |
|-----------|---------|-------|
| Description | A sense of safety and groundedness | Mistrust, instability, and groundlessness |
| Progression | C → F → C → G → C | Cm/Eb → Fm/Ab → Gsus → Am |
| Color | Green (bg-green-700) | #16a34a |
| Musical Character | Stable, resolving, home-centered | Suspended, unresolved, searching |

#### 2. Autonomy (Erikson Stage 2: Early Childhood)
| Attribute | Healthy | Wound |
|-----------|---------|-------|
| Description | Confident movement and self-assurance | Shame, doubt, and feeling stuck |
| Progression | C → Am → F → G → C | Cm → Cm/Eb → Cm/G → Cm |
| Color | Blue (bg-blue-700) | #2563eb |
| Musical Character | Moving outward, exploring, returning | Stuck in minor, different inversions but same chord |

#### 3. Initiative (Erikson Stage 3: Play Age)
| Attribute | Healthy | Wound |
|-----------|---------|-------|
| Description | Playful exploration and creativity | Guilt and a sense of forbidden action |
| Progression | C → E → Am → F → G | C → B → Bb → A → Ab → G |
| Color | Yellow (bg-yellow-700) | #ca8a04 |
| Musical Character | Adventurous major with minor touch | Chromatic descent, tension building |

#### 4. Accomplishment (Erikson Stage 4: School Age)
| Attribute | Healthy | Wound |
|-----------|---------|-------|
| Description | A feeling of resolution and competence | Low self-esteem and perpetual incompletion |
| Progression | C → F → G7 → C | C → F → G7 → Am |
| Color | Red (bg-red-700) | #dc2626 |
| Musical Character | Complete cadence, satisfying resolution | Deceptive cadence, expected resolution denied |

#### 5. Identity (Erikson Stage 5: Adolescence)
| Attribute | Healthy | Wound |
|-----------|---------|-------|
| Description | A clear and stable sense of self | Inferiority and ambiguous sense of self |
| Progression | C → Am → F → C | Caug → Ddim → F#dim → Aaug |
| Color | Purple (bg-purple-700) | #7e22ce |
| Musical Character | Simple, grounded, self-assured | Augmented and diminished, unstable, questioning |

#### 6. Intimacy (Erikson Stage 6: Young Adulthood)
| Attribute | Healthy | Wound |
|-----------|---------|-------|
| Description | Harmonic richness and close connection | Isolation and emotional distance |
| Progression | Cmaj7 → Dm7 → Em7 → Fmaj7 | C Octaves → C Octaves → C Octaves → C Octaves |
| Color | Pink (bg-pink-700) | #db2777 |
| Musical Character | Rich 7th chords, sophisticated harmony | Empty octaves, stark, alone |

#### 7. Generativity (Erikson Stage 7: Adulthood)
| Attribute | Healthy | Wound |
|-----------|---------|-------|
| Description | Expansive and life-giving energy | Stagnation and repetitive cycles |
| Progression | C → F → Dm → G → C | C → C → C → C → C |
| Color | Indigo (bg-indigo-700) | #4f46e5 |
| Musical Character | Moving, developing, progressing | Static, unchanging, stuck |

#### 8. Integrity (Erikson Stage 8: Old Age)
| Attribute | Healthy | Wound |
|-----------|---------|-------|
| Description | A sense of wholeness and completion | Despair and unresolved feelings |
| Progression | C → Dm → Em → F → G7 → C | C → F → G7sus4 → silence |
| Color | Gray (bg-gray-600) | #6b7280 |
| Musical Character | Full ascending progression, complete resolution | Suspended, unresolved, fading to silence |

### Data Structures

#### TypeScript Interfaces

\`\`\`typescript
enum FeelingName {
  Trust = "Trust",
  Autonomy = "Autonomy",
  Initiative = "Initiative",
  Accomplishment = "Accomplishment",
  Identity = "Identity",
  Intimacy = "Intimacy",
  Generativity = "Generativity",
  Integrity = "Integrity",
}

type ProgressionState = 'healthy' | 'wound';

interface Feeling {
  name: FeelingName;
  description: {
    healthy: string;
    wound: string;
  };
  color: string;        // Tailwind bg class
  colorHex: string;     // Hex value for JS use
  textColor: string;    // Tailwind text class
  borderColor: string;  // Tailwind border class
  progressions: {
    healthy: string[];  // Chord progression array
    wound: string[];    // Chord progression array
  };
}
\`\`\`

#### Constants

\`\`\`typescript
const DEFAULT_TEMPO = 58;     // BPM for contemplative pacing
const DEFAULT_REVERB = 0.3;   // 30% wet for spatial depth
\`\`\`

### Chord Vocabulary

The progressions use these chord types:
- **Major**: C, F, G, E, B, Bb, A, Ab
- **Minor**: Am, Cm, Dm, Em, Fm
- **Seventh**: G7, Cmaj7, Dm7, Em7, Fmaj7
- **Suspended**: Gsus, G7sus4
- **Augmented**: Caug, Aaug
- **Diminished**: Ddim, F#dim
- **Inversions**: Cm/Eb, Fm/Ab, Cm/G
- **Special**: C Octaves, silence

---

## Evaluation Criterion

**If another LLM were to take this specification, would they implement the functionality adequately?**

✅ Yes - This specification provides:
- Complete data for all eight feelings
- TypeScript interfaces for type safety
- Chord progressions with musical rationale
- Color schemes for visual consistency
- Default constants for audio settings

---

## Quality Assurance Checklist

- ✅ **Creative Orientation Preserved**: Each feeling's progression is designed to evoke its emotional quality
- ✅ **Structural Dynamics Maintained**: Healthy/wound contrast creates meaningful sonic tension
- ✅ **Advancing Patterns**: Progressions support user's emotional exploration journey
- ✅ **Desired Outcomes Clear**: Users experience the feeling through its sonic signature
- ✅ **Natural Progression**: Data flows from concept → description → color → sound
