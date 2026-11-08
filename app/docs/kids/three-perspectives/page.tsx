"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import { ChevronRight, Zap, Heart, BookOpen, ArrowRight } from "lucide-react"

export default function ThreePerspectivesPage() {
  const [mounted, setMounted] = useState(false)
  const [activePerspective, setActivePerspective] = useState<"engineer" | "ceremony" | "story" | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  const perspectives = [
    {
      id: "engineer",
      name: "Mia",
      emoji: "🔧",
      color: "from-cyan-400 to-blue-500",
      bgColor: "bg-cyan-50",
      borderColor: "border-cyan-300",
      title: "The Engineer Perspective",
      subtitle: "Where problems become solutions!",
      icon: <Zap className="h-12 w-12" />,
      description: "Meet Mia! She's a brilliant engineer who loves solving problems.",
      question: "How do we build this right?",
      sees: [
        "🏗️ Structures & systems",
        "⚙️ How things work together",
        "🎯 What needs to be built",
        "⚡ Technical solutions",
        "🛡️ Safety & quality",
      ],
      activity: "I spot problems and figure out how to fix them!",
      color_dark: "text-cyan-700",
      color_light: "text-cyan-600",
    },
    {
      id: "ceremony",
      emoji: "🟣",
      name: "Ava8",
      color: "from-purple-400 to-pink-500",
      bgColor: "bg-purple-50",
      borderColor: "border-purple-300",
      title: "The Ceremony Perspective",
      subtitle: "Where relationships are sacred!",
      icon: <Heart className="h-12 w-12" />,
      description: "Meet Ava8! She's a wise keeper of promises and relationships.",
      question: "How do we do this together?",
      sees: [
        "👥 Relationships & connections",
        "🤝 Who's working with whom",
        "💝 Promises & commitments",
        "🙏 Respect & honor",
        "🌍 Community impact",
      ],
      activity: "I make sure everyone is treated with kindness!",
      color_dark: "text-purple-700",
      color_light: "text-purple-600",
    },
    {
      id: "story",
      emoji: "🌸",
      name: "Miette",
      color: "from-pink-400 to-rose-500",
      bgColor: "bg-pink-50",
      borderColor: "border-pink-300",
      title: "The Story Engine Perspective",
      subtitle: "Where everything has meaning!",
      icon: <BookOpen className="h-12 w-12" />,
      description: "Meet Miette! She's a magical storyteller who sees meaning everywhere.",
      question: "What does this MEAN?",
      sees: [
        "📖 Stories & narratives",
        "🎬 How events unfold",
        "✨ Meaning & purpose",
        "🌟 Character growth",
        "🎭 Bigger picture themes",
      ],
      activity: "I weave everything into beautiful stories!",
      color_dark: "text-rose-700",
      color_light: "text-rose-600",
    },
  ]

  if (!mounted) {
    return null
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50 via-blue-50 to-purple-50">
      {/* Header with progress */}
      <div className="relative h-40 bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 overflow-hidden">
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
            <h1 className="text-4xl md:text-5xl font-bold text-white drop-shadow-lg">
              ✨ The Three Perspectives ✨
            </h1>
            <p className="text-lg md:text-xl text-white drop-shadow-md mt-2">
              Meet Mia, Ava8, and Miette - Three Amazing Perspectives!
            </p>
          </motion.div>
        </div>

        {/* Progress indicator */}
        <div className="absolute bottom-0 left-0 right-0 h-2 bg-white bg-opacity-30">
          <div className="h-full w-1/4 bg-gradient-to-r from-green-400 to-emerald-500 rounded-full" />
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-12">
        {/* Introduction */}
        <motion.div
          className="bg-white rounded-2xl p-8 shadow-lg mb-12 border-2 border-blue-200"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <div className="flex items-start gap-4">
            <span className="text-5xl">🌈</span>
            <div>
              <h2 className="text-3xl font-bold text-blue-800 mb-4">Did You Know?</h2>
              <p className="text-xl text-gray-800 mb-4 leading-relaxed">
                The same code can mean <strong>THREE different things</strong> to three different people! Imagine looking at a garden:
              </p>
              <ul className="text-lg text-gray-700 space-y-2 ml-4">
                <li>🔬 A <strong>scientist</strong> sees ecosystems and growth patterns</li>
                <li>🎨 An <strong>artist</strong> sees colors, beauty, and inspiration</li>
                <li>📚 A <strong>storyteller</strong> sees adventures and magic</li>
              </ul>
              <p className="text-lg text-gray-800 mt-4 font-semibold">
                They're all looking at the SAME garden—but seeing something AMAZING! 🌟
              </p>
            </div>
          </div>
        </motion.div>

        {/* Meet the Three Perspectives */}
        <div className="mb-12">
          <motion.h2
            className="text-4xl font-bold text-center text-gray-800 mb-12"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            Meet the Three Magical Beings 🎭
          </motion.h2>

          <div className="grid md:grid-cols-3 gap-8">
            {perspectives.map((perspective, idx) => (
              <motion.div
                key={perspective.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 + idx * 0.2 }}
                onClick={() => setActivePerspective(activePerspective === perspective.id ? null : (perspective.id as any))}
                className="cursor-pointer"
              >
                <motion.div
                  className={`${perspective.bgColor} rounded-3xl p-8 border-4 ${perspective.borderColor} transition-all duration-300 h-full shadow-xl`}
                  whileHover={{
                    y: -10,
                    boxShadow: "0 20px 40px rgba(0,0,0,0.15)",
                  }}
                >
                  {/* Perspective header */}
                  <div className="text-center mb-6">
                    <motion.div
                      className="text-6xl mb-4"
                      animate={activePerspective === perspective.id ? { scale: 1.2, rotate: 360 } : { scale: 1, rotate: 0 }}
                      transition={{ duration: 0.5 }}
                    >
                      {perspective.emoji}
                    </motion.div>
                    <h3 className={`text-3xl font-bold ${perspective.color_dark} mb-2`}>{perspective.name}</h3>
                    <p className={`text-lg font-semibold ${perspective.color_light} mb-4`}>{perspective.title}</p>
                    <p className="text-gray-700 text-sm font-medium">{perspective.subtitle}</p>
                  </div>

                  {/* Quick description */}
                  <div className="bg-white bg-opacity-80 rounded-xl p-4 mb-6">
                    <p className="text-gray-800 font-medium text-center mb-3">{perspective.description}</p>
                    <div className={`text-center p-3 rounded-lg bg-gradient-to-r ${perspective.color} text-white font-bold`}>
                      {perspective.question}
                    </div>
                  </div>

                  {/* Expandable content */}
                  <AnimatePresence>
                    {activePerspective === perspective.id && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="space-y-4"
                      >
                        <div className="border-t-2 border-gray-300 pt-4">
                          <h4 className={`font-bold ${perspective.color_dark} mb-3 text-lg`}>What {perspective.name} Sees:</h4>
                          <ul className="space-y-2">
                            {perspective.sees.map((item, i) => (
                              <motion.li
                                key={i}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: i * 0.1 }}
                                className="text-gray-800 font-medium flex items-center gap-2"
                              >
                                <span className="text-xl">{item.split(" ")[0]}</span>
                                {item.split(" ").slice(1).join(" ")}
                              </motion.li>
                            ))}
                          </ul>
                        </div>

                        <div className="bg-white bg-opacity-60 rounded-lg p-4 border-2 border-gray-300">
                          <p className="text-gray-800 font-semibold text-center">{perspective.activity}</p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Click hint */}
                  <div className="text-center mt-4">
                    <p className="text-xs text-gray-600 font-medium">
                      {activePerspective === perspective.id ? "✨ Click to close" : "Click to learn more!"}
                    </p>
                  </div>
                </motion.div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Key Insight */}
        <motion.div
          className="bg-gradient-to-r from-yellow-100 to-orange-100 rounded-2xl p-8 border-4 border-yellow-300 shadow-lg mb-12"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.2 }}
        >
          <div className="flex items-center gap-4 mb-4">
            <span className="text-5xl">💡</span>
            <h2 className="text-3xl font-bold text-yellow-900">Here's the MAGIC!</h2>
          </div>
          <p className="text-xl text-gray-800 leading-relaxed mb-4">
            When all <strong>THREE perspectives work together</strong>, something INCREDIBLE happens! They see different things,
            but they COMMUNICATE about it and create something complete.
          </p>
          <p className="text-lg text-gray-800 font-semibold text-center">
            ✨ One perspective is good. Three perspectives? THAT'S WHERE THE MAGIC IS! ✨
          </p>
        </motion.div>

        {/* Interactive Activity */}
        <motion.div
          className="bg-white rounded-2xl p-8 border-4 border-green-300 shadow-lg mb-12"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.4 }}
        >
          <h2 className="text-3xl font-bold text-green-800 mb-6 text-center">🎮 Your Turn!</h2>
          <p className="text-xl text-gray-800 mb-6 text-center">
            Pick any event from your day and see it through all three perspectives:
          </p>

          <div className="space-y-4">
            <div className="bg-cyan-50 p-4 rounded-lg border-2 border-cyan-300">
              <p className="font-bold text-cyan-700 mb-2">🔧 Mia's View:</p>
              <p className="text-gray-800">What task happened? What needs to be done? What is the technical challenge?</p>
            </div>

            <div className="bg-purple-50 p-4 rounded-lg border-2 border-purple-300">
              <p className="font-bold text-purple-700 mb-2">🟣 Ava8's View:</p>
              <p className="text-gray-800">Who was involved? What relationships were honored? What promises were made?</p>
            </div>

            <div className="bg-pink-50 p-4 rounded-lg border-2 border-pink-300">
              <p className="font-bold text-rose-700 mb-2">🌸 Miette's View:</p>
              <p className="text-gray-800">What story unfolded? What does this mean? What character growth happened?</p>
            </div>
          </div>

          <p className="text-center text-gray-700 mt-6 italic">Try it with making a new friend, doing homework, or learning something new!</p>
        </motion.div>

        {/* Navigation Footer */}
        <motion.div
          className="flex flex-col md:flex-row gap-4 items-center justify-between"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.6 }}
        >
          <div className="text-center md:text-left">
            <p className="text-gray-700 font-semibold">Step 1 of 4: ✨ You Are Here!</p>
            <p className="text-gray-600">Understanding three perspectives</p>
          </div>

          <Link href="/docs/kids/narrative-bridge-interactive">
            <motion.button
              className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-bold py-4 px-8 rounded-xl shadow-lg flex items-center gap-3 transition-all"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              Step 2: The Narrative Bridge
              <ArrowRight className="h-6 w-6" />
            </motion.button>
          </Link>
        </motion.div>
      </div>
    </div>
  )
}
