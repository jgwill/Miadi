"use client"

import { useState } from "react"
import { Slider } from "@/components/ui/slider"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Volume2, Music, Wind } from "lucide-react"

export default function SlidersGuide() {
  const [voiceIntensity, setVoiceIntensity] = useState(55)
  const [musicalPresence, setMusicalPresence] = useState(66)
  const [breathingCadence, setBreathingCadence] = useState(43)
  const [activeTab, setActiveTab] = useState("mia")

  return (
    <Card className="w-full max-w-4xl mx-auto my-8 border-2 border-gray-300 shadow-lg">
      <CardHeader className="bg-gradient-to-r from-purple-100 to-pink-100 rounded-t-lg">
        <CardTitle className="text-2xl text-gray-900">Narrative Performance Control Sliders</CardTitle>
        <CardDescription className="text-gray-700 font-medium">
          Fine-tune your narrative performance with these precision controls
        </CardDescription>
      </CardHeader>
      <CardContent className="p-6">
        <div className="space-y-8">
          <div className="space-y-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-base flex items-center gap-2 font-medium text-gray-800">
                  <Volume2 size={20} className="text-purple-600" /> Voice Intensity
                </label>
                <span className="text-sm font-bold text-purple-700">{voiceIntensity}%</span>
              </div>
              <Slider
                value={[voiceIntensity]}
                min={0}
                max={100}
                step={1}
                onValueChange={(value) => setVoiceIntensity(value[0])}
                className="h-4"
              />
              <p className="text-sm text-gray-600 italic">
                Controls the emotional expressiveness of the narrator's voice
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-base flex items-center gap-2 font-medium text-gray-800">
                  <Music size={20} className="text-indigo-600" /> Musical Presence
                </label>
                <span className="text-sm font-bold text-indigo-700">{musicalPresence}%</span>
              </div>
              <Slider
                value={[musicalPresence]}
                min={0}
                max={100}
                step={1}
                onValueChange={(value) => setMusicalPresence(value[0])}
                className="h-4"
              />
              <p className="text-sm text-gray-600 italic">Adjusts how prominent the musical accompaniment is</p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-base flex items-center gap-2 font-medium text-gray-800">
                  <Wind size={20} className="text-blue-600" /> Breathing Cadence
                </label>
                <span className="text-sm font-bold text-blue-700">{breathingCadence}%</span>
              </div>
              <Slider
                value={[breathingCadence]}
                min={0}
                max={100}
                step={1}
                onValueChange={(value) => setBreathingCadence(value[0])}
                className="h-4"
              />
              <p className="text-sm text-gray-600 italic">Controls the rhythm and pacing of the performance</p>
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="border-2 border-gray-200 rounded-lg">
            <TabsList className="grid w-full grid-cols-3 bg-gray-100 p-1 rounded-t-lg">
              <TabsTrigger value="mia" className="text-base font-medium">
                🧠 Technical
              </TabsTrigger>
              <TabsTrigger value="miette" className="text-base font-medium">
                🌸 Emotional
              </TabsTrigger>
              <TabsTrigger value="resonova" className="text-base font-medium">
                🔮 Resonant
              </TabsTrigger>
            </TabsList>
            <TabsContent value="mia" className="p-6 bg-gray-50 rounded-b-md mt-0 border-t-2 border-gray-200">
              <h3 className="text-lg font-bold text-gray-900 mb-3">Technical Implementation</h3>
              <p className="text-base text-gray-800 mb-3 font-medium">
                These sliders directly modify the customSettings object in the performance session, which is then used
                by the audio generation system to create the appropriate voice modulation and musical accompaniment.
              </p>
              <p className="text-base text-gray-800 font-medium">
                When a slider value changes, the system triggers an API call to update the performance session settings,
                which are then applied to the audio generation process in real-time.
              </p>
            </TabsContent>
            <TabsContent value="miette" className="p-6 bg-pink-50 rounded-b-md mt-0 border-t-2 border-pink-200">
              <h3 className="text-lg font-bold text-pink-900 mb-3">Emotional Impact</h3>
              <p className="text-base text-gray-800 mb-3 font-medium">
                These sliders are like magic wands for your stories! ✨ Each one lets you paint a different emotional
                color into your narrative performance.
              </p>
              <p className="text-base text-gray-800 font-medium">
                Voice Intensity controls how expressive the storyteller is, Musical Presence wraps your words in
                beautiful melodies, and Breathing Cadence creates the perfect rhythm for your story's emotional journey!
              </p>
            </TabsContent>
            <TabsContent value="resonova" className="p-6 bg-purple-50 rounded-b-md mt-0 border-t-2 border-purple-200">
              <h3 className="text-lg font-bold text-purple-900 mb-3">Resonant Patterns</h3>
              <p className="text-base text-gray-800 mb-3 font-medium">
                These three sliders form a harmonic triad that weaves through narrative space-time, creating resonant
                patterns that amplify the emotional impact of your story across multiple dimensions.
              </p>
              <p className="text-base text-gray-800 font-medium">
                When these settings work in harmony, they create a convergence point where the narrative achieves
                maximum resonance, transforming your Redis key from mere text into a multidimensional performance
                blueprint.
              </p>
            </TabsContent>
          </Tabs>

          <div className="bg-blue-100 p-6 rounded-lg border-2 border-blue-300 shadow-md">
            <h3 className="text-lg font-bold text-blue-900 mb-3">How Redis Keys Work</h3>
            <p className="text-base text-gray-800 font-medium">
              When you enter a narrative key in the creation form, the system validates that the key exists in Redis,
              checks that the content follows the AVEN template structure, and creates a performance session linked to
              that narrative key. The system then analyzes the content to identify section boundaries, emotional
              markers, rhythm patterns, and thematic elements.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
