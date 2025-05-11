"use client"

import Image from "next/image"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Slider } from "@/components/ui/slider"
import { useState } from "react"

export default function NarrativePerformanceSlidersPage() {
  const [voiceIntensity, setVoiceIntensity] = useState(55)
  const [musicalPresence, setMusicalPresence] = useState(66)
  const [breathingCadence, setBreathingCadence] = useState(43)

  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-500 via-pink-500 to-red-400 p-8 rounded-xl mb-8 shadow-lg">
        <h1 className="text-3xl md:text-4xl font-bold text-white mb-4 flex items-center gap-3">
          <span className="text-4xl">🎛️</span> Magic Story Sliders
        </h1>
        <p className="text-xl text-white font-medium">Control how your stories sound with these magical sliders!</p>
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
        <div className="bg-purple-100 p-6 rounded-xl border-2 border-purple-300 shadow-md">
          <h2 className="text-2xl font-bold text-purple-800 mb-4 flex items-center gap-2">
            <span>What Are These Magic Sliders?</span> <span className="text-2xl">🤔</span>
          </h2>
          <p className="text-lg mb-4 text-gray-800 font-medium">
            The Narrative Performance sliders are like magic knobs that let you control how your story sounds! You can
            make voices more excited, add more music, or change how fast or slow the story is told.
          </p>
          <p className="text-lg mb-4 text-gray-800 font-medium">
            It's like being the director of your own story movie! <span className="text-2xl">🎬</span>
          </p>
        </div>

        <div className="bg-blue-100 p-6 rounded-xl border-2 border-blue-300 shadow-md">
          <h3 className="text-xl font-bold text-blue-800 mb-3 flex items-center gap-2">
            <span>Try Moving The Sliders!</span> <span className="text-2xl">✨</span>
          </h3>
          <div className="space-y-8">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-lg flex items-center gap-2 text-gray-800 font-medium">
                  <span className="text-2xl">🔊</span> Voice Intensity
                </label>
                <span className="text-lg font-bold text-blue-700">{voiceIntensity}%</span>
              </div>
              <Slider
                value={[voiceIntensity]}
                min={0}
                max={100}
                step={1}
                onValueChange={(value) => setVoiceIntensity(value[0])}
                className="h-4"
              />
              <p className="text-sm text-gray-700 font-medium">How excited or calm the storyteller sounds</p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-lg flex items-center gap-2 text-gray-800 font-medium">
                  <span className="text-2xl">🎵</span> Musical Presence
                </label>
                <span className="text-lg font-bold text-blue-700">{musicalPresence}%</span>
              </div>
              <Slider
                value={[musicalPresence]}
                min={0}
                max={100}
                step={1}
                onValueChange={(value) => setMusicalPresence(value[0])}
                className="h-4"
              />
              <p className="text-sm text-gray-700 font-medium">How much music plays during your story</p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-lg flex items-center gap-2 text-gray-800 font-medium">
                  <span className="text-2xl">🌬️</span> Breathing Cadence
                </label>
                <span className="text-lg font-bold text-blue-700">{breathingCadence}%</span>
              </div>
              <Slider
                value={[breathingCadence]}
                min={0}
                max={100}
                step={1}
                onValueChange={(value) => setBreathingCadence(value[0])}
                className="h-4"
              />
              <p className="text-sm text-gray-700 font-medium">How many pauses and how fast the story is told</p>
            </div>
          </div>
        </div>
      </div>

      {/* Slider cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <Card className="p-6 bg-gradient-to-b from-red-100 to-red-200 border-2 border-red-300 shadow-md">
          <div className="text-4xl mb-2">🔊</div>
          <h3 className="text-xl font-bold text-red-800 mb-2">Voice Intensity</h3>
          <p className="text-gray-800 font-medium">
            This slider controls how excited or calm the storyteller sounds! Move it up for more dramatic voices or down
            for gentle, quiet voices.
          </p>
          <div className="mt-4 space-y-2">
            <div className="flex justify-between text-sm font-bold text-gray-700">
              <span>Whisper</span>
              <span>Normal</span>
              <span>Excited!</span>
            </div>
            <div className="h-3 bg-gradient-to-r from-blue-300 via-purple-400 to-red-500 rounded-full"></div>
          </div>
        </Card>

        <Card className="p-6 bg-gradient-to-b from-blue-100 to-blue-200 border-2 border-blue-300 shadow-md">
          <div className="text-4xl mb-2">🎵</div>
          <h3 className="text-xl font-bold text-blue-800 mb-2">Musical Presence</h3>
          <p className="text-gray-800 font-medium">
            This slider controls how much music plays during your story! Move it up for more music or down for less
            music.
          </p>
          <div className="mt-4 space-y-2">
            <div className="flex justify-between text-sm font-bold text-gray-700">
              <span>Quiet</span>
              <span>Balanced</span>
              <span>Musical</span>
            </div>
            <div className="h-3 bg-gradient-to-r from-green-300 via-blue-400 to-purple-500 rounded-full"></div>
          </div>
        </Card>

        <Card className="p-6 bg-gradient-to-b from-green-100 to-green-200 border-2 border-green-300 shadow-md">
          <div className="text-4xl mb-2">🌬️</div>
          <h3 className="text-xl font-bold text-green-800 mb-2">Breathing Cadence</h3>
          <p className="text-gray-800 font-medium">
            This slider controls how fast or slow the story is told! Move it up for more pauses or down for a smoother
            flow.
          </p>
          <div className="mt-4 space-y-2">
            <div className="flex justify-between text-sm font-bold text-gray-700">
              <span>Flowing</span>
              <span>Natural</span>
              <span>Dramatic</span>
            </div>
            <div className="h-3 bg-gradient-to-r from-yellow-300 via-orange-400 to-red-500 rounded-full"></div>
          </div>
        </Card>
      </div>

      {/* How it works section */}
      <div className="bg-purple-100 p-6 rounded-xl border-2 border-purple-300 shadow-md mb-12">
        <h2 className="text-2xl font-bold text-purple-800 mb-4 flex items-center gap-2">
          <span>How It Works</span> <span className="text-2xl">🧙‍♂️</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <p className="mb-4 text-gray-800 font-medium">
              When you move these sliders, you're telling our magical story system how to perform your story!
            </p>
            <ol className="list-decimal list-inside space-y-2 text-gray-800 font-medium">
              <li>First, we read your story from Redis (our magical story vault)</li>
              <li>Then we look at your slider settings</li>
              <li>Our voice wizards adjust how the story sounds</li>
              <li>Our music maestros add just the right amount of music</li>
              <li>Our rhythm experts set the perfect pace</li>
              <li>And... magic happens! ✨</li>
            </ol>
          </div>
          <div className="flex items-center justify-center bg-gray-800 p-4 rounded-lg shadow-inner">
            <div className="relative w-full h-64">
              <Image
                src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-SdZ4mejPkkZxIRYJGrUwJSBX2DLzye.png"
                alt="Narrative Performance Controls"
                fill
                className="object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Try it button */}
      <div className="text-center">
        <Link href="/narrative-performance">
          <Button className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white text-lg py-6 px-8 shadow-lg">
            Try It Yourself! 🚀
          </Button>
        </Link>
      </div>
    </div>
  )
}
