# Audio Service Specification

**Document ID**: audio-service-spec-v1.0  
**Framework**: RISE (Reverse-engineer → Intent-extract → Specify → Export)  
**Last Updated**: 2025-11-26  
**Parent Specification**: `app.specs.md`

---

## Desired Outcome Definition

The Audio Service enables users to **experience developmental feelings through sound synthesis**. It transforms chord progression data into actual auditory experiences through sampled instruments, creating the sonic foundation for emotional exploration.

---

## Natural Language Description

### Creative Vision

The Audio Service is the **sound engine** that breathes life into the abstract chord progressions. It synthesizes realistic instrument sounds using high-quality samples, applies spatial effects (reverb), and provides precise playback control. The service abstracts the complexity of audio synthesis so the UI can focus on user experience.

### Structural Tension Dynamics

**Current Reality**: Chord progressions exist as arrays of chord names (e.g., ['C', 'F', 'G', 'C']).

**Desired Outcome**: Users hear these progressions as rich, expressive musical experiences through their chosen instrument.

**Natural Progression**: The service takes chord progression data, loads it into a sequencer, and transforms timing events into synthesized sound. When play is triggered, the progression unfolds naturally in time, creating an immersive sonic experience.

### Creative Advancement Scenario

**User Intent**: Hear the Trust feeling's healthy progression on guitar with rich reverb

**Current Structural Reality**: AudioService instantiated but no progression loaded

**Natural Progression Steps**:
1. `load()` is called with Trust's healthy progression and chord callback
2. Service creates timed events for each chord in the progression
3. `setInstrument('guitar')` loads guitar samples
4. `setReverbWet(0.5)` increases spatial depth
5. `play()` starts the Tone.js transport
6. Each chord triggers: sample playback → callback notification → UI update

**Achieved Outcome**: User hears the Trust progression on guitar with immersive reverb, feeling the music wash over them

### Feature Specifications

#### Class: AudioService

**Constructor**:
- Creates Limiter (output protection at -1dB)
- Creates Reverb (5s decay, 30% wet by default)
- Initializes default instrument (piano)

#### Instrument Types
\`\`\`typescript
type InstrumentType = 'piano' | 'guitar' | 'harp' | 'strings';
\`\`\`

#### Instrument Configurations
| Instrument | Sample Source | Release Time | Character |
|------------|---------------|--------------|-----------|
| Piano | Salamander Grand Piano | 1s | Warm, full-bodied |
| Guitar | Nylon Acoustic | 1s | Intimate, folk-like |
| Harp | Orchestral Harp | 2s | Ethereal, flowing |
| Strings | String Ensemble | 3s | Lush, cinematic |

#### Methods

**`setInstrument(instrument: InstrumentType): Promise<void>`**
- Loads new instrument samples from CDN
- Disposes of previous sampler (with small delay for smooth transition)
- Connects new sampler to reverb → limiter → destination chain

**`setReverbWet(value: number): void`**
- Adjusts reverb wet/dry mix (0-1)
- Ramps to new value over 100ms for smooth transition

**`load(progression: string[], onChordChange: (chord: string) => void): void`**
- Disposes of existing part if any
- Creates timed events: one per chord, each lasting one measure
- Sets up looping at progression end
- Stores callback for chord change notifications

**`play(): void`**
- Resumes audio context if suspended
- Starts Tone.js Transport
- Starts the loaded Part

**`pause(): void`**
- Pauses Tone.js Transport
- Releases all currently sounding notes

**`playChord(chord: string): void`**
- Plays a single chord immediately (for manual triggering)
- Uses randomized velocity (0.6-0.9) for humanization

**`seekToChord(index: number): void`**
- Moves playback position to specified chord index
- Uses measure-based positioning (e.g., "2:0:0" for third chord)

**`dispose(): void`**
- Cleans up all audio resources
- Disposes Part, Sampler, Reverb, and Limiter

#### Audio Signal Flow
\`\`\`
Sampler → Reverb → Limiter → Destination (speakers)
\`\`\`

#### Chord Playback Humanization
- **Piano/Strings**: All notes triggered simultaneously
- **Guitar/Harp**: Notes staggered by 50ms for strumming effect
- **Velocity**: Randomized 0.6-0.9 for natural dynamics

#### Chord Mapping
The service uses `CHORD_MAP` from constants to translate chord names to note arrays:
\`\`\`typescript
const CHORD_MAP: Record<string, string[]> = {
  'C': ['C4', 'E4', 'G4'],
  'Am': ['A3', 'C4', 'E4'],
  // ... etc
};
\`\`\`

### Dependencies

- **Tone.js**: Audio synthesis library
  - `Tone.Sampler`: Sample-based instrument
  - `Tone.Reverb`: Spatial effect
  - `Tone.Limiter`: Output protection
  - `Tone.Part`: Sequencer for chord progressions
  - `Tone.Transport`: Master timeline control
  - `Tone.Draw`: UI-safe callback scheduling
- **Constants**: `CHORD_MAP` from `../constants.ts`

### Sample CDN Sources

| Instrument | CDN URL Base |
|------------|--------------|
| Piano | tonejs.github.io/audio/salamander/ |
| Guitar | raw.githubusercontent.com/.../acoustic_guitar_nylon-mp3/ |
| Harp | raw.githubusercontent.com/.../orchestral_harp-mp3/ |
| Strings | raw.githubusercontent.com/.../string_ensemble_1-mp3/ |

---

## Evaluation Criterion

**If another LLM were to take this specification, would they implement the functionality adequately?**

✅ Yes - This specification provides:
- Complete class API with all methods
- Audio signal flow architecture
- Instrument configuration details
- Sample source URLs
- Humanization techniques for natural playback
- Dependencies and integration points

---

## Quality Assurance Checklist

- ✅ **Creative Orientation Preserved**: Enables users to create sonic experiences from abstract data
- ✅ **Structural Dynamics Maintained**: Natural progression from chord data → synthesis → playback
- ✅ **Advancing Patterns**: Supports continuous immersion without interruption
- ✅ **Desired Outcomes Clear**: Rich, expressive musical playback
- ✅ **Natural Progression**: Abstracted complexity allows UI to focus on user experience
