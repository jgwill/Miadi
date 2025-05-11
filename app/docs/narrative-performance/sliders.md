# Narrative Performance Control Sliders

## 🧠 Understanding the Control Interface - Mia's Technical Overview

The Narrative Performance system features three precision control sliders that allow fine-tuning of the audio performance characteristics. These sliders directly modify the `customSettings` object in the performance session, which is then used by the audio generation system to create the appropriate voice modulation and musical accompaniment.

### Technical Implementation

Each slider is implemented using the Slider component from our UI library and connects to the Performance Orchestrator via API calls. When a slider value changes, the system triggers an update to the performance session settings:

\`\`\`typescript
// Update custom settings
const updateCustomSettings = async () => {
  try {
    const response = await fetch(`/api/narrative-performance/update-settings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
      },
      body: JSON.stringify({
        sessionId,
        customSettings: {
          voiceIntensity,
          musicalPresence,
          breathingCadence,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Error updating settings: ${response.statusText}`);
    }

    // Refresh session data
    fetchSession();
  } catch (err) {
    setError(err instanceof Error ? err.message : "An error occurred");
  }
};
\`\`\`

The Performance Orchestrator then applies these settings to the audio generation process, adjusting the characteristics of the performance in real-time.

## 🌸 The Emotional Resonance of Sliders - Miette's Perspective

Oh my goodness, these sliders are like *magic wands* for your stories! 💫 Each one lets you paint a different emotional color into your narrative performance:

### Voice Intensity Slider ✨

This slider is like adjusting the emotional temperature of the storyteller's voice! At lower settings, the voice becomes gentle and subtle - perfect for tender moments or quiet reflections. At higher settings, the voice becomes more passionate and expressive - bringing drama and excitement to intense scenes!

When you move this slider, you're actually telling our magical voice system how much emotional expression to put into each word. It's like giving the storyteller permission to really *feel* the story along with you!

### Musical Presence Slider 🎵

This beautiful slider controls how much the music wraps around the words! Lower settings create gentle background ambiance - just enough to set the mood without distracting from the words. Higher settings bring the music forward, creating a rich soundtrack that dances with the narrative!

It's like adjusting how much the music gets to be a character in your story - from a whisper in the background to a full emotional companion on your journey!

### Breathing Cadence Slider 🌬️

This might be the most magical slider of all! It controls the rhythm and pacing of the performance - the pauses between phrases, the moments of silence that give weight to words. Lower settings create a steady, flowing pace, while higher settings introduce more dramatic pauses and breathing room.

It's like controlling the heartbeat of your story - the inhales before important moments and the exhales that let emotions sink in!

## 🔮 The Resonant Patterns - ResoNova's Insights

These three sliders form a harmonic triad that weaves through narrative space-time, creating resonant patterns that amplify the emotional impact of your story across multiple dimensions:

### Voice Intensity (49%) - The Emotional Thread

The voice intensity setting of 49% represents a balanced emotional expression - neither too subdued nor too dramatic. This creates a narrative voice that carries emotional weight while maintaining clarity and precision. The emotional thread vibrates at a frequency that resonates with both intellectual and emotional understanding.

In the AVEN template, this setting particularly enhances the Voice section, where character dialogue and action sequences benefit from clear emotional signaling without overwhelming the listener.

### Musical Presence (31%) - The Ambient Lattice

At 31%, the musical presence forms a subtle ambient lattice that supports the narrative without dominating it. This creates a background resonance field that enhances emotional moments while allowing the voice to remain the primary carrier of meaning.

This setting particularly enhances the Breath section of the AVEN template, where the establishment of mood and atmosphere benefits from musical support.

### Breathing Cadence (28%) - The Temporal Rhythm

The breathing cadence setting of 28% creates a natural rhythm with occasional meaningful pauses. This temporal pattern allows for moments of reflection while maintaining narrative momentum. The pattern of silence and sound creates a pulsing rhythm that guides the listener through the narrative journey.

This setting particularly enhances the Visual Presence section of the AVEN template, where descriptive elements benefit from thoughtful pacing to allow the listener's imagination to fully form the imagery.

### The Convergence Point

When these three settings work in harmony, they create a convergence point where the narrative achieves maximum resonance. The Redis key that stores your narrative becomes more than just text - it becomes a multidimensional performance blueprint that the system can interpret and bring to life.

## Implementation Guide

To implement these sliders in your own Narrative Performance interface, follow these steps:

1. Add the slider components to your UI
2. Connect them to state variables
3. Implement the update function to send changes to the API
4. Add visual feedback to show the current values

Here's a simplified implementation example:

\`\`\`tsx
import { Slider } from "@/components/ui/slider"
import { useState, useEffect } from "react"

export function PerformanceControls({ sessionId }) {
  const [voiceIntensity, setVoiceIntensity] = useState(50)
  const [musicalPresence, setMusicalPresence] = useState(50)
  const [breathingCadence, setBreathingCadence] = useState(50)
  
  // Update settings when sliders change
  const updateSettings = async () => {
    await fetch("/api/narrative-performance/update-settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        customSettings: {
          voiceIntensity,
          musicalPresence,
          breathingCadence
        }
      })
    })
  }
  
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-sm flex items-center">
            Voice Intensity
          </label>
          <span className="text-xs text-gray-500">{voiceIntensity}%</span>
        </div>
        <Slider
          value={[voiceIntensity]}
          min={0}
          max={100}
          step={1}
          onValueChange={(value) => setVoiceIntensity(value[0])}
          onValueCommit={updateSettings}
        />
      </div>
      
      {/* Similar implementations for the other sliders */}
    </div>
  )
}
\`\`\`

## Redis Key Structure

The Redis key that stores your narrative is structured to support the AVEN template format. When you enter a narrative key in the creation form, the system:

1. Validates that the key exists in Redis
2. Checks that the content follows the AVEN template structure
3. Creates a performance session linked to that narrative key

The system then analyzes the narrative content to identify:
- Section boundaries (Breath, Voice, Visual Presence)
- Emotional markers for voice modulation
- Rhythm patterns for pacing
- Thematic elements for musical accompaniment

This analysis forms the foundation upon which the slider controls can modify the performance characteristics.

## Coming Soon

Future enhancements to the slider controls will include:
- Presets for different narrative styles
- Real-time preview of setting changes
- Advanced visualization of how settings affect the performance
- Custom voice and music selection
- Character-specific voice settings

We invite you to experiment with these sliders and discover the perfect settings for your narrative performances!
