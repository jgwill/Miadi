"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Volume2, Music, Wind } from "lucide-react"

type Preset = {
  name: string
  description: string
  icon: string
  settings: {
    voiceIntensity: number
    musicalPresence: number
    breathingCadence: number
  }
  color: string
}

export default function PerformancePresets({ onApplyPreset }: { onApplyPreset: (settings: any) => void }) {
  const [activePreset, setActivePreset] = useState<string | null>(null)

  const presets: Preset[] = [
    {
      name: "Soft Ritual",
      description:
        "Gentle, calming voice with subtle music and measured pacing. Perfect for meditation or bedtime stories.",
      icon: "🌙",
      settings: {
        voiceIntensity: 30,
        musicalPresence: 40,
        breathingCadence: 70,
      },
      color: "bg-indigo-100 border-indigo-300 text-indigo-800",
    },
    {
      name: "Emotional Journey",
      description: "Expressive voice with rich musical accompaniment and dramatic pacing. Ideal for emotional stories.",
      icon: "💖",
      settings: {
        voiceIntensity: 75,
        musicalPresence: 65,
        breathingCadence: 55,
      },
      color: "bg-pink-100 border-pink-300 text-pink-800",
    },
    {
      name: "Epic Adventure",
      description: "Bold, powerful voice with epic musical score and dynamic pacing. Perfect for action and adventure.",
      icon: "⚔️",
      settings: {
        voiceIntensity: 85,
        musicalPresence: 80,
        breathingCadence: 40,
      },
      color: "bg-amber-100 border-amber-300 text-amber-800",
    },
    {
      name: "Mysterious Tale",
      description: "Intriguing voice with atmospheric music and suspenseful pacing. Great for mysteries and thrillers.",
      icon: "🔮",
      settings: {
        voiceIntensity: 60,
        musicalPresence: 70,
        breathingCadence: 50,
      },
      color: "bg-purple-100 border-purple-300 text-purple-800",
    },
    {
      name: "Balanced Narrative",
      description: "Well-balanced settings for general storytelling. A good starting point for most narratives.",
      icon: "⚖️",
      settings: {
        voiceIntensity: 50,
        musicalPresence: 50,
        breathingCadence: 50,
      },
      color: "bg-blue-100 border-blue-300 text-blue-800",
    },
  ]

  const handleApplyPreset = (preset: Preset) => {
    setActivePreset(preset.name)
    onApplyPreset(preset.settings)
  }

  return (
    <Card className="w-full max-w-4xl mx-auto my-8 border-2 border-gray-300 shadow-lg">
      <CardHeader className="bg-gradient-to-r from-purple-100 to-pink-100 rounded-t-lg">
        <CardTitle className="text-2xl text-gray-900 flex items-center gap-2">
          <span>Performance Presets</span> <span className="text-2xl">✨</span>
        </CardTitle>
        <CardDescription className="text-gray-700 font-medium">
          Choose a preset to quickly configure your narrative performance
        </CardDescription>
      </CardHeader>
      <CardContent className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {presets.map((preset) => (
            <div
              key={preset.name}
              className={`border-2 ${preset.color} rounded-lg p-4 cursor-pointer transition-all hover:shadow-md ${
                activePreset === preset.name ? "ring-2 ring-offset-2 ring-purple-500" : ""
              }`}
              onClick={() => handleApplyPreset(preset)}
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <span className="text-2xl">{preset.icon}</span> {preset.name}
                </h3>
              </div>
              <p className="text-sm text-gray-700 mb-3">{preset.description}</p>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1">
                    <Volume2 size={12} /> Voice
                  </span>
                  <span>{preset.settings.voiceIntensity}%</span>
                </div>
                <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-purple-400 to-pink-500"
                    style={{ width: `${preset.settings.voiceIntensity}%` }}
                  ></div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1">
                    <Music size={12} /> Music
                  </span>
                  <span>{preset.settings.musicalPresence}%</span>
                </div>
                <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-400 to-indigo-500"
                    style={{ width: `${preset.settings.musicalPresence}%` }}
                  ></div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1">
                    <Wind size={12} /> Breathing
                  </span>
                  <span>{preset.settings.breathingCadence}%</span>
                </div>
                <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-green-400 to-teal-500"
                    style={{ width: `${preset.settings.breathingCadence}%` }}
                  ></div>
                </div>
              </div>

              <Button
                onClick={(e) => {
                  e.stopPropagation()
                  handleApplyPreset(preset)
                }}
                className="w-full mt-4 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white"
                size="sm"
              >
                Apply Preset
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
