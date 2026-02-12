# Welcome Overlay Component Specification

**Document ID**: welcome-overlay-spec-v1.0  
**Framework**: RISE (Reverse-engineer → Intent-extract → Specify → Export)  
**Last Updated**: 2025-11-26  
**Parent Specification**: `app.specs.md`

---

## Desired Outcome Definition

The Welcome Overlay creates a **sacred threshold moment** before users enter the sonic exploration experience. It establishes the ceremony mindset, provides context for the experience, and enables browser audio context initialization through intentional user action.

---

## Natural Language Description

### Creative Vision

The Welcome Overlay transforms a technical requirement (browser audio permission) into a **meaningful ritual of entry**. Rather than a mere button click, the overlay frames the experience as a "ceremony" that users consciously choose to begin, establishing reverence for the emotional exploration ahead.

### Structural Tension Dynamics

**Current Reality**: User arrives at the application, audio context not yet initialized, lacking context for what they're about to experience.

**Desired Outcome**: User enters the main experience with audio enabled, mentally prepared for sonic and emotional exploration.

**Natural Progression**: The overlay's design naturally guides attention from title → description → action button. The call to "Begin Ceremony" invites deliberate engagement rather than casual clicking.

### Creative Advancement Scenario

**User Intent**: Enter the Eight Feelings Sonic Portal with audio enabled

**Current Structural Reality**: User sees a full-screen overlay with application title and context

**Natural Progression Steps**:
1. User's attention is captured by the large, gradient-styled title
2. User reads the contextual description setting expectations (headphones, quiet space)
3. User's eye is drawn to the prominent purple "Begin Ceremony" button
4. User clicks the button, triggering audio context initialization
5. Overlay dissolves, revealing the main application

**Achieved Outcome**: User has consciously entered the experience with audio enabled and appropriate mindset

### Feature Specifications

#### Visual Design
- **Container**: Full-screen fixed overlay (z-index: 50)
- **Background**: Dark gray with 90% opacity, blur backdrop effect
- **Content Alignment**: Centered vertically and horizontally
- **Max Width**: 672px (2xl) for optimal reading

#### Typography
- **Title**: "Eight Feelings Sonic Portal"
  - Size: 4xl (mobile) to 6xl (desktop)
  - Weight: Bold
  - Color: Gray-100
- **Description**:
  - Context about headphones and quiet space
  - Size: lg (mobile) to xl (desktop)
  - Color: Gray-300
  - Margin: 8 units below title

#### Button Design
- **Text**: "Begin Ceremony"
- **Background**: Purple-600
- **Text Color**: White, bold
- **Padding**: 3 units vertical, 8 units horizontal
- **Shape**: Fully rounded (pill shape)
- **Font Size**: lg
- **Hover State**: Purple-500 background, scale 1.05x
- **Focus State**: 4px purple ring with 50% opacity

#### Interaction Flow
1. User clicks "Begin Ceremony" button
2. `onStart` callback is invoked
3. Parent component calls `Tone.start()` to initialize audio context
4. Parent component sets `isReady` state to true
5. Welcome Overlay is no longer rendered

#### Input/Output Interface

**Props (Inputs)**:
| Prop | Type | Description |
|------|------|-------------|
| `onStart` | `() => void` | Callback when user clicks Begin Ceremony |

**Events Triggered**:
- Button click → `onStart()` invoked

### Technical Requirements

- **Browser Audio Policy**: Modern browsers require user gesture to initialize audio
- **Audio Context**: Parent component handles `Tone.start()` on button click
- **Conditional Rendering**: Overlay only rendered when `isReady` is false

### Dependencies

- **React**: React component with props interface
- **Tailwind CSS**: For styling and responsive design

---

## Evaluation Criterion

**If another LLM were to take this specification, would they implement the functionality adequately?**

✅ Yes - This specification provides:
- Complete visual design specifications
- Typography hierarchy and sizing
- Button styling and interaction states
- Clear callback interface
- Context for technical audio requirements

---

## Quality Assurance Checklist

- ✅ **Creative Orientation Preserved**: Transforms technical requirement into meaningful ceremony
- ✅ **Structural Dynamics Maintained**: Natural attention flow from title → context → action
- ✅ **Advancing Patterns**: Conscious entry advances user toward sonic exploration
- ✅ **Desired Outcomes Clear**: Audio-enabled entry with prepared mindset
- ✅ **Natural Progression**: Design language invites deliberate engagement
