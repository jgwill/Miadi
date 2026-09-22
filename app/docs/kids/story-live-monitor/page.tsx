"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import { ChevronLeft, ChevronRight, Zap, Heart, BookOpen, ArrowRight } from "lucide-react"

export default function LiveStoryMonitorPage() {
  const [mounted, setMounted] = useState(false)
  const [isPlaying, setIsPlaying] = useState(true)
  const [eventIndex, setEventIndex] = useState(0)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!isPlaying || !mounted) return

    const timer = setInterval(() => {
      setEventIndex((prev) => (prev + 1) % 5)
    }, 3000)

    return () => clearInterval(timer)
  }, [isPlaying, mounted])

  const liveEvents = [
    {
      time: "14:23:15",
      type: "Issue Created",
      emoji: "📋",
      description: "User requested: Dark mode support",
      mia_resonance: 85,
      ava8_resonance: 72,
      miette_resonance: 91,
    },
    {
      time: "14:24:42",
      type: "Comment Added",
      emoji: "💬",
      description: "Developer offered to help with the feature",
      mia_resonance: 78,
      ava8_resonance: 95,
      miette_resonance: 88,
    },
    {
      time: "14:26:03",
      type: "Code Pushed",
      emoji: "💾",
      description: "Dark mode implementation uploaded",
      mia_resonance: 92,
      ava8_resonance: 68,
      miette_resonance: 85,
    },
    {
      time: "14:27:31",
      type: "Tests Running",
      emoji: "🧪",
      description: "Testing dark mode in all browsers",
      mia_resonance: 88,
      ava8_resonance: 70,
      miette_resonance: 79,
    },
    {
      time: "14:29:15",
      type: "Pull Request Created",
      emoji: "✅",
      description: "Ready for review: Dark mode feature",
      mia_resonance: 89,
      ava8_resonance: 92,
      miette_resonance: 94,
    },
  ]

  const currentEvent = liveEvents[eventIndex]
  const coherenceScore = Math.round(
    (currentEvent.mia_resonance + currentEvent.ava8_resonance + currentEvent.miette_resonance) / 3
  )

  if (!mounted) {
    return null
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-purple-900 to-slate-900">
      {/* Header */}
      <div className="relative h-40 bg-gradient-to-r from-slate-800 via-purple-700 to-slate-800 border-b-4 border-cyan-400 overflow-hidden">
        <motion.div
          className="absolute inset-0 opacity-20"
          animate={{
            backgroundPosition: ["0% 0%", "100% 100%"],
          }}
          transition={{
            repeat: Infinity,
            duration: 20,
            ease: "linear",
          }}
        />

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <div className="flex items-center justify-center gap-3 mb-2">
              <motion.div
                className="w-3 h-3 bg-red-500 rounded-full"
                animate={{ scale: [1, 1.3, 1], opacity: [1, 0.5, 1] }}
                transition={{ repeat: Infinity, duration: 1 }}
              />
              <h1 className="text-4xl md:text-5xl font-bold text-cyan-400 drop-shadow-lg">LIVE STORY MONITOR</h1>
              <motion.div
                className="w-3 h-3 bg-red-500 rounded-full"
                animate={{ scale: [1, 1.3, 1], opacity: [1, 0.5, 1] }}
                transition={{ repeat: Infinity, duration: 1, delay: 0.3 }}
              />
            </div>
            <p className="text-lg md:text-xl text-cyan-300 drop-shadow-md mt-2">
              📡 Watch Events Flow Through All Three Perspectives in REAL TIME!
            </p>
          </motion.div>
        </div>

        {/* Progress indicator */}
        <div className="absolute bottom-0 left-0 right-0 h-2 bg-white bg-opacity-30">
          <div className="h-full w-3/4 bg-gradient-to-r from-cyan-400 to-green-400 rounded-full" />
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-12">
        {/* Step indicator */}
        <motion.div
          className="text-center mb-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          <p className="text-cyan-400 font-semibold text-lg">Step 3 of 4: <span className="text-yellow-300">📺 You Are Here!</span></p>
        </motion.div>

        {/* Current Event Display */}
        <motion.div
          className="bg-gradient-to-b from-slate-800 to-slate-900 rounded-2xl p-8 shadow-2xl border-2 border-cyan-400 mb-12"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          {/* Event header */}
          <div className="flex items-center justify-between mb-6">
            <motion.div
              key={`event-${eventIndex}`}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5 }}
              className="flex-1"
            >
              <div className="flex items-center gap-4">
                <span className="text-5xl">{currentEvent.emoji}</span>
                <div>
                  <h2 className="text-2xl font-bold text-cyan-400">{currentEvent.type}</h2>
                  <p className="text-cyan-300 text-sm">{currentEvent.time}</p>
                  <p className="text-gray-300 mt-2">{currentEvent.description}</p>
                </div>
              </div>
            </motion.div>

            {/* Play controls */}
            <div className="flex gap-2">
              <motion.button
                className={`px-4 py-2 rounded-lg font-bold transition-all ${
                  isPlaying ? "bg-red-600 hover:bg-red-700 text-white" : "bg-green-600 hover:bg-green-700 text-white"
                }`}
                onClick={() => setIsPlaying(!isPlaying)}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                {isPlaying ? "⏸ Pause" : "▶ Play"}
              </motion.button>
            </div>
          </div>

          {/* Three perspective resonance indicators */}
          <div className="grid md:grid-cols-3 gap-4">
            {[
              {
                name: "ENGINEER",
                emoji: "🔧",
                resonance: currentEvent.mia_resonance,
                color: "from-cyan-500 to-blue-500",
              },
              {
                name: "CEREMONY",
                emoji: "🟣",
                resonance: currentEvent.ava8_resonance,
                color: "from-purple-500 to-pink-500",
              },
              {
                name: "STORY",
                emoji: "🌸",
                resonance: currentEvent.miette_resonance,
                color: "from-pink-500 to-rose-500",
              },
            ].map((perspective) => (
              <motion.div
                key={perspective.name}
                className={`bg-gradient-to-br ${perspective.color} rounded-lg p-4 text-white`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <p className="font-bold">{perspective.emoji} {perspective.name}</p>
                  </div>
                  <span className="text-2xl font-bold">{perspective.resonance}%</span>
                </div>

                {/* Resonance bar */}
                <div className="w-full bg-white bg-opacity-30 rounded-full h-2 overflow-hidden">
                  <motion.div
                    className="h-full bg-white"
                    initial={{ width: 0 }}
                    animate={{ width: `${perspective.resonance}%` }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                  />
                </div>

                <p className="text-xs text-white text-opacity-80 mt-2">
                  {perspective.resonance > 85
                    ? "✨ Very Strong!"
                    : perspective.resonance > 70
                      ? "👍 Good"
                      : perspective.resonance > 50
                        ? "📊 Fair"
                        : "⚠️ Needs Work"}
                </p>
              </motion.div>
            ))}
          </div>

          {/* Coherence Score */}
          <motion.div
            className="mt-8 bg-gradient-to-r from-yellow-500 to-orange-500 rounded-lg p-6 text-white text-center"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
          >
            <p className="text-sm font-semibold mb-2 text-yellow-100">COHERENCE SCORE</p>
            <p className="text-5xl font-bold mb-2">{coherenceScore}%</p>
            <p className="text-sm font-medium">
              {coherenceScore > 85
                ? "✨ Perfect alignment! All three perspectives see it clearly!"
                : coherenceScore > 70
                  ? "👍 Good alignment! Most perspectives agree."
                  : "📊 Interesting! Different perspectives see different things."}
            </p>
          </motion.div>
        </motion.div>

        {/* Event Timeline */}
        <motion.div
          className="bg-slate-800 rounded-2xl p-8 border-2 border-purple-400 shadow-xl mb-12"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <h2 className="text-2xl font-bold text-purple-300 mb-6">📊 Event Log</h2>

          {/* Timeline */}
          <div className="space-y-3">
            {liveEvents.map((event, idx) => (
              <motion.div
                key={idx}
                className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                  idx === eventIndex
                    ? "bg-gradient-to-r from-cyan-500 to-blue-500 border-cyan-300"
                    : "bg-slate-700 border-slate-600 hover:border-purple-500"
                }`}
                onClick={() => setIsPlaying(false) || setEventIndex(idx)}
                whileHover={{ x: 5 }}
                animate={idx === eventIndex ? { x: 0 } : {}}
              >
                <div className="flex items-center gap-4">
                  <span className="text-3xl">{event.emoji}</span>
                  <div className="flex-1">
                    <p className={`font-bold ${idx === eventIndex ? "text-white" : "text-gray-300"}`}>
                      {event.type}
                    </p>
                    <p className={`text-sm ${idx === eventIndex ? "text-blue-100" : "text-gray-400"}`}>
                      {event.description}
                    </p>
                  </div>
                  <div className={`text-sm font-mono ${idx === eventIndex ? "text-white" : "text-gray-500"}`}>
                    {event.time}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Event indicators */}
          <div className="flex justify-center gap-2 mt-8">
            {liveEvents.map((_, idx) => (
              <motion.button
                key={idx}
                className={`h-3 rounded-full transition-all ${
                  idx === eventIndex ? "bg-cyan-400 w-8" : "bg-gray-600 w-3"
                }`}
                onClick={() => setIsPlaying(false) || setEventIndex(idx)}
                whileHover={{ scale: 1.1 }}
              />
            ))}
          </div>
        </motion.div>

        {/* How to Read the Monitor */}
        <motion.div
          className="bg-gradient-to-r from-green-900 to-emerald-900 rounded-2xl p-8 border-4 border-green-400 shadow-lg mb-12"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
        >
          <h2 className="text-2xl font-bold text-green-300 mb-6">💡 How to Read the Monitor</h2>

          <div className="grid md:grid-cols-3 gap-6">
            <div>
              <p className="text-green-200 font-bold mb-2">🔧 Resonance Score</p>
              <p className="text-green-100 text-sm">
                Shows how strongly each perspective agrees with this event. Higher = more agreement!
              </p>
            </div>

            <div>
              <p className="text-green-200 font-bold mb-2">🎯 Coherence Score</p>
              <p className="text-green-100 text-sm">
                The average of all three perspectives. Shows how well ALL THREE see this event.
              </p>
            </div>

            <div>
              <p className="text-green-200 font-bold mb-2">⏰ Timeline</p>
              <p className="text-green-100 text-sm">
                Click any event to see it from all three perspectives. Play/pause to control the flow!
              </p>
            </div>
          </div>
        </motion.div>

        {/* Key Insight */}
        <motion.div
          className="bg-gradient-to-r from-blue-900 to-indigo-900 rounded-2xl p-8 border-4 border-blue-300 shadow-lg mb-12"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.0 }}
        >
          <h2 className="text-2xl font-bold text-blue-300 mb-4 text-center">✨ What You're Seeing ✨</h2>
          <p className="text-lg text-blue-100 leading-relaxed text-center">
            Every event in a system tells a story from three perspectives happening simultaneously. The resonance scores show how
            well each perspective understands what's happening. The coherence score shows the overall "health" of the moment—when
            all three agree, everything flows smoothly!
          </p>
        </motion.div>

        {/* Navigation Footer */}
        <motion.div
          className="flex flex-col md:flex-row gap-4 items-center justify-between"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2 }}
        >
          <Link href="/docs/kids/narrative-bridge-interactive">
            <motion.button
              className="bg-gray-600 hover:bg-gray-700 text-white font-bold py-4 px-8 rounded-xl shadow-lg flex items-center gap-3 transition-all"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <ChevronLeft className="h-6 w-6" />
              Back: Narrative Bridge
            </motion.button>
          </Link>

          <Link href="/docs/kids/narrative-lattice-interactive">
            <motion.button
              className="bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-700 hover:to-rose-700 text-white font-bold py-4 px-8 rounded-xl shadow-lg flex items-center gap-3 transition-all"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              Step 4: Narrative Lattice
              <ArrowRight className="h-6 w-6" />
            </motion.button>
          </Link>
        </motion.div>
      </div>
    </div>
  )
}
