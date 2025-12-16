# Control Panel Component Specification

**Document ID**: control-panel-spec-v1.0  
**Framework**: RISE (Reverse-engineer → Intent-extract → Specify → Export)  
**Last Updated**: 2025-11-26  
**Parent Specification**: `app.specs.md`

---

## Desired Outcome Definition

The Control Panel enables users to **customize and control their sonic exploration experience**. Users naturally progress from passive observation to active participation by toggling between healthy/wound states, controlling playback, adjusting tempo and reverb, selecting instruments, and interacting with chord visualizations.

---

## Natural Language Description

### Creative Vision

The Control Panel serves as the **command center for sonic immersion**, providing intuitive controls that let users shape their experience without interrupting their emotional journey. It presents information hierarchically: feeling identity → state toggle → chord visualization → playback → customization options.

### Structural Tension Dynamics

**Current Reality**: User has selected a feeling but has not yet heard its sonic expression.

**Desired Outcome**: User is immersed in a personalized sonic experience that resonates with their current emotional exploration.

**Natural Progression**: The panel's layout guides users naturally from understanding (feeling name and description) through control (state toggle and playback) to customization (tempo, reverb, instrument), creating a flow that mirrors deepening engagement.

### Creative Advancement Scenario

**User Intent**: Experience the wounded expression of Autonomy at a slower tempo with more reverb

**Current Structural Reality**: User has selected Autonomy with healthy state active, default settings

**Natural Progression Steps**:
1. User sees the Autonomy heading with its description of the healthy state
2. User clicks the "Wound" button in the state toggle, revealing the wounded description
3. User views the chord progression display updating to the wounded chords
4. User presses play to begin sonic immersion
5. User adjusts tempo slider downward for slower, more contemplative pacing
6. User increases reverb slider for expanded spatial awareness

**Achieved Outcome**: User experiences the sonic expression of Autonomy's wounded state in their personalized acoustic environment

### Feature Specifications

#### Layout Structure
- **Container**: Semi-transparent dark panel with blur backdrop effect
- **Spacing**: 6-unit padding, 4-unit vertical spacing between sections
- **Empty State**: Centered message when no feeling selected

#### Section 1: Feeling Header
- **Title**: Feeling name in 3xl bold font with feeling-specific text color
- **State Toggle**: Two-button toggle for Healthy/Wound states
  - Healthy: Green background when active
  - Wound: Red background when active
- **Description**: Dynamic text showing current state's description

#### Section 2: Chord Visualization Area
- **Left Side (Expandable)**:
  - Guitar tablature visualization for current chord
  - Chord progression buttons showing all chords in current progression
  - Active chord highlighted with ring and scale effect
  - Clickable chords for manual selection/seeking
- **Right Side (Fixed)**:
  - Play/Pause button (14×14 units)
  - Colored with current feeling's hex color
  - Glowing shadow effect

#### Section 3: Customization Controls
- **Tempo Slider**:
  - Range: 40-120 BPM
  - Reset button appears when not at default (58 BPM)
  - Accent color matches current feeling
- **Reverb (Spatial) Slider**:
  - Range: 0-100%
  - Reset button appears when not at default (30%)
  - Accent color matches current feeling
- **Instrument Selector**:
  - 4-column grid of buttons
  - Options: Piano, Guitar, Harp, Strings
  - Selected instrument shows feeling-colored border

#### Input/Output Interface

**Props (Inputs)**:
| Prop | Type | Description |
|------|------|-------------|
| `selectedFeeling` | `Feeling \| null` | Currently selected feeling |
| `progressionState` | `'healthy' \| 'wound'` | Current progression state |
| `isPlaying` | `boolean` | Whether audio is currently playing |
| `currentChord` | `string` | Name of currently playing chord |
| `progress` | `number` | Playback progress 0-1 |
| `tempo` | `number` | Current tempo in BPM |
| `reverbWet` | `number` | Current reverb wetness 0-1 |
| `instrument` | `InstrumentType` | Currently selected instrument |
| `onToggleState` | `() => void` | Toggle healthy/wound state |
| `onPlayPause` | `() => void` | Toggle playback |
| `onTempoChange` | `(tempo: number) => void` | Update tempo |
| `onReverbChange` | `(value: number) => void` | Update reverb |
| `onInstrumentChange` | `(instrument: InstrumentType) => void` | Change instrument |
| `onChordSelect` | `(chord: string, index: number) => void` | Manual chord selection |

### Dependencies

- **Types**: `Feeling`, `ProgressionState` from `../types.ts`
- **Icons**: `PlayIcon`, `PauseIcon`, `ResetIcon` from `./icons.tsx`
- **Components**: `GuitarTablature` from `./GuitarTablature.tsx`
- **Services**: `InstrumentType` from `../services/audioService.ts`
- **Constants**: `DEFAULT_TEMPO`, `DEFAULT_REVERB` from `../constants.ts`

---

## Evaluation Criterion

**If another LLM were to take this specification, would they implement the functionality adequately?**

✅ Yes - This specification provides:
- Complete layout structure with all sections
- Full props interface with types
- Interaction flows for all controls
- Visual feedback states
- Dependencies and imports needed

---

## Quality Assurance Checklist

- ✅ **Creative Orientation Preserved**: Enables users to create their personalized sonic experience
- ✅ **Structural Dynamics Maintained**: Natural flow from understanding → control → customization
- ✅ **Advancing Patterns**: Each control deepens the user's immersion
- ✅ **Desired Outcomes Clear**: User achieves personalized sonic exploration
- ✅ **Natural Progression**: Hierarchical layout guides user through engagement levels
