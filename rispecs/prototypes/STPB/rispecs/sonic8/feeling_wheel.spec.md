# Feeling Wheel Component Specification

**Document ID**: feeling-wheel-spec-v1.0  
**Framework**: RISE (Reverse-engineer → Intent-extract → Specify → Export)  
**Last Updated**: 2025-11-26  
**Parent Specification**: `app.specs.md`

---

## Desired Outcome Definition

The Feeling Wheel enables users to **select and visually navigate the eight developmental feelings** in an intuitive circular interface. Users naturally discover each feeling through spatial positioning that mirrors the cyclical nature of human development, creating a **sacred geometry of emotional exploration**.

---

## Natural Language Description

### Creative Vision

The Feeling Wheel transforms the linear list of developmental stages into a **mandala-like circular interface** where each feeling occupies a position around the wheel. This circular arrangement emphasizes the interconnected, cyclical nature of human development while providing an aesthetically pleasing and intuitively navigable selection mechanism.

### Structural Tension Dynamics

**Current Reality**: User sees the wheel with eight colored buttons representing each feeling, with a central area indicating the current state.

**Desired Outcome**: User has selected a feeling to explore, with clear visual feedback showing their selection.

**Natural Progression**: As the user's attention is drawn to the colorful buttons arranged in a circle, they naturally hover over and click to select a feeling. The selected feeling becomes visually prominent through scale, glow, and ring effects.

### Creative Advancement Scenario

**User Intent**: Explore the developmental feeling of Trust through sound

**Current Structural Reality**: User views the wheel with eight unselected feeling buttons

**Natural Progression Steps**:
1. User's eye is drawn to the green-colored Trust button positioned on the wheel
2. Hovering over Trust causes the button to scale up slightly, inviting interaction
3. Clicking Trust triggers visual prominence (ring highlight, scale increase, glow effect)
4. Central wheel text updates to "Exploring Trust"

**Achieved Outcome**: User has confidently selected Trust and is visually oriented for the next phase of exploration

### Feature Specifications

#### Visual Design
- **Wheel Dimensions**: 320px × 320px (mobile) to 544px × 544px (desktop)
- **Button Arrangement**: Eight buttons positioned radially at 38% radius from center
- **Rotation Offset**: -45 degrees (π/4 radians) to position Integrity at the top (North)
- **Background Elements**: Three concentric decorative circles creating depth
- **Animation**: Slow spinning animation on outer ring for ambient motion

#### Button Design
- **Size**: 96px × 96px (mobile) to 128px × 128px (desktop)
- **Shape**: Circular with rounded-full styling
- **Colors**: Each feeling has a unique color scheme (background, text, border)
- **Font Size**: Adaptive sizing - smaller for names longer than 10 characters

#### Interaction States
- **Default**: Button at normal scale, no ring
- **Hover**: Scale to 1.1x, enhanced shadow
- **Selected**: Scale to 1.15x, 4px ring with offset, glow shadow matching feeling color
- **Center Display**: Updates to show "Exploring [FeelingName]" or "Select a Feeling"

#### Input/Output Interface

**Props (Inputs)**:
| Prop | Type | Description |
|------|------|-------------|
| `feelings` | `Feeling[]` | Array of eight feeling data objects |
| `selectedFeeling` | `Feeling \| null` | Currently selected feeling (null if none) |
| `onSelectFeeling` | `(feeling: Feeling) => void` | Callback when a feeling is selected |

**Rendered Output**:
- Interactive wheel with positioned feeling buttons
- Visual feedback for selection state
- Accessible button elements with click handlers

### Dependencies

- **Types**: `Feeling` from `../types.ts`
- **React**: React component with props interface
- **Tailwind CSS**: For styling and responsive design

---

## Evaluation Criterion

**If another LLM were to take this specification, would they implement the functionality adequately?**

✅ Yes - This specification provides:
- Exact dimensions and positioning mathematics
- Complete visual states and transitions
- Props interface for component API
- Color and styling details
- Accessibility considerations through semantic button elements

---

## Quality Assurance Checklist

- ✅ **Creative Orientation Preserved**: Focuses on enabling users to discover and select feelings through visual navigation
- ✅ **Structural Dynamics Maintained**: Natural attraction to colored buttons → selection → visual confirmation
- ✅ **Advancing Patterns**: Selection advances user toward sonic exploration
- ✅ **Desired Outcomes Clear**: User achieves clear selection of a developmental feeling
- ✅ **Natural Progression**: Spatial arrangement and visual feedback guide user naturally
