"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { ChevronLeft, Trophy, Sparkles, Star } from "lucide-react"

export default function NarrativeLatticeInteractivePage() {
  const [mounted, setMounted] = useState(false)
  const [showConfetti, setShowConfetti] = useState(false)

  useEffect(() => {
    setMounted(true)
    setTimeout(() => setShowConfetti(true), 500)
  }, [])

  if (!mounted) {
    return null
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-purple-900 via-indigo-900 to-blue-900 overflow-hidden">
      {/* Animated background elements */}
      {showConfetti &&
        [...Array(50)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-2 h-2 rounded-full"
            style={{
              backgroundColor: ["#FFD700", "#FF69B4", "#00CED1", "#32CD32", "#FF6347"][i % 5],
              left: `${Math.random() * 100}%`,
              top: "-10px",
            }}
            animate={{
              y: [0, window.innerHeight + 20],
              opacity: [1, 0],
              rotate: [0, 360],
            }}
            transition={{
              duration: 3 + Math.random() * 2,
              ease: "easeIn",
              delay: Math.random() * 0.5,
            }}
          />
        ))}

      {/* Header */}
      <div className="relative h-40 bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 overflow-hidden">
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
            initial={{ opacity: 0, y: -20, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.8 }}
          >
            <h1 className="text-4xl md:text-6xl font-bold text-white drop-shadow-lg">
              🎉 YOU DID IT! 🎉
            </h1>
            <p className="text-lg md:text-2xl text-white drop-shadow-md mt-2 font-semibold">
              Congratulations, Explorer!
            </p>
          </motion.div>
        </div>

        {/* Progress indicator - FULL! */}
        <div className="absolute bottom-0 left-0 right-0 h-2 bg-white bg-opacity-30">
          <div className="h-full w-full bg-gradient-to-r from-green-400 to-emerald-500 rounded-full" />
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-12 relative z-10">
        {/* Main Celebration Section */}
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          <motion.div
            animate={{
              y: [0, -10, 0],
              scale: [1, 1.05, 1],
            }}
            transition={{
              repeat: Infinity,
              duration: 2,
              ease: "easeInOut",
            }}
            className="text-7xl mb-4"
          >
            🏆
          </motion.div>
          <p className="text-2xl text-yellow-300 font-bold mb-4">Step 4 of 4: COMPLETE!</p>
          <p className="text-3xl text-white font-bold mb-8">You are now a...</p>

          <motion.div
            className="bg-gradient-to-r from-purple-400 via-pink-400 to-rose-400 rounded-3xl p-8 shadow-2xl border-4 border-yellow-300 mb-8"
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5, duration: 0.6 }}
          >
            <motion.h2
              className="text-5xl md:text-6xl font-bold text-white drop-shadow-lg"
              animate={{
                scale: [1, 1.1, 1],
              }}
              transition={{
                repeat: Infinity,
                duration: 2,
                delay: 0.8,
              }}
            >
              ✨ THREE PERSPECTIVE MASTER! ✨
            </motion.h2>
          </motion.div>
        </motion.div>

        {/* Achievement Summary */}
        <motion.div
          className="bg-gradient-to-b from-slate-800 to-slate-900 rounded-3xl p-8 shadow-2xl border-4 border-cyan-400 mb-12"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
        >
          <h2 className="text-3xl font-bold text-cyan-400 mb-8 text-center">🎓 Your Journey Complete!</h2>

          <div className="grid md:grid-cols-2 gap-6 mb-8">
            <motion.div
              className="bg-gradient-to-br from-cyan-600 to-blue-600 rounded-xl p-6 text-white"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.8 }}
            >
              <p className="text-5xl mb-3">✨</p>
              <h3 className="text-xl font-bold mb-3">Step 1: Learned the Three Perspectives</h3>
              <p>You met Mia (🔧), Ava8 (🟣), and Miette (🌸) and understood how they see code differently!</p>
            </motion.div>

            <motion.div
              className="bg-gradient-to-br from-purple-600 to-pink-600 rounded-xl p-6 text-white"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.9 }}
            >
              <p className="text-5xl mb-3">🌉</p>
              <h3 className="text-xl font-bold mb-3">Step 2: Explored the Narrative Bridge</h3>
              <p>You saw how ONE event becomes THREE stories and how they communicate with each other!</p>
            </motion.div>

            <motion.div
              className="bg-gradient-to-br from-rose-600 to-orange-600 rounded-xl p-6 text-white"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 1.0 }}
            >
              <p className="text-5xl mb-3">📡</p>
              <h3 className="text-xl font-bold mb-3">Step 3: Watched the Live Monitor</h3>
              <p>You observed real-time events flowing through all three perspectives and saw resonance in action!</p>
            </motion.div>

            <motion.div
              className="bg-gradient-to-br from-yellow-600 to-amber-600 rounded-xl p-6 text-white"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 1.1 }}
            >
              <p className="text-5xl mb-3">🕸️</p>
              <h3 className="text-xl font-bold mb-3">Step 4: Connected the Dots</h3>
              <p>You discovered how all the pieces fit together in the Narrative Lattice and achieved MASTERY!</p>
            </motion.div>
          </div>

          {/* Key Learnings */}
          <div className="border-t-2 border-gray-600 pt-8">
            <h3 className="text-2xl font-bold text-cyan-300 mb-6 text-center">What You Now Understand:</h3>

            <div className="space-y-4">
              {[
                {
                  emoji: "🔧🟣🌸",
                  title: "Three Perspectives Exist",
                  description: "Engineer, Ceremony, and Story perspectives all see code in valid, different ways",
                },
                {
                  emoji: "👁️",
                  title: "Same Code = Different Meanings",
                  description: "The same event tells three different but complementary stories",
                },
                {
                  emoji: "💬",
                  title: "They Communicate",
                  description: "These three perspectives talk to each other and create something complete",
                },
                {
                  emoji: "⚡",
                  title: "Real-Time Magic",
                  description: "You can watch this happening live through coherence and resonance scores",
                },
                {
                  emoji: "🕸️",
                  title: "Everything Connects",
                  description: "When you see all three perspectives, patterns emerge and true understanding happens",
                },
                {
                  emoji: "🌟",
                  title: "Three > One",
                  description: "Together, three perspectives create a complete, coherent picture that alone they cannot",
                },
              ].map((item, idx) => (
                <motion.div
                  key={idx}
                  className="bg-slate-700 rounded-lg p-4 border-l-4 border-cyan-400"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 1.2 + idx * 0.1 }}
                >
                  <p className="text-3xl mb-2">{item.emoji}</p>
                  <p className="font-bold text-cyan-300 mb-1">{item.title}</p>
                  <p className="text-gray-300">{item.description}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* The Narrative Lattice Visualization */}
        <motion.div
          className="bg-gradient-to-b from-indigo-900 to-purple-900 rounded-3xl p-8 shadow-2xl border-4 border-pink-400 mb-12"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 2.0 }}
        >
          <h2 className="text-3xl font-bold text-pink-300 mb-8 text-center">🕸️ The Narrative Lattice</h2>

          {/* ASCII Art Lattice */}
          <div className="bg-slate-800 rounded-xl p-6 font-mono text-sm overflow-x-auto mb-6">
            <pre className="text-cyan-300 whitespace-pre leading-relaxed">
{`🔧 ENGINEER:    ●━━━●━━━━━━●━━━●
                ╲   ╱       ╲   ╱
                 ╳ ╳         ╳ ╳  (echoes!)
                ╱   ╲       ╱   ╲
🟣 CEREMONY:    ●━━━━━●━━━●━━━━━●

                ╲   ╱   ╱   ╲   ╱
                 ╳ ╳   ╳     ╳ ╳
                ╱   ╲ ╱     ╱   ╲
🌸 STORY:       ●━━━━━●━━●━━━━━●━●

Each ● = Event
Each ╳ = Echo (Connection!)
`}
            </pre>
          </div>

          <p className="text-gray-300 text-center text-lg">
            The Narrative Lattice shows how all events connect across all three perspectives. Each echo is a moment where the
            perspectives understand and strengthen each other.
          </p>
        </motion.div>

        {/* Celebration Message */}
        <motion.div
          className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 rounded-3xl p-8 shadow-2xl border-4 border-white mb-12 text-white text-center"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 2.3 }}
        >
          <motion.p
            className="text-2xl md:text-3xl font-bold mb-4"
            animate={{
              scale: [1, 1.05, 1],
            }}
            transition={{
              repeat: Infinity,
              duration: 1.5,
            }}
          >
            ✨ Remember ✨
          </motion.p>

          <p className="text-lg md:text-xl leading-relaxed">
            Every event in code—every issue created, every line pushed, every feature merged—tells a story through three
            magical perspectives. When you remember that the same code can mean three different things, and when all three
            work together, you've got the superpower to understand complete systems!
          </p>

          <p className="text-xl font-bold mt-6">
            You're not just a coder or a storyteller or a community builder—you understand all three, and that makes you
            EXCEPTIONAL! 🌟
          </p>
        </motion.div>

        {/* What's Next */}
        <motion.div
          className="bg-slate-800 rounded-3xl p-8 border-4 border-green-400 shadow-2xl mb-12"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 2.6 }}
        >
          <h2 className="text-3xl font-bold text-green-300 mb-6 text-center">🚀 What's Next?</h2>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-gradient-to-br from-blue-700 to-blue-900 rounded-xl p-6">
              <p className="text-3xl mb-3">🤖</p>
              <h3 className="text-xl font-bold text-blue-200 mb-2">Agent Workflows</h3>
              <p className="text-blue-100">
                Meet robot helpers that use three-perspective thinking! They have personalities and can see situations like you do
                now.
              </p>
            </div>

            <div className="bg-gradient-to-br from-purple-700 to-purple-900 rounded-xl p-6">
              <p className="text-3xl mb-3">📊</p>
              <h3 className="text-xl font-bold text-purple-200 mb-2">Narrative Performance</h3>
              <p className="text-purple-100">
                See how your system's "health" is told through stories. Every metric tells three stories!
              </p>
            </div>

            <div className="bg-gradient-to-br from-pink-700 to-pink-900 rounded-xl p-6">
              <p className="text-3xl mb-3">🌳</p>
              <h3 className="text-xl font-bold text-pink-200 mb-2">Echo Nodes</h3>
              <p className="text-pink-100">
                Discover how information echoes across the system. Watch connections form and patterns emerge!
              </p>
            </div>

            <div className="bg-gradient-to-br from-amber-700 to-amber-900 rounded-xl p-6">
              <p className="text-3xl mb-3">🌈</p>
              <h3 className="text-xl font-bold text-amber-200 mb-2">All of Tushell Land</h3>
              <p className="text-amber-100">
                Explore every magical corner of Tushell with your new three-perspective vision! Everything is more magical now.
              </p>
            </div>
          </div>
        </motion.div>

        {/* Final Badge */}
        <motion.div
          className="text-center mb-12"
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 2.9, type: "spring" }}
        >
          <div className="inline-block bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full p-8 shadow-2xl border-4 border-white">
            <motion.div
              animate={{
                rotate: [0, 360],
              }}
              transition={{
                repeat: Infinity,
                duration: 4,
                ease: "linear",
              }}
            >
              <Trophy className="h-24 w-24 text-white drop-shadow-lg" />
            </motion.div>
          </div>
          <p className="text-2xl font-bold text-yellow-300 mt-6">MASTER BADGE EARNED!</p>
        </motion.div>

        {/* Navigation Footer */}
        <motion.div
          className="flex flex-col md:flex-row gap-4 items-center justify-center md:justify-between"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 3.2 }}
        >
          <Link href="/docs/kids/story-live-monitor">
            <motion.button
              className="bg-gray-600 hover:bg-gray-700 text-white font-bold py-4 px-8 rounded-xl shadow-lg flex items-center gap-3 transition-all"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <ChevronLeft className="h-6 w-6" />
              Back: Live Monitor
            </motion.button>
          </Link>

          <Link href="/docs/kids/">
            <motion.button
              className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white font-bold py-4 px-8 rounded-xl shadow-lg flex items-center gap-3 transition-all"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Sparkles className="h-6 w-6" />
              Explore All Adventures
            </motion.button>
          </Link>
        </motion.div>
      </div>
    </div>
  )
}
