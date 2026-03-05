"use client"

import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Music, Mic, Wind, Sparkles, Wand2, Volume2, PlayCircle, Users, Headphones } from "lucide-react"
import { useRouter } from "next/navigation"

export default function KidsNarrativePerformancePage() {
  const router = useRouter()
  const [showMagic, setShowMagic] = useState(false)
  const [playingDemo, setPlayingDemo] = useState(false)

  const playDemoAudio = () => {
    setPlayingDemo(true)
    
    // Create and play a simple demo audio with Miette's voice
    const demoText = "Hi there! I'm Miette, your friendly storyteller! Once upon a time, in a magical land called Tushell Garden, there lived wonderful AI voices who loved to tell amazing stories!"
    const utterance = new SpeechSynthesisUtterance(demoText)
    
    // Use a nice voice if available
    const voices = speechSynthesis.getVoices()
    const preferredVoice = voices.find(voice => 
      voice.name.includes('Female') || voice.name.includes('Samantha') || voice.name.includes('Karen')
    )
    if (preferredVoice) {
      utterance.voice = preferredVoice
    }
    
    utterance.rate = 0.95  // Miette's speed
    utterance.pitch = 1.3  // Miette's pitch
    utterance.volume = 0.8
    
    utterance.onend = () => {
      setPlayingDemo(false)
    }
    
    utterance.onerror = () => {
      setPlayingDemo(false)
      alert("Sorry, your browser doesn't support voice synthesis. Try the full Performance Studio instead!")
    }
    
    speechSynthesis.speak(utterance)
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-purple-50 via-pink-50 to-blue-50 p-4">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-xl shadow-lg overflow-hidden mb-8">
          <div className="bg-gradient-to-r from-purple-500 to-pink-500 p-6">
            <h1 className="text-3xl md:text-4xl font-bold text-white flex items-center gap-2">
              <Volume2 className="h-8 w-8" /> Story-to-Voice Magic! ✨
            </h1>
            <p className="text-xl text-white/90 mt-2">Turn ANY story into amazing audio with AI voices!</p>
          </div>

          <div className="p-6">
            {/* New: What's New Section */}
            <div className="bg-gradient-to-r from-green-100 to-emerald-100 p-6 rounded-xl mb-8 border border-green-200">
              <h2 className="text-2xl font-bold text-green-800 mb-4 flex items-center gap-2">
                🎉 NEW! Audio Generation is Here!
              </h2>
              <p className="text-lg text-gray-700 mb-4">
                Now you can actually HEAR your stories! Our AI friends can read your stories out loud with different voices!
              </p>
              <div className="flex gap-4 items-center">
                <Button
                  onClick={playDemoAudio}
                  disabled={playingDemo}
                  className="bg-green-600 hover:bg-green-700 text-white flex items-center gap-2"
                >
                  {playingDemo ? (
                    <>
                      <Volume2 className="h-4 w-4 animate-pulse" />
                      Playing Demo...
                    </>
                  ) : (
                    <>
                      <PlayCircle className="h-4 w-4" />
                      Hear a Demo! 🎵
                    </>
                  )}
                </Button>
                <span className="text-sm text-gray-600">
                  {playingDemo ? "🎧 'Hi there! I'm Miette, your friendly storyteller!...'" : "Click to hear Miette's storytelling voice!"}
                </span>
              </div>
            </div>

            <h2 className="text-2xl font-bold text-purple-800 mb-4">How Does Story-to-Voice Work? 🤖</h2>
            <p className="text-lg text-gray-700 mb-6">
              It's like having magical AI friends who love reading stories! You give them your story, pick which friend should read it, 
              and they'll speak it out loud with the perfect voice. Each AI friend has their own special way of talking!
            </p>

            {/* New: Voice Characters Section */}
            <h2 className="text-2xl font-bold text-purple-800 mb-4">Meet Our Voice Friends! 👥</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
              <Card className="bg-blue-50 p-4 border-blue-200">
                <div className="flex items-center gap-2 mb-2">
                  <Users className="h-6 w-6 text-blue-600" />
                  <h3 className="text-lg font-bold text-blue-800">Mia</h3>
                </div>
                <p className="text-sm text-gray-700">
                  Clear and professional! Perfect for school reports and important stories. She sounds like a smart teacher.
                </p>
              </Card>

              <Card className="bg-pink-50 p-4 border-pink-200">
                <div className="flex items-center gap-2 mb-2">
                  <Sparkles className="h-6 w-6 text-pink-600" />
                  <h3 className="text-lg font-bold text-pink-800">Miette</h3>
                </div>
                <p className="text-sm text-gray-700">
                  Warm and friendly! She's the best storyteller - perfect for fairy tales and adventure stories.
                </p>
              </Card>

              <Card className="bg-purple-50 p-4 border-purple-200">
                <div className="flex items-center gap-2 mb-2">
                  <Wind className="h-6 w-6 text-purple-600" />
                  <h3 className="text-lg font-bold text-purple-800">ResoNova</h3>
                </div>
                <p className="text-sm text-gray-700">
                  Deep and powerful! He sounds like a wise wizard - great for epic tales and mystery stories.
                </p>
              </Card>

              <Card className="bg-amber-50 p-4 border-amber-200">
                <div className="flex items-center gap-2 mb-2">
                  <Wand2 className="h-6 w-6 text-amber-600" />
                  <h3 className="text-lg font-bold text-amber-800">Seraphine</h3>
                </div>
                <p className="text-sm text-gray-700">
                  Ethereal and magical! She sounds like a fairy or angel - perfect for fantasy and magical stories.
                </p>
              </Card>

              <Card className="bg-gray-50 p-4 border-gray-200">
                <div className="flex items-center gap-2 mb-2">
                  <Volume2 className="h-6 w-6 text-gray-600" />
                  <h3 className="text-lg font-bold text-gray-800">Default Voice</h3>
                </div>
                <p className="text-sm text-gray-700">
                  The classic storyteller! Great for any kind of story - a reliable friend who's always ready to help.
                </p>
              </Card>
            </div>

            <h2 className="text-2xl font-bold text-purple-800 mb-4">How to Make Audio Magic! 🎪</h2>
            <div className="bg-gradient-to-r from-blue-100 to-purple-100 p-6 rounded-xl mb-8">
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="bg-blue-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">1</div>
                  <p className="text-gray-700"><strong>Write or paste your story</strong> - Any story works! Poems, reports, stories you wrote, or even jokes!</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="bg-purple-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">2</div>
                  <p className="text-gray-700"><strong>Pick your voice friend</strong> - Choose Mia, Miette, ResoNova, Seraphine, or Default based on your story!</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="bg-pink-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">3</div>
                  <p className="text-gray-700"><strong>Click "Generate Audio"</strong> - Watch the magic happen! ✨</p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="bg-green-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-sm font-bold">4</div>
                  <p className="text-gray-700"><strong>Listen and download!</strong> - Play your audio story and save it to share with friends! 🎧</p>
                </div>
              </div>
            </div>

            {/* Updated: Performance Modes */}
            <h2 className="text-2xl font-bold text-purple-800 mb-4">Story Moods 🎭</h2>
            <p className="text-gray-700 mb-4">You can also pick special moods to change how your story sounds!</p>
            <div className="space-y-4 mb-8">
              <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                <h3 className="text-lg font-bold text-blue-800 flex items-center gap-2">
                  <Wind className="h-5 w-5" /> Very Soft Ritual Mode
                </h3>
                <p className="text-gray-700">Super quiet and peaceful - perfect for bedtime stories or when you want to relax.</p>
              </div>

              <div className="p-4 bg-pink-50 rounded-lg border border-pink-200">
                <h3 className="text-lg font-bold text-pink-800 flex items-center gap-2">
                  <Sparkles className="h-5 w-5" /> Emotional Storytelling Mode
                </h3>
                <p className="text-gray-700">Full of feelings! The voice changes to match happy, sad, exciting, or scary parts.</p>
              </div>

              <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
                <h3 className="text-lg font-bold text-amber-800 flex items-center gap-2">
                  <Music className="h-5 w-5" /> Technical Epic Mode
                </h3>
                <p className="text-gray-700">Grand and important sounding - like a narrator in a big movie about heroes and adventures!</p>
              </div>
            </div>

            {/* New: Fun Ideas Section */}
            <div className="bg-gradient-to-r from-yellow-100 to-orange-100 p-6 rounded-xl mb-8 border border-yellow-200">
              <h2 className="text-2xl font-bold text-orange-800 mb-4">Fun Ideas to Try! 💡</h2>
              <ul className="list-disc list-inside space-y-2 text-gray-700">
                <li><strong>School Projects:</strong> Turn your book report into an audio presentation!</li>
                <li><strong>Story Time:</strong> Make audio versions of your favorite bedtime stories</li>
                <li><strong>Poetry Reading:</strong> Hear how your poems sound when read aloud</li>
                <li><strong>Character Voices:</strong> Try different AI friends for different characters</li>
                <li><strong>Family Stories:</strong> Record family history or funny memories</li>
                <li><strong>Language Practice:</strong> Hear how English words should sound</li>
              </ul>
            </div>

            {/* Updated: Coming Soon */}
            <div className="bg-gradient-to-r from-purple-100 to-pink-100 p-6 rounded-xl mb-8">
              <h2 className="text-2xl font-bold text-purple-800 mb-4">Coming Soon! 🚀</h2>
              <ul className="list-disc list-inside space-y-2 text-gray-700">
                <li><strong>Speed Control:</strong> Make voices talk faster or slower</li>
                <li><strong>Emotion Dials:</strong> Make voices happier, sadder, or more excited</li>
                <li><strong>Background Music:</strong> Add music behind the voices</li>
                <li><strong>Multiple Voices:</strong> Different AI friends reading different characters</li>
                <li><strong>Sound Effects:</strong> Add cool sounds like thunder, magic spells, or animal noises</li>
                <li><strong>Story Sharing:</strong> Easy sharing with friends and family</li>
              </ul>
            </div>

            <div className="flex justify-center">
              <Button
                className="bg-gradient-to-r from-purple-600 to-pink-600 text-white text-lg py-6 px-8 rounded-xl"
                onClick={() => setShowMagic(!showMagic)}
              >
                <Volume2 className="mr-2 h-6 w-6" /> Try Story-to-Voice Magic!
              </Button>
            </div>

            {showMagic && (
              <div className="mt-8 p-6 bg-gradient-to-r from-purple-100 to-pink-100 rounded-xl text-center">
                <h3 className="text-2xl font-bold text-purple-800 mb-4">✨ Ready to create audio magic? ✨</h3>
                <p className="text-lg text-gray-700 mb-4">
                  Head to the Performance Studio where you can load any story and turn it into audio with our AI voice friends!
                </p>
                <div className="flex gap-4 justify-center">
                  <Button 
                    className="bg-purple-600 hover:bg-purple-700 text-white flex items-center gap-2" 
                    onClick={() => router.push("/narrative-performance")}
                  >
                    <Headphones className="h-4 w-4" />
                    Go to Performance Studio
                  </Button>
                  <Button 
                    variant="outline"
                    className="border-purple-300 text-purple-700 hover:bg-purple-50"
                    onClick={() => router.push("/docs/narrative-performance")}
                  >
                    Read More Details
                  </Button>
                </div>
              </div>
            )}

            {/* New: Safety Note */}
            <div className="mt-8 p-4 bg-green-50 rounded-lg border border-green-200">
              <h3 className="text-lg font-bold text-green-800 mb-2">👨‍👩‍👧‍👦 For Parents & Teachers</h3>
              <p className="text-sm text-gray-700">
                This audio generation feature uses Google Cloud Text-to-Speech technology and requires no personal information. 
                All audio is generated temporarily and can be downloaded for offline use. Perfect for educational purposes, 
                accessibility needs, and creative storytelling projects.
              </p>
            </div>
          </div>
        </div>

        <div className="text-center">
          <Link href="/docs/kids" className="text-purple-600 hover:text-purple-800 font-medium">
            ← Back to Kids Documentation
          </Link>
        </div>
      </div>
    </div>
  )
}
