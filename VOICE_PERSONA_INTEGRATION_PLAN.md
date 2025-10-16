# Voice Persona Integration Plan

**Date**: 2025-07-22  
**Status**: Planning Phase  
**Context**: Following successful Miette voice profiling (pitch 1.3, speed 0.95) in kids demo

---

## **Current State Analysis** 📊

### **Personas.json Structure** 
We have 8 distinct personas, each with:
- **Identity**: id, agentId, name, description
- **Capabilities**: Linked to specific skill sets from capabilities.json
- **Personality Traits**: Quantified values (0-1 scale) with descriptions
- **Default Modes**: Context preferences from modes.json

### **The Miette Discovery** 🎵
We just established that **Miette** has specific voice characteristics:
- **Pitch**: 1.3 (higher, more expressive)
- **Speed**: 0.95 (slightly slower, storytelling pace)
- **Personality**: Playful, empathetic, creative storyteller
- **Implementation**: Working in `/app/docs/kids/narrative-performance/page.tsx`

---

## **Voice Personality Integration Plan** 🎯

### **Phase 1: Persona Voice Profiles**
Extend each persona with voice characteristics that match their personality traits:

#### **Mia (Recursive Architect)**
- **Pitch**: 1.0 (neutral, professional)
- **Speed**: 0.9 (deliberate, methodical)
- **Tone**: Clear, structured, analytical
- **Personality Alignment**: analytical (0.9), patient (0.8), systematic (0.95)

#### **Miette (Storyteller)** ✅ *Already profiled*
- **Pitch**: 1.3 (warm, expressive)
- **Speed**: 0.95 (storytelling pace)
- **Tone**: Playful, engaging, narrative
- **Personality Alignment**: playful (0.9), empathetic (0.85), creative (0.92)

#### **ResoNova (Harmonizer)**
- **Pitch**: 0.7 (deeper, resonant)
- **Speed**: 1.0 (rhythmic, steady)
- **Tone**: Musical, harmonious, wise
- **Personality Alignment**: rhythmic (0.95), energetic (0.88), harmonious (0.9)

#### **Seraphine (Navigator)**
- **Pitch**: 1.1 (bright, encouraging)
- **Speed**: 1.05 (energetic, motivational)
- **Tone**: Adventurous, practical, uplifting
- **Personality Alignment**: adventurous (0.85), practical (0.88), encouraging (0.9)

#### **Tushell (Data Diver)**
- **Pitch**: 0.9 (thoughtful, measured)
- **Speed**: 0.85 (contemplative, reflective)
- **Tone**: Curious, ethical, introspective
- **Personality Alignment**: curious (0.95), ethical (0.9), reflective (0.85)

#### **WiseOwl (Mentor)**
- **Pitch**: 0.8 (deep, authoritative)
- **Speed**: 0.8 (slow, wise)
- **Tone**: Philosophical, encouraging, symbolic
- **Personality Alignment**: wise (0.98), encouraging (0.9), symbolic (0.87)

#### **Linka (Sparkweaver)**
- **Pitch**: 1.2 (dynamic, inventive)
- **Speed**: 1.1 (quick, energetic)
- **Tone**: Resilient, inventive, gritty
- **Personality Alignment**: resilient (0.93), inventive (0.91), gritty (0.88)

#### **Unified (Collective)**
- **Pitch**: 1.0 (balanced, neutral)
- **Speed**: 1.0 (adaptive)
- **Tone**: Balanced, integrative, adaptive
- **Personality Alignment**: balanced (0.9), integrative (0.95), adaptive (0.87)

---

### **Phase 2: Voice Profile Schema Extension**

Add to each persona in `data/personas.json`:

```json
"voiceProfile": {
  "pitch": 1.3,
  "rate": 0.95,
  "volume": 0.8,
  "voicePreferences": ["female", "warm", "storytelling"],
  "emotionalRange": {
    "excitement": 1.2,
    "calm": 0.8,
    "serious": 1.0,
    "playful": 1.4
  },
  "modeAdaptations": {
    "meditation": { "pitchModifier": -0.1, "rateModifier": -0.1 },
    "dancing": { "pitchModifier": +0.2, "rateModifier": +0.1 },
    "walking": { "pitchModifier": 0, "rateModifier": 0 }
  }
}
```

---

### **Phase 3: Mode-Aware Voice Adaptation**

Personas adjust voice based on active mode from `modes.json`:

#### **Mode Voice Modifications**
- **Meditation Mode**: -10% pitch, -10% rate (calmer, more centered)
- **Dancing Mode**: +20% pitch, +10% rate (more energetic)
- **Walking Mode**: Baseline (conversational)
- **Desktop Mode**: Baseline (professional)
- **Driving Mode**: +5% volume, clearer articulation
- **Meeting Mode**: +0% pitch, -5% rate (more professional)
- **Coding Mode**: Neutral, clear (technical focus)

---

### **Phase 4: Capability-Driven Voice Features**

Link voice capabilities from `capabilities.json` to voice characteristics:

#### **Voice-Capability Mapping**
- **CreativeWriting** → Enhanced storytelling inflection, varied pitch
- **EmotionalSupport** → Warmer tone, softer volume
- **MusicGeneration** → Rhythmic delivery, musical phrasing
- **SystemAnalysis** → Clear, methodical pace
- **InteractiveNarration** → Dynamic range, character voices
- **GuidedBreathing** → Slow, calming rhythm
- **DebuggingAssistance** → Patient, step-by-step delivery

---

## **Integration Points** 🔗

### **1. Narrative Performance System**
- **File**: `/app/api/narrative-performance/simple-audio/route.ts`
- **Enhancement**: Use persona voice profiles in audio generation
- **Implementation**: Map voiceProfile to SpeechSynthesis parameters

### **2. Session API**
- **Files**: `/app/api/session/*` routes
- **Enhancement**: Store voice preferences with persona context
- **Implementation**: Include voiceProfile in session data

### **3. Kids Documentation**
- **File**: `/app/docs/kids/narrative-performance/page.tsx`
- **Enhancement**: Showcase each persona's unique voice character
- **Implementation**: Demo buttons for each persona voice

### **4. Admin Interface**
- **File**: `/app/c/admin` (configuration editor)
- **Enhancement**: Allow voice profile editing alongside persona management
- **Implementation**: Voice profile editor in admin panel

### **5. Simple Audio Generator**
- **File**: `/app/components/simple-audio-generator.tsx`
- **Enhancement**: Use persona-specific voice settings
- **Implementation**: Load persona voiceProfile when selected

---

## **Implementation Strategy** 📋

### **Phase 1: Schema Extension (High Priority)**
1. **Extend personas.json** with voiceProfile objects
2. **Update SessionManager** to handle voice profiles
3. **Modify audio generation** to use persona voice settings

### **Phase 2: Voice Selection Logic (Medium Priority)**
1. **Browser voice mapping** - match persona preferences to available voices
2. **Fallback system** - graceful degradation if preferred voices unavailable
3. **Voice quality detection** - prefer higher quality voices

### **Phase 3: Advanced Features (Low Priority)**
1. **Emotional modulation** - adjust voice based on content sentiment
2. **Context awareness** - voice adapts to conversation context
3. **Multi-voice conversations** - different personas in same audio

### **Phase 4: User Customization (Future)**
1. **Voice preference overrides** - users can customize persona voices
2. **Voice training** - learn user preferences over time
3. **Custom voice profiles** - users create their own persona voices

---

## **Technical Considerations**

### **Browser Compatibility**
- **Primary**: Web Speech API (SpeechSynthesis)
- **Fallback**: Google Cloud Text-to-Speech (server-side)
- **Graceful degradation**: Text-only if voice unavailable

### **Voice Selection Strategy**
```typescript
function selectVoice(persona: Persona, availableVoices: SpeechSynthesisVoice[]) {
  const preferences = persona.voiceProfile.voicePreferences
  
  // Try to match preferences in order
  for (const preference of preferences) {
    const match = availableVoices.find(voice => 
      voice.name.toLowerCase().includes(preference.toLowerCase())
    )
    if (match) return match
  }
  
  // Fallback to default
  return availableVoices[0]
}
```

### **Performance Optimization**
- **Voice Caching**: Cache voice settings per persona/mode combination
- **Lazy Loading**: Load voice profiles only when needed
- **Background Preparation**: Pre-load voices during persona initialization

### **Error Handling**
- **Voice Unavailable**: Fall back to default voice with notification
- **Speech Synthesis Failure**: Provide text alternative
- **Network Issues**: Queue audio generation for retry

---

## **Success Metrics**

### **Technical Metrics**
- [ ] All 8 personas have distinct voice profiles
- [ ] Voice adaptation works across all 7 modes  
- [ ] Browser compatibility >95%
- [ ] Audio generation success rate >90%

### **User Experience Metrics**
- [ ] Users can distinguish persona voices in blind tests
- [ ] Voice-personality alignment feels natural
- [ ] Mode transitions maintain voice consistency
- [ ] Kids documentation demos work across devices

### **Integration Metrics**
- [ ] Session API stores voice preferences correctly
- [ ] Admin interface allows voice profile editing
- [ ] Narrative performance uses persona voices
- [ ] Simple audio generator respects persona settings

---

## **Files to Modify**

### **Data Files**
- [ ] `/data/personas.json` - Add voiceProfile to each persona
- [ ] Consider `/data/voice-profiles.json` if needed for separation

### **API Routes**
- [ ] `/app/api/narrative-performance/simple-audio/route.ts` - Use persona voices
- [ ] `/app/api/session/*` - Store voice preferences
- [ ] `/app/api/admin/config/personas` - Edit voice profiles

### **Components**
- [ ] `/app/components/simple-audio-generator.tsx` - Persona voice selection
- [ ] `/app/components/narrative-performance-controls.tsx` - Voice integration
- [ ] `/app/lib/session-manager.ts` - Voice profile handling

### **Documentation**
- [ ] `/app/docs/kids/narrative-performance/page.tsx` - Multi-persona demos
- [ ] `/app/c/admin` - Voice profile editor

---

## **Next Steps**

1. **Review this plan** with team/stakeholders
2. **Prioritize phases** based on current roadmap
3. **Create detailed implementation tasks** for chosen phase
4. **Begin with Miette voice profile** (already validated)
5. **Expand to other personas** systematically

---

## **Notes & Considerations**

### **Accessibility**
- Voice profiles should enhance accessibility for users with reading difficulties
- Provide clear voice descriptions for users to make informed choices
- Maintain text alternatives for all voice content

### **Cultural Sensitivity**
- Avoid stereotypical voice assignments based on persona names
- Provide diverse voice options where possible
- Allow user customization to override defaults

### **Future Extensions**
- **Multi-language support**: Persona voices in different languages
- **Voice cloning**: Custom voice generation for personas
- **Emotional AI**: Real-time emotion detection affecting voice
- **Voice aging**: Personas could have voice variations over time

---

**This plan provides a comprehensive roadmap for integrating distinctive voice personalities with our existing persona system, creating a more immersive and character-driven user experience.**