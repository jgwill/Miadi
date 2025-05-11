"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Music, Mic, Wind, Sparkles, Wand2 } from "lucide-react"
import { useRouter } from "next/navigation"

export default function KidsNarrativePerformancePage() {
  const router = useRouter()
  const [showMagic, setShowMagic] = useState(false)

  return (
    <div className="min-h-screen bg-gradient-to-b from-purple-50 via-pink-50 to-blue-50 p-4">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-8">
          <div className="bg-gradient-to-r from-purple-500 to-pink-500 p-6">
            <h1 className="text-3xl md:text-4xl font-bold text-white flex items-center gap-2">
              <Wand2 className="h-8 w-8" /> Narrative Performance Magic
            </h1>
            <p className="text-xl text-white/90 mt-2">Turn your stories into amazing audio adventures!</p>
          </div>

          <div className="p-6">
            <h2 className="text-2xl font-bold text-purple-800 mb-4">What is Narrative Performance? 🤔</h2>
            <p className="text-lg text-gray-700 mb-6">
              Narrative Performance is like having a magical storyteller who can read your stories aloud with different
              voices, music, and sound effects. It's like turning your story into a mini-movie, but for your ears!
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              <Card className="bg-blue-50 p-4 border-blue-200">
                <div className="flex items-center gap-2 mb-2">
                  <Wind className="h-6 w-6 text-blue-600" />
                  <h3 className="text-xl font-bold text-blue-800">Breath</h3>
                </div>
                <p className="text-gray-700">
                  The beginning of your story that sets the mood. Like "Once upon a time..."
                </p>
              </Card>

              <Card className="bg-pink-50 p-4 border-pink-200">
                <div className="flex items-center gap-2 mb-2">
                  <Mic className="h-6 w-6 text-pink-600" />
                  <h3 className="text-xl font-bold text-pink-800">Voice</h3>
                </div>
                <p className="text-gray-700">The main part with all the characters talking and things happening!</p>
              </Card>

              <Card className="bg-purple-50 p-4 border-purple-200">
                <div className="flex items-center gap-2 mb-2">
                  <Sparkles className="h-6 w-6 text-purple-600" />
                  <h3 className="text-xl font-bold text-purple-800">Visual Presence</h3>
                </div>
                <p className="text-gray-700">Descriptions that help listeners imagine your story world!</p>
              </Card>
            </div>

            <h2 className="text-2xl font-bold text-purple-800 mb-4">Performance Styles 🎭</h2>
            <div className="space-y-4 mb-8">
              <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                <h3 className="text-xl font-bold text-blue-800">Very Soft Ritual Mode</h3>
                <p className="text-gray-700">Quiet and peaceful, perfect for bedtime stories or meditation tales.</p>
              </div>

              <div className="p-4 bg-pink-50 rounded-lg border border-pink-200">
                <h3 className="text-xl font-bold text-pink-800">Emotional Storytelling Mode</h3>
                <p className="text-gray-700">Full of feelings! Characters might sound happy, sad, angry, or scared.</p>
              </div>

              <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
                <h3 className="text-xl font-bold text-amber-800">Technical Epic Mode</h3>
                <p className="text-gray-700">
                  Sounds grand and important, perfect for big stories about heroes and magical quests!
                </p>
              </div>
            </div>

            <div className="bg-gradient-to-r from-purple-100 to-pink-100 p-6 rounded-xl mb-8">
              <h2 className="text-2xl font-bold text-purple-800 mb-4">Coming Soon! 🚀</h2>
              <ul className="list-disc list-inside space-y-2 text-gray-700">
                <li>Different voices for each character</li>
                <li>Add your own music</li>
                <li>Create interactive stories where listeners can make choices</li>
                <li>Share your performances with friends</li>
              </ul>
            </div>

            <div className="flex justify-center">
              <Button
                className="bg-gradient-to-r from-purple-600 to-pink-600 text-white text-lg py-6 px-8 rounded-xl"
                onClick={() => setShowMagic(!showMagic)}
              >
                <Music className="mr-2 h-6 w-6" /> Try the Magic!
              </Button>
            </div>

            {showMagic && (
              <div className="mt-8 p-6 bg-gradient-to-r from-purple-100 to-pink-100 rounded-xl text-center animate-pulse">
                <h3 className="text-2xl font-bold text-purple-800 mb-4">✨ The magic is happening! ✨</h3>
                <p className="text-lg text-gray-700">Your story is being transformed into a magical performance!</p>
                <Button className="mt-4 bg-purple-600 text-white" onClick={() => router.push("/narrative-performance")}>
                  Go to Performance Studio
                </Button>
              </div>
            )}
          </div>
        </div>

        <div className="text-center">
          <Link href="/docs/kids" className="text-purple-600 hover:text-purple-800">
            Back to Kids Documentation
          </Link>
        </div>
      </div>
    </div>
  )
}
