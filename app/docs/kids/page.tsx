"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Flower2,
  Sprout,
  Leaf,
  Cloud,
  Sun,
  FlowerIcon as Butterfly,
  Bug,
  Bird,
  Rabbit,
  Sparkles,
  Volume2,
  Brain,
  ChevronRight,
  Smartphone,
} from "lucide-react"

export default function KidsGarden() {
  const [hoveredFlower, setHoveredFlower] = useState<string | null>(null)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const gardenItems = [
    {
      id: "tushell",
      title: "Tushell CLI",
      path: "/docs/kids/tushell-cli",
      icon: <Sprout className="h-10 w-10 text-green-600" />,
      description: "Meet your magical terminal friend!",
      color: "bg-gradient-to-br from-green-100 to-green-200",
      hoverColor: "hover:from-green-200 hover:to-green-300",
      borderColor: "border-green-300",
      shadowColor: "shadow-green-200/50",
      buttonColor: "bg-green-500 hover:bg-green-600 text-white",
      category: "beginner",
      emoji: "🌱",
      titleColor: "text-green-700",
      titleShadow: "drop-shadow-sm",
    },
    {
      id: "agent-workflow",
      title: "Agent Workflows",
      path: "/docs/kids/agent-workflow",
      icon: <Butterfly className="h-10 w-10 text-purple-600" />,
      description: "Meet your robot friends who help with tasks!",
      color: "bg-gradient-to-br from-purple-100 to-purple-200",
      hoverColor: "hover:from-purple-200 hover:to-purple-300",
      borderColor: "border-purple-300",
      shadowColor: "shadow-purple-200/50",
      buttonColor: "bg-purple-500 hover:bg-purple-600 text-white",
      category: "intermediate",
      emoji: "🤖",
      titleColor: "text-purple-700",
      titleShadow: "drop-shadow-sm",
    },
    {
      id: "agent-powers",
      title: "Agent Powers",
      path: "/docs/kids/agent-powers",
      icon: <Sparkles className="h-10 w-10 text-yellow-600" />,
      description: "Discover the magical abilities of your agents!",
      color: "bg-gradient-to-br from-yellow-100 to-yellow-200",
      hoverColor: "hover:from-yellow-200 hover:to-yellow-300",
      borderColor: "border-yellow-300",
      shadowColor: "shadow-yellow-200/50",
      buttonColor: "bg-yellow-500 hover:bg-yellow-600 text-white",
      category: "intermediate",
      emoji: "✨",
      titleColor: "text-yellow-800",
      titleShadow: "drop-shadow-sm",
    },
    {
      id: "agent-playground",
      title: "Agent Playground",
      path: "/docs/kids/agent-playground",
      icon: <Bird className="h-10 w-10 text-blue-600" />,
      description: "Play and experiment with your agents!",
      color: "bg-gradient-to-br from-blue-100 to-blue-200",
      hoverColor: "hover:from-blue-200 hover:to-blue-300",
      borderColor: "border-blue-300",
      shadowColor: "shadow-blue-200/50",
      buttonColor: "bg-blue-500 hover:bg-blue-600 text-white",
      category: "advanced",
      emoji: "🐦",
      titleColor: "text-blue-700",
      titleShadow: "drop-shadow-sm",
    },
    {
      id: "create-agent",
      title: "Create Your Agent",
      path: "/docs/kids/create-your-agent",
      icon: <Rabbit className="h-10 w-10 text-pink-600" />,
      description: "Design your own magical helper!",
      color: "bg-gradient-to-br from-pink-100 to-pink-200",
      hoverColor: "hover:from-pink-200 hover:to-pink-300",
      borderColor: "border-pink-300",
      shadowColor: "shadow-pink-200/50",
      buttonColor: "bg-pink-500 hover:bg-pink-600 text-white",
      category: "advanced",
      emoji: "🐰",
      titleColor: "text-pink-700",
      titleShadow: "drop-shadow-sm",
    },
    {
      id: "api-magic",
      title: "API Magic",
      path: "/docs/kids/api-magic",
      icon: <Bug className="h-10 w-10 text-red-600" />,
      description: "Learn about magical message bottles!",
      color: "bg-gradient-to-br from-red-100 to-red-200",
      hoverColor: "hover:from-red-200 hover:to-red-300",
      borderColor: "border-red-300",
      shadowColor: "shadow-red-200/50",
      buttonColor: "bg-red-500 hover:bg-red-600 text-white",
      category: "intermediate",
      emoji: "🪄",
      titleColor: "text-red-700",
      titleShadow: "drop-shadow-sm",
    },
    {
      id: "narrative-performance",
      title: "Story-to-Voice Magic",
      path: "/docs/kids/narrative-performance",
      icon: <Volume2 className="h-10 w-10 text-indigo-600" />,
      description: "Turn any story into amazing audio with AI voices!",
      color: "bg-gradient-to-br from-indigo-100 to-indigo-200",
      hoverColor: "hover:from-indigo-200 hover:to-indigo-300",
      borderColor: "border-indigo-300",
      shadowColor: "shadow-indigo-200/50",
      buttonColor: "bg-indigo-500 hover:bg-indigo-600 text-white",
      category: "beginner",
      emoji: "🎵",
      titleColor: "text-indigo-700",
      titleShadow: "drop-shadow-sm",
    },
    {
      id: "stc-bots",
      title: "STC Bots & Medicine Wheel",
      path: "/docs/kids/stc-bots",
      icon: <Flower2 className="h-10 w-10 text-amber-600" />,
      description: "Meet the bots that track goals, issues & mastery using the Medicine Wheel!",
      color: "bg-gradient-to-br from-amber-100 to-orange-200",
      hoverColor: "hover:from-amber-200 hover:to-orange-300",
      borderColor: "border-amber-300",
      shadowColor: "shadow-amber-200/50",
      buttonColor: "bg-amber-500 hover:bg-amber-600 text-white",
      category: "intermediate",
      emoji: "🧭",
      titleColor: "text-amber-800",
      titleShadow: "drop-shadow-sm",
    },
    {
      id: "cross-attention",
      title: "Cross-Attention Memory",
      path: "/docs/kids/cross-attention-narrative",
      icon: <Brain className="h-10 w-10 text-cyan-600" />,
      description: "See how stories remember themselves across scenes!",
      color: "bg-gradient-to-br from-cyan-100 to-indigo-200",
      hoverColor: "hover:from-cyan-200 hover:to-indigo-300",
      borderColor: "border-cyan-300",
      shadowColor: "shadow-cyan-200/50",
      buttonColor: "bg-cyan-500 hover:bg-cyan-600 text-white",
      category: "advanced",
      emoji: "🧠",
      titleColor: "text-cyan-700",
      titleShadow: "drop-shadow-sm",
    },
    {
      id: "mobile-payload",
      title: "Mobile Payload",
      path: "/docs/kids/mobile",
      icon: <Smartphone className="h-10 w-10 text-slate-600" />,
      description: "Work with agent handoff payloads on your phone!",
      color: "bg-gradient-to-br from-slate-100 to-blue-200",
      hoverColor: "hover:from-slate-200 hover:to-blue-300",
      borderColor: "border-slate-300",
      shadowColor: "shadow-slate-200/50",
      buttonColor: "bg-slate-500 hover:bg-slate-600 text-white",
      category: "advanced",
      emoji: "📱",
      titleColor: "text-slate-700",
      titleShadow: "drop-shadow-sm",
    },
  ]

  if (!mounted) {
    return null
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50 to-blue-50 p-4 md:p-6">
      {/* Header with animated elements */}
      <div className="relative h-48 mb-8 overflow-hidden rounded-2xl shadow-lg">
        <div className="absolute inset-0 bg-gradient-to-b from-sky-400 to-sky-200"></div>

        {/* Sun */}
        <motion.div
          className="absolute top-6 right-12"
          animate={{
            y: [0, 10, 0],
            opacity: [1, 0.8, 1],
            scale: [1, 1.05, 1],
          }}
          transition={{
            repeat: Number.POSITIVE_INFINITY,
            duration: 5,
            ease: "easeInOut",
          }}
        >
          <div className="relative">
            <Sun className="h-20 w-20 text-yellow-400 drop-shadow-lg" />
            <motion.div
              className="absolute inset-0"
              animate={{
                opacity: [0, 0.5, 0],
                scale: [1, 1.2, 1],
              }}
              transition={{
                repeat: Number.POSITIVE_INFINITY,
                duration: 3,
                ease: "easeInOut",
              }}
            >
              <Sun className="h-20 w-20 text-yellow-300 blur-sm" />
            </motion.div>
          </div>
        </motion.div>

        {/* Clouds */}
        <motion.div
          className="absolute top-10 left-10"
          animate={{ x: [0, 30, 0] }}
          transition={{
            repeat: Number.POSITIVE_INFINITY,
            duration: 20,
            ease: "easeInOut",
          }}
        >
          <Cloud className="h-14 w-14 text-white drop-shadow-md" />
        </motion.div>

        <motion.div
          className="absolute top-20 left-40"
          animate={{ x: [0, -40, 0] }}
          transition={{
            repeat: Number.POSITIVE_INFINITY,
            duration: 25,
            ease: "easeInOut",
          }}
        >
          <Cloud className="h-10 w-10 text-white drop-shadow-md" />
        </motion.div>

        {/* Butterflies */}
        <motion.div
          className="absolute top-16 left-1/4"
          animate={{
            y: [0, -15, 0],
            x: [0, 20, 0],
            rotate: [0, 5, 0, -5, 0],
          }}
          transition={{
            repeat: Number.POSITIVE_INFINITY,
            duration: 8,
            ease: "easeInOut",
          }}
        >
          <Butterfly className="h-8 w-8 text-pink-400 drop-shadow-md" />
        </motion.div>

        <motion.div
          className="absolute bottom-20 right-1/4"
          animate={{
            y: [0, -10, 0],
            x: [0, -15, 0],
            rotate: [0, -5, 0, 5, 0],
          }}
          transition={{
            repeat: Number.POSITIVE_INFINITY,
            duration: 6,
            ease: "easeInOut",
          }}
        >
          <Butterfly className="h-6 w-6 text-purple-400 drop-shadow-md" />
        </motion.div>

        {/* Ground */}
        <div className="absolute bottom-0 w-full h-16 bg-gradient-to-b from-green-400 to-green-500"></div>

        {/* Title */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="bg-white bg-opacity-80 px-8 py-4 rounded-2xl shadow-xl"
          >
            <h1 className="text-4xl md:text-5xl font-bold text-green-800 flex items-center justify-center gap-3">
              <span className="text-pink-500">🌸</span>
              Tushell Magic Garden
              <span className="text-green-600">🌿</span>
            </h1>
            <p className="text-lg md:text-xl text-green-700 mt-2 max-w-3xl mx-auto">
              Welcome to our magical garden where technology blooms into fun adventures!
            </p>
          </motion.div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto">
        {/* Tabs */}
        <Tabs defaultValue="all" className="mb-12">
          <TabsList className="grid w-full grid-cols-4 mb-8 p-1 bg-white bg-opacity-70 backdrop-blur-sm rounded-xl shadow-md">
            {[
              { value: "all", label: "All Flowers" },
              { value: "beginner", label: "Sprouts (Beginners)" },
              { value: "intermediate", label: "Blooms (Intermediate)" },
              { value: "advanced", label: "Trees (Advanced)" },
            ].map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-green-500 data-[state=active]:to-teal-500 data-[state=active]:text-white data-[state=active]:shadow-md transition-all duration-300 py-3 text-base font-medium rounded-lg"
              >
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="all" className="mt-0">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {gardenItems.map((item) => (
                <GardenCard
                  key={item.id}
                  item={item}
                  hoveredFlower={hoveredFlower}
                  setHoveredFlower={setHoveredFlower}
                />
              ))}
            </div>
          </TabsContent>

          {["beginner", "intermediate", "advanced"].map((category) => (
            <TabsContent key={category} value={category} className="mt-0">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {gardenItems
                  .filter((item) => item.category === category)
                  .map((item) => (
                    <GardenCard
                      key={item.id}
                      item={item}
                      hoveredFlower={hoveredFlower}
                      setHoveredFlower={setHoveredFlower}
                    />
                  ))}
              </div>
            </TabsContent>
          ))}
        </Tabs>

        {/* FEATURED: Three Perspectives Pathway */}
        <div className="bg-gradient-to-r from-cyan-100 via-purple-100 to-pink-100 rounded-2xl p-8 shadow-xl mb-8 border-4 border-cyan-300">
          <div className="flex flex-col lg:flex-row items-center gap-8">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-4">
                <div className="bg-gradient-to-r from-cyan-500 via-purple-500 to-pink-500 p-3 rounded-full shadow-lg">
                  <Sparkles className="h-8 w-8 text-white" />
                </div>
                <span className="text-4xl">🌈</span>
                <div className="bg-gradient-to-r from-yellow-500 to-orange-500 text-white px-4 py-2 rounded-full text-sm font-bold shadow-md">
                  ⭐ FEATURED PATHWAY! ⭐
                </div>
              </div>
              <h2 className="text-3xl font-bold bg-gradient-to-r from-cyan-700 via-purple-700 to-pink-700 bg-clip-text text-transparent mb-4">
                🌟 The Three Perspectives Journey! 🌟
              </h2>
              <p className="text-lg text-gray-800 mb-4 font-semibold">
                Did you know? The same code can mean THREE different things! 
              </p>
              <p className="text-lg text-gray-700 mb-6 leading-relaxed">
                Discover how <strong>Mia (🔧 Engineer)</strong>, <strong>Ava8 (🟣 Ceremony)</strong>, and <strong>Miette (🌸 Story)</strong> each see your code differently. Follow an interactive 4-step journey from discovering three perspectives to becoming a Three Perspective Master! This is where the REAL magic happens! ✨
              </p>
              <div className="flex flex-wrap gap-3 mb-6">
                <span className="bg-cyan-100 text-cyan-800 px-3 py-1 rounded-full text-sm font-medium">🔧 Engineering Vision</span>
                <span className="bg-purple-100 text-purple-800 px-3 py-1 rounded-full text-sm font-medium">🟣 Relational Wisdom</span>
                <span className="bg-pink-100 text-pink-800 px-3 py-1 rounded-full text-sm font-medium">🌸 Story Meaning</span>
                <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-medium">✨ Complete Understanding</span>
              </div>
              <Link href="/docs/kids/three-perspectives">
                <motion.button
                  className="bg-gradient-to-r from-cyan-600 via-purple-600 to-pink-600 hover:from-cyan-700 hover:via-purple-700 hover:to-pink-700 text-white font-bold py-4 px-8 rounded-xl shadow-lg flex items-center gap-3 transition-all duration-300"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Sparkles className="h-6 w-6" />
                  Start Your Three Perspective Adventure! 🚀
                  <ChevronRight className="h-5 w-5" />
                </motion.button>
              </Link>
            </div>
            
            <div className="flex-1 lg:flex-initial">
              <div className="relative">
                {/* Three Perspectives visualization */}
                <div className="bg-white p-6 rounded-2xl shadow-lg border border-gray-300">
                  <div className="text-center mb-4">
                    <h3 className="text-xl font-bold text-gray-800">Meet the Three!</h3>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-cyan-50 p-4 rounded-lg text-center border-2 border-cyan-300">
                      <span className="text-4xl block mb-1">🔧</span>
                      <span className="text-sm font-bold text-cyan-800">Mia</span>
                      <div className="text-xs text-gray-600 mt-1">Engineer</div>
                    </div>
                    <div className="bg-purple-50 p-4 rounded-lg text-center border-2 border-purple-300">
                      <span className="text-4xl block mb-1">🟣</span>
                      <span className="text-sm font-bold text-purple-800">Ava8</span>
                      <div className="text-xs text-gray-600 mt-1">Ceremony</div>
                    </div>
                    <div className="bg-pink-50 p-4 rounded-lg text-center border-2 border-pink-300">
                      <span className="text-4xl block mb-1">🌸</span>
                      <span className="text-sm font-bold text-pink-800">Miette</span>
                      <div className="text-xs text-gray-600 mt-1">Story</div>
                    </div>
                  </div>
                  
                  {/* Animated connection lines */}
                  <div className="mt-6 text-center">
                    <motion.div
                      className="flex items-center justify-center gap-2 mb-2"
                      animate={{ opacity: [0.5, 1, 0.5] }}
                      transition={{ repeat: Infinity, duration: 2 }}
                    >
                      <span className="text-lg">✨</span>
                      <span className="font-bold text-purple-600">They Work Together!</span>
                      <span className="text-lg">✨</span>
                    </motion.div>
                  </div>
                  
                  <div className="mt-4 pt-4 border-t-2 border-gray-300">
                    <p className="text-center text-sm font-semibold text-gray-700">
                      4 Interactive Steps to Mastery! 🎓
                    </p>
                    <div className="flex justify-between items-center mt-2 text-xs text-gray-600">
                      <span>1️⃣ Learn</span>
                      <span>2️⃣ Discover</span>
                      <span>3️⃣ Watch Live</span>
                      <span>4️⃣ Master!</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* NEW: Featured Audio Magic Section */}
        <div className="bg-gradient-to-r from-indigo-100 via-purple-100 to-pink-100 rounded-2xl p-8 shadow-xl mb-8 border border-indigo-200">
          <div className="flex flex-col lg:flex-row items-center gap-8">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-4">
                <div className="bg-indigo-500 p-3 rounded-full shadow-lg">
                  <Volume2 className="h-8 w-8 text-white" />
                </div>
                <span className="text-4xl">🎵</span>
                <div className="bg-gradient-to-r from-green-500 to-emerald-500 text-white px-4 py-2 rounded-full text-sm font-bold shadow-md">
                  ✨ NEW MAGIC! ✨
                </div>
              </div>
              <h2 className="text-3xl font-bold text-indigo-800 mb-4">
                Story-to-Voice Magic is Here! 🎪
              </h2>
              <p className="text-lg text-gray-700 mb-6 leading-relaxed">
                The most exciting new feature in our magical garden! Now you can turn <strong>any story</strong> into beautiful audio 
                with our AI voice friends. Meet Mia, Miette, ResoNova, and Seraphine - each with their own special way of telling stories!
              </p>
              <div className="flex flex-wrap gap-3 mb-6">
                <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium">🧠 For School Projects</span>
                <span className="bg-pink-100 text-pink-800 px-3 py-1 rounded-full text-sm font-medium">📚 For Bedtime Stories</span>
                <span className="bg-purple-100 text-purple-800 px-3 py-1 rounded-full text-sm font-medium">🎭 For Character Voices</span>
                <span className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-medium">🌍 For Language Learning</span>
              </div>
              <Link href="/docs/kids/narrative-performance">
                <motion.button
                  className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold py-4 px-8 rounded-xl shadow-lg flex items-center gap-3 transition-all duration-300"
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Volume2 className="h-6 w-6" />
                  Try Story-to-Voice Magic! ✨
                  <ChevronRight className="h-5 w-5" />
                </motion.button>
              </Link>
            </div>
            
            <div className="flex-1 lg:flex-initial">
              <div className="relative">
                {/* Animated audio wave visualization */}
                <div className="bg-white p-8 rounded-2xl shadow-lg border border-indigo-200">
                  <div className="text-center mb-4">
                    <h3 className="text-xl font-bold text-indigo-800">Voice Friends</h3>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-blue-50 p-3 rounded-lg text-center">
                      <span className="text-2xl block mb-1">👩‍🏫</span>
                      <span className="text-sm font-bold text-blue-800">Mia</span>
                      <div className="text-xs text-gray-600">Professional</div>
                    </div>
                    <div className="bg-pink-50 p-3 rounded-lg text-center">
                      <span className="text-2xl block mb-1">👩‍🎨</span>
                      <span className="text-sm font-bold text-pink-800">Miette</span>
                      <div className="text-xs text-gray-600">Storyteller</div>
                    </div>
                    <div className="bg-purple-50 p-3 rounded-lg text-center">
                      <span className="text-2xl block mb-1">🧙‍♂️</span>
                      <span className="text-sm font-bold text-purple-800">ResoNova</span>
                      <div className="text-xs text-gray-600">Wise Wizard</div>
                    </div>
                    <div className="bg-yellow-50 p-3 rounded-lg text-center">
                      <span className="text-2xl block mb-1">🧚‍♀️</span>
                      <span className="text-sm font-bold text-yellow-800">Seraphine</span>
                      <div className="text-xs text-gray-600">Magical Fairy</div>
                    </div>
                  </div>
                  
                  {/* Simple audio wave animation - fixed height container to prevent layout shift */}
                  <div className="mt-6 h-12 flex items-center justify-center gap-1">
                    {[...Array(8)].map((_, i) => (
                      <motion.div
                        key={i}
                        className="w-2 bg-indigo-400 rounded-full"
                        style={{ alignSelf: 'flex-end' }}
                        animate={{
                          height: [8, 16 + Math.random() * 20, 8],
                        }}
                        transition={{
                          repeat: Infinity,
                          duration: 0.8 + Math.random() * 0.4,
                          delay: i * 0.1,
                        }}
                      />
                    ))}
                  </div>
                  <div className="text-center text-xs text-gray-500 mt-3">🎧 "Once upon a time..."</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Mia and Miette sections */}
        <div className="bg-white bg-opacity-90 backdrop-blur-sm rounded-2xl p-6 shadow-xl mb-12">
          <div className="flex flex-col md:flex-row gap-8">
            <div className="flex-1 relative">
              <div className="absolute -top-12 -left-6 w-16 h-16 bg-green-100 rounded-full flex items-center justify-center shadow-md">
                <span className="text-3xl">🧠</span>
              </div>
              <div className="pt-6 pl-6">
                <h2 className="text-2xl font-bold text-green-800 mb-4">Mia's Learning Corner</h2>
                <p className="text-gray-800 mb-4 leading-relaxed">
                  Welcome to our technical garden! Each section is designed to help you understand complex computer
                  concepts in a simple way. Start with the sprouts if you're new, then explore the blooming flowers as
                  you learn more.
                </p>
                <p className="text-gray-800 leading-relaxed">
                  These pages use colorful examples and clear explanations to help you understand how computers, AI, and
                  agents work together. Don't worry if something seems complicated - just take your time and enjoy
                  learning at your own pace!
                </p>
              </div>
            </div>

            <div className="flex-1 relative">
              <div className="absolute -top-12 -left-6 w-16 h-16 bg-pink-100 rounded-full flex items-center justify-center shadow-md">
                <span className="text-3xl">🌸</span>
              </div>
              <div className="pt-6 pl-6">
                <h2 className="text-2xl font-bold text-pink-600 mb-4">Miette's Magical Stories</h2>
                <p className="text-gray-800 mb-4 leading-relaxed">
                  Hello, young explorers! Our magical garden is full of wonderful stories that make learning about
                  technology feel like an adventure! Each flower in our garden has a special story to tell.
                </p>
                <p className="text-gray-800 leading-relaxed">
                  I've filled these pages with magical metaphors and fun characters to help you understand how computers
                  work. You'll meet robot friends, discover magical message bottles, and learn how to create your own
                  digital magic! Which flower will you explore first?
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Ground with animated grass */}
      <div className="relative h-32 mt-12 overflow-hidden rounded-2xl shadow-lg">
        <div className="absolute inset-0 bg-gradient-to-b from-green-400 to-green-600"></div>

        {/* Animated grass blades */}
        <div className="absolute bottom-0 w-full flex justify-around">
          {[...Array(24)].map((_, i) => (
            <motion.div
              key={i}
              className={`w-4 h-${12 + (i % 4) * 2} bg-green-${500 - (i % 3) * 100} rounded-t-full origin-bottom`}
              animate={{
                rotateZ: [0, i % 2 === 0 ? 5 : -5, 0],
              }}
              transition={{
                repeat: Number.POSITIVE_INFINITY,
                duration: 2 + (i % 3),
                ease: "easeInOut",
                delay: i * 0.1,
              }}
            />
          ))}
        </div>

        {/* Flowers in the grass */}
        <div className="absolute bottom-0 w-full flex justify-around">
          {[...Array(6)].map((_, i) => (
            <motion.div
              key={i}
              className="absolute"
              style={{
                left: `${10 + i * 18}%`,
                bottom: "0px",
              }}
              animate={{
                y: [0, -3, 0],
              }}
              transition={{
                repeat: Number.POSITIVE_INFINITY,
                duration: 2 + (i % 2),
                ease: "easeInOut",
                delay: i * 0.2,
              }}
            >
              <div className="relative">
                <div className="w-1 h-16 bg-green-700" />
                <div className="absolute -top-4 -left-4 w-8 h-8">
                  <Flower2 className={`h-8 w-8 text-${["pink", "purple", "yellow", "red", "blue"][i % 5]}-400`} />
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  )
}

// Separate component for garden cards to improve readability
function GardenCard({
  item,
  hoveredFlower,
  setHoveredFlower,
}: {
  item: any
  hoveredFlower: string | null
  setHoveredFlower: (id: string | null) => void
}) {
  const isHovered = hoveredFlower === item.id

  return (
    <Link href={item.path}>
      <motion.div
        className={`group relative overflow-hidden rounded-2xl border-2 ${item.borderColor} ${item.color} ${item.hoverColor} transition-all duration-300 h-full shadow-lg ${isHovered ? item.shadowColor : ""}`}
        onMouseEnter={() => setHoveredFlower(item.id)}
        onMouseLeave={() => setHoveredFlower(null)}
        whileHover={{
          y: -5,
          transition: { duration: 0.2 },
        }}
      >
        {/* Card decorations */}
        <div className="absolute top-0 right-0 w-24 h-24 overflow-hidden">
          <div
            className={`absolute transform rotate-45 translate-y-[-50%] translate-x-[50%] w-24 h-24 ${item.buttonColor.split(" ")[0]} opacity-20`}
          ></div>
        </div>

        {/* Animated elements when hovered */}
        <AnimatePresence>
          {isHovered && (
            <>
              <motion.div
                className="absolute -top-4 -right-4 z-10"
                initial={{ opacity: 0, scale: 0, rotate: -20 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 0, rotate: 20 }}
                transition={{ duration: 0.3 }}
              >
                <Butterfly className="h-10 w-10 text-purple-500 drop-shadow-md" />
              </motion.div>
              <motion.div
                className="absolute bottom-4 left-4 z-10"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={{ duration: 0.3 }}
              >
                <Leaf className="h-8 w-8 text-green-600 drop-shadow-sm" />
              </motion.div>
            </>
          )}
        </AnimatePresence>

        <div className="p-6">
          {/* Card header with icon and title */}
          <div className="mb-4">
            <div className="flex items-center mb-3">
              <motion.div
                className="bg-white rounded-full p-4 shadow-md mr-4 flex-shrink-0"
                animate={
                  isHovered
                    ? {
                        y: [0, -5, 0],
                        transition: { repeat: 1, duration: 0.5 },
                      }
                    : {}
                }
              >
                {item.icon}
              </motion.div>

              {/* Improved title styling */}
              <div className="flex items-center bg-white bg-opacity-80 px-3 py-1.5 rounded-lg shadow-sm">
                <span className="text-2xl mr-2">{item.emoji}</span>
                <h3 className={`text-2xl font-bold ${item.titleColor} drop-shadow-sm`}>{item.title}</h3>
              </div>
            </div>

            {/* Description in its own container for better readability */}
            <div className="bg-white bg-opacity-60 p-3 rounded-lg">
              <p className="text-gray-800 font-medium text-lg">{item.description}</p>
            </div>
          </div>

          {/* Card content */}
          <div className="mt-6 mb-4">
            <motion.div
              className="flex items-center bg-white bg-opacity-70 px-3 py-2 rounded-lg text-gray-800 font-medium"
              animate={isHovered ? { x: [0, 5, 0] } : {}}
              transition={{ duration: 0.5 }}
            >
              <span>Click to explore this magical place!</span>
              <ChevronRight className="ml-1 h-5 w-5" />
            </motion.div>
          </div>

          {/* Card footer with button */}
          <div className="mt-auto pt-4">
            <motion.button
              className={`w-full py-3 px-4 rounded-xl font-bold shadow-md transition-all ${item.buttonColor} flex items-center justify-center`}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.98 }}
            >
              <span>Visit Garden</span>
              <ChevronRight className="ml-2 h-5 w-5" />
            </motion.button>
          </div>
        </div>
      </motion.div>
    </Link>
  )
}
