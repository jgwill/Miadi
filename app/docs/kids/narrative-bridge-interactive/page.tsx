"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { ChevronLeft, ChevronRight, Zap, Heart, BookOpen, ArrowRight } from "lucide-react"

export default function NarrativeBridgePage() {
  const [mounted, setMounted] = useState(false)
  const [selectedEvent, setSelectedEvent] = useState(0)

  useEffect(() => {
    setMounted(true)
  }, [])

  const events = [
    {
      title: "Issue Opened: Add Dark Mode",
      emoji: "🌙",
      description: "Someone creates a new issue asking for dark mode feature",
      mia: {
        emoji: "🔧",
        sees: "Feature Request",
        thinks: "This is a UI feature. It affects the theme system. Medium priority.",
        color: "from-cyan-400 to-blue-500",
      },
      ava8: {
        emoji: "🟣",
        sees: "Co-Creation Invitation",
        thinks: "Someone is inviting us to build together. They want to improve user experience.",
        color: "from-purple-400 to-pink-500",
      },
      miette: {
        emoji: "🌸",
        sees: "Inciting Incident",
        thinks: "A new chapter begins! Our app is becoming more thoughtful about user preferences.",
        color: "from-pink-400 to-rose-500",
      },
    },
    {
      title: "Code Pushed: Refactoring",
      emoji: "💾",
      description: "Developer pushes code that improves the architecture",
      mia: {
        emoji: "🔧",
        sees: "Technical Improvement",
        thinks: "The code is cleaner, more efficient, easier to maintain.",
        color: "from-cyan-400 to-blue-500",
      },
      ava8: {
        emoji: "🟣",
        sees: "Contribution Offering",
        thinks: "Someone is giving their time and skill to make things better for everyone.",
        color: "from-purple-400 to-pink-500",
      },
      miette: {
        emoji: "🌸",
        sees: "Rising Action",
        thinks: "The system is improving itself. The story gets stronger!",
        color: "from-pink-400 to-rose-500",
      },
    },
    {
      title: "Pull Request Merged",
      emoji: "✅",
      description: "A completed feature is merged into the main code",
      mia: {
        emoji: "🔧",
        sees: "Integration Complete",
        thinks: "Code is tested, reviewed, and integrated. System is stable.",
        color: "from-cyan-400 to-blue-500",
      },
      ava8: {
        emoji: "🟣",
        sees: "Integration Celebration",
        thinks: "Teamwork paid off! We achieved something together!",
        color: "from-purple-400 to-pink-500",
      },
      miette: {
        emoji: "🌸",
        sees: "Resolution",
        thinks: "A chapter closes. The system has grown. What's next?",
        color: "from-pink-400 to-rose-500",
      },
    },
  ]

  if (!mounted) {
    return null
  }

  const event = events[selectedEvent]

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50 via-purple-50 to-blue-50">
      {/* Header */}
      <div className="relative h-40 bg-gradient-to-r from-purple-400 via-pink-400 to-blue-400 overflow-hidden">
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <h1 className="text-4xl md:text-5xl font-bold text-white drop-shadow-lg">
              🌉 The Narrative Bridge 🌉
            </h1>
            <p className="text-lg md:text-xl text-white drop-shadow-md mt-2">
              Where ONE Event Becomes THREE Stories!
            </p>
          </motion.div>
        </div>

        {/* Progress indicator */}
        <div className="absolute bottom-0 left-0 right-0 h-2 bg-white bg-opacity-30">
          <div className="h-full w-1/2 bg-gradient-to-r from-green-400 to-emerald-500 rounded-full" />
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-12">
        {/* Progress indicator */}
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          <p className="text-gray-700 font-semibold text-lg">
            Step 2 of 4: <span className="text-purple-600">🌉 You Are Here!</span>
          </p>
        </motion.div>

        {/* Main concept */}
        <motion.div
          className="bg-white rounded-2xl p-8 shadow-lg mb-12 border-4 border-purple-200"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <h2 className="text-3xl font-bold text-purple-800 mb-4">How Does It Work?</h2>
          <p className="text-lg text-gray-800 mb-6">
            When something happens in code (we call it an "event"), something magical happens:
          </p>

          <div className="space-y-4">
            <div className="flex items-center gap-4 bg-gradient-to-r from-blue-50 to-blue-100 p-4 rounded-lg">
              <span className="text-4xl">📨</span>
              <div>
                <p className="font-bold text-blue-900">1. Event Happens</p>
                <p className="text-blue-800">Like "Issue Created" or "Code Pushed"</p>
              </div>
            </div>

            <div className="flex items-center gap-4 text-center">
              <div className="flex-1 text-3xl">⬇️</div>
            </div>

            <div className="flex items-center gap-4 bg-gradient-to-r from-purple-50 to-purple-100 p-4 rounded-lg">
              <span className="text-4xl">🌌</span>
              <div>
                <p className="font-bold text-purple-900">2. The Narrative Bridge Catches It</p>
                <p className="text-purple-800">And sends it to all three perspectives!</p>
              </div>
            </div>

            <div className="flex items-center gap-4 text-center">
              <div className="flex-1 text-3xl">⬇️</div>
            </div>

            <div className="flex items-center gap-4 bg-gradient-to-r from-pink-50 to-pink-100 p-4 rounded-lg">
              <span className="text-4xl">✨</span>
              <div>
                <p className="font-bold text-pink-900">3. All Three See It Differently</p>
                <p className="text-pink-800">But they understand each other!</p>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Interactive Event Viewer */}
        <motion.div
          className="mb-12"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <h2 className="text-3xl font-bold text-center text-gray-800 mb-8">
            🎬 Watch How Events Transform! 🎬
          </h2>

          {/* Event selector */}
          <div className="flex items-center justify-center gap-4 mb-8">
            <motion.button
              className="bg-gray-400 hover:bg-gray-500 text-white font-bold py-3 px-6 rounded-xl disabled:opacity-50"
              disabled={selectedEvent === 0}
              onClick={() => setSelectedEvent(selectedEvent - 1)}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <ChevronLeft className="h-6 w-6" />
            </motion.button>

            <div className="text-center flex-1">
              <motion.div
                key={selectedEvent}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <h3 className="text-2xl font-bold text-gray-800">{event.title}</h3>
                <p className="text-lg text-gray-600 mt-2">{event.emoji} {event.description}</p>
              </motion.div>
            </div>

            <motion.button
              className="bg-gray-400 hover:bg-gray-500 text-white font-bold py-3 px-6 rounded-xl disabled:opacity-50"
              disabled={selectedEvent === events.length - 1}
              onClick={() => setSelectedEvent(selectedEvent + 1)}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <ChevronRight className="h-6 w-6" />
            </motion.button>
          </div>

          {/* Three perspectives */}
          <div className="grid md:grid-cols-3 gap-6">
            {[
              { reading: event.mia, name: "Mia", position: "left" },
              { reading: event.ava8, name: "Ava8", position: "center" },
              { reading: event.miette, name: "Miette", position: "right" },
            ].map((item, idx) => (
              <motion.div
                key={item.name}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7 + idx * 0.1 }}
                className={`bg-gradient-to-br ${item.reading.color} rounded-2xl p-6 text-white shadow-xl`}
              >
                <div className="text-5xl mb-4 text-center">{item.reading.emoji}</div>
                <h3 className="text-2xl font-bold text-center mb-4">{item.name}</h3>

                <div className="bg-white bg-opacity-20 rounded-lg p-4 mb-4">
                  <p className="text-sm font-semibold mb-1">She Sees:</p>
                  <p className="text-lg font-bold">{item.reading.sees}</p>
                </div>

                <div className="bg-white bg-opacity-10 rounded-lg p-4">
                  <p className="text-sm font-semibold mb-1">She Thinks:</p>
                  <p className="text-base leading-relaxed">{item.reading.thinks}</p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Event indicators */}
          <div className="flex justify-center gap-2 mt-8">
            {events.map((_, idx) => (
              <motion.button
                key={idx}
                className={`h-3 rounded-full transition-all ${
                  idx === selectedEvent ? "bg-purple-600 w-8" : "bg-gray-400 w-3"
                }`}
                onClick={() => setSelectedEvent(idx)}
                whileHover={{ scale: 1.1 }}
              />
            ))}
          </div>
        </motion.div>

        {/* Key Insight */}
        <motion.div
          className="bg-gradient-to-r from-indigo-100 to-purple-100 rounded-2xl p-8 border-4 border-indigo-300 shadow-lg mb-12"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.0 }}
        >
          <h2 className="text-2xl font-bold text-indigo-900 mb-4 text-center">💫 The Bridge Is the Magic! 💫</h2>
          <p className="text-lg text-gray-800 leading-relaxed text-center">
            The Narrative Bridge translates the same event into three different languages. Each perspective understands what's
            happening from their own perspective, and together they create a complete picture of what's really going on!
          </p>
        </motion.div>

        {/* Navigation Footer */}
        <motion.div
          className="flex flex-col md:flex-row gap-4 items-center justify-between"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2 }}
        >
          <Link href="/docs/kids/three-perspectives">
            <motion.button
              className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-4 px-8 rounded-xl shadow-lg flex items-center gap-3 transition-all"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <ChevronLeft className="h-6 w-6" />
              Back: The Three Perspectives
            </motion.button>
          </Link>

          <Link href="/docs/kids/story-live-monitor">
            <motion.button
              className="bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700 text-white font-bold py-4 px-8 rounded-xl shadow-lg flex items-center gap-3 transition-all"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              Step 3: Live Story Monitor
              <ArrowRight className="h-6 w-6" />
            </motion.button>
          </Link>
        </motion.div>
      </div>
    </div>
  )
}
