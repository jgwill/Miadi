"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import { ChevronLeft, ChevronRight, Brain, Layers, Zap } from "lucide-react"

// Scene data representing the memory bank
const storyScenes = [
  {
    id: 1,
    title: "The Forest Meeting",
    characters: ["Mia", "Miette"],
    emotionalTone: "curious",
    act: 1 as const,
    summary: "Mia discovers a glowing terminal in the forest. Miette appears as a sparkle of light.",
    motifs: ["discovery", "light"],
    color: "from-emerald-400 to-teal-500",
  },
  {
    id: 2,
    title: "The Challenge Arrives",
    characters: ["Mia", "Ava8", "Miette"],
    emotionalTone: "tense",
    act: 2 as const,
    summary: "A broken bridge blocks the path. Ava8 suggests a ceremony to understand the bridge's story.",
    motifs: ["obstacles", "ceremony"],
    color: "from-amber-400 to-orange-500",
  },
  {
    id: 3,
    title: "Building Together",
    characters: ["Mia", "Ava8"],
    emotionalTone: "determined",
    act: 2 as const,
    summary: "Mia engineers a solution while Ava8 honors the old bridge materials. They work as one.",
    motifs: ["collaboration", "respect"],
    color: "from-blue-400 to-indigo-500",
  },
  {
    id: 4,
    title: "The Crossing",
    characters: ["Mia", "Ava8", "Miette"],
    emotionalTone: "triumphant",
    act: 3 as const,
    summary: "All three cross the new bridge. Miette narrates the journey as a story for future travelers.",
    motifs: ["completion", "legacy"],
    color: "from-pink-400 to-rose-500",
  },
]

// Lambda schedule visualization data
const lambdaSteps = [
  { step: 0, weight: 0.1, label: "Start Fresh", description: "Mostly follow the text prompt. Memory is light." },
  { step: 1, weight: 0.2, label: "First Echoes", description: "A whisper of prior scenes enters." },
  { step: 2, weight: 0.35, label: "Characters Form", description: "Prior characters start to feel familiar." },
  { step: 3, weight: 0.5, label: "Balanced", description: "Equal parts new text and old memory." },
  { step: 4, weight: 0.65, label: "Memory Grows", description: "Prior scenes carry more weight now." },
  { step: 5, weight: 0.8, label: "Deep Continuity", description: "The story spine guides the new scene." },
  { step: 6, weight: 0.9, label: "Full Echo", description: "Strong narrative consistency with all prior beats." },
]

// New prompt to test attention
const testPrompts = [
  {
    prompt: "Mia encounters a mysterious door in the forest",
    expectedTopScene: 0,
    explanation: "Scene 1 scores highest — Mia + forest + discovery motif all match!",
  },
  {
    prompt: "A ceremony to honor old structures before building new ones",
    expectedTopScene: 2,
    explanation: "Scene 3 wins — ceremony + building + Ava8's presence align perfectly.",
  },
  {
    prompt: "Miette tells the story of a triumphant crossing",
    expectedTopScene: 3,
    explanation: "Scene 4 is the match — Miette + triumphant + crossing are all present.",
  },
]

export default function CrossAttentionNarrative() {
  const [mounted, setMounted] = useState(false)
  const [activeSection, setActiveSection] = useState(0)
  const [lambdaStep, setLambdaStep] = useState(0)
  const [selectedPrompt, setSelectedPrompt] = useState(0)
  const [showAttention, setShowAttention] = useState(false)
  const [highlightedScene, setHighlightedScene] = useState<number | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) return null

  const sections = [
    { title: "The Memory Bank", icon: "🧠" },
    { title: "The λ Schedule", icon: "📊" },
    { title: "Cross-Attention in Action", icon: "⚡" },
    { title: "Three Universes See It", icon: "🌍" },
  ]

  const currentLambda = lambdaSteps[lambdaStep]

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-900 text-white p-4 md:p-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-8"
      >
        <div className="flex items-center justify-center gap-3 mb-2">
          <Brain className="h-8 w-8 text-cyan-400" />
          <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-cyan-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            Cross-Attention Narrative Memory
          </h1>
          <Layers className="h-8 w-8 text-purple-400" />
        </div>
        <p className="text-slate-400 text-lg">
          How stories remember themselves across scenes 🌟
        </p>
        <p className="text-slate-500 text-sm mt-1">
          Step {activeSection + 1} of {sections.length} • Learning Path: Advanced
        </p>
      </motion.div>

      {/* Section Navigation */}
      <div className="flex justify-center gap-2 mb-8 flex-wrap">
        {sections.map((section, idx) => (
          <button
            key={idx}
            onClick={() => setActiveSection(idx)}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
              activeSection === idx
                ? "bg-gradient-to-r from-cyan-500 to-purple-500 text-white shadow-lg shadow-purple-500/25"
                : "bg-slate-800 text-slate-400 hover:bg-slate-700"
            }`}
          >
            {section.icon} {section.title}
          </button>
        ))}
      </div>

      {/* Content Sections */}
      <AnimatePresence mode="wait">
        {/* Section 0: Memory Bank */}
        {activeSection === 0 && (
          <motion.div
            key="memory-bank"
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            className="max-w-4xl mx-auto"
          >
            <div className="bg-slate-800/60 rounded-2xl p-6 border border-slate-700 mb-6">
              <h2 className="text-2xl font-bold text-cyan-300 mb-4">🧠 The Memory Bank</h2>
              <p className="text-slate-300 mb-4">
                Imagine you are writing a story with many scenes. Each scene has characters,
                a mood, and important details. The <strong className="text-cyan-300">Memory Bank</strong> remembers
                all previous scenes so the next scene can stay consistent.
              </p>
              <p className="text-slate-400 text-sm mb-6">
                In the GRCA module, each scene is compressed into a single &quot;embedding&quot; — like a
                polaroid snapshot of the whole scene&apos;s meaning. Not the exact pixels, but
                the <em>essence</em>: who&apos;s there, what they feel, what matters.
              </p>
            </div>

            {/* Scene Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {storyScenes.map((scene, idx) => (
                <motion.div
                  key={scene.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.15 }}
                  tabIndex={0}
                  role="article"
                  aria-label={`Scene ${scene.id}: ${scene.title}`}
                  onMouseEnter={() => setHighlightedScene(idx)}
                  onMouseLeave={() => setHighlightedScene(null)}
                  onFocus={() => setHighlightedScene(idx)}
                  onBlur={() => setHighlightedScene(null)}
                  className={`rounded-xl p-4 border transition-all cursor-pointer ${
                    highlightedScene === idx
                      ? "border-cyan-400 shadow-lg shadow-cyan-500/20 scale-[1.02]"
                      : "border-slate-600 hover:border-slate-500"
                  } bg-slate-800/80`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${scene.color} flex items-center justify-center text-white font-bold text-sm shrink-0`}>
                      {scene.id}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-white">{scene.title}</h3>
                      <p className="text-sm text-slate-400 mt-1">{scene.summary}</p>
                      <div className="flex flex-wrap gap-1 mt-2">
                        {scene.characters.map(c => (
                          <span key={c} className="px-2 py-0.5 rounded-full text-xs bg-slate-700 text-slate-300">
                            {c}
                          </span>
                        ))}
                        <span className="px-2 py-0.5 rounded-full text-xs bg-purple-900/50 text-purple-300">
                          {scene.emotionalTone}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-xs bg-indigo-900/50 text-indigo-300">
                          Act {scene.act}
                        </span>
                      </div>
                      <div className="flex gap-1 mt-2">
                        {scene.motifs.map(m => (
                          <span key={m} className="text-xs text-yellow-400">#{m}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="mt-6 bg-slate-800/40 rounded-xl p-4 border border-slate-700">
              <p className="text-slate-300 text-sm">
                💡 <strong>Key Idea:</strong> Each card above is like a &quot;scene embedding&quot; — a
                snapshot of the whole scene&apos;s meaning. The Memory Bank holds all of them in order,
                forming the <strong className="text-cyan-300">story spine</strong>.
              </p>
            </div>
          </motion.div>
        )}

        {/* Section 1: Lambda Schedule */}
        {activeSection === 1 && (
          <motion.div
            key="lambda-schedule"
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            className="max-w-4xl mx-auto"
          >
            <div className="bg-slate-800/60 rounded-2xl p-6 border border-slate-700 mb-6">
              <h2 className="text-2xl font-bold text-purple-300 mb-4">📊 The λ (Lambda) Schedule</h2>
              <p className="text-slate-300 mb-4">
                When generating a new scene, how much should it listen to the <strong className="text-cyan-300">text prompt</strong> vs.
                the <strong className="text-purple-300">memory bank</strong>? The lambda (λ) schedule controls this balance!
              </p>
              <p className="text-slate-400 text-sm">
                GRCA uses a <em>linearly increasing</em> schedule: early steps trust the text,
                later steps trust the accumulated memory. Like a writer who starts with a fresh idea
                but gradually lets established characters and themes guide the pen.
              </p>
            </div>

            {/* Lambda Slider */}
            <div className="bg-slate-800/80 rounded-2xl p-6 border border-slate-700">
              <div className="flex items-center justify-between mb-4">
                <button
                  onClick={() => setLambdaStep(Math.max(0, lambdaStep - 1))}
                  disabled={lambdaStep === 0}
                  aria-label="Previous step"
                  className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-30 transition-all"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <div className="text-center">
                  <div className="text-lg font-bold text-white">
                    Step {currentLambda.step}: {currentLambda.label}
                  </div>
                  <div className="text-sm text-slate-400">{currentLambda.description}</div>
                </div>
                <button
                  onClick={() => setLambdaStep(Math.min(lambdaSteps.length - 1, lambdaStep + 1))}
                  disabled={lambdaStep === lambdaSteps.length - 1}
                  aria-label="Next step"
                  className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-30 transition-all"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              {/* Visual Weight Bar */}
              <div className="mb-6">
                <div className="flex justify-between text-xs text-slate-500 mb-1">
                  <span>Text Prompt</span>
                  <span>Memory Bank</span>
                </div>
                <div className="h-8 bg-slate-700 rounded-full overflow-hidden flex">
                  <motion.div
                    className="bg-gradient-to-r from-cyan-500 to-cyan-400 flex items-center justify-center text-xs font-bold"
                    animate={{ width: `${(1 - currentLambda.weight) * 100}%` }}
                    transition={{ duration: 0.5, ease: "easeInOut" }}
                  >
                    {((1 - currentLambda.weight) * 100).toFixed(0)}%
                  </motion.div>
                  <motion.div
                    className="bg-gradient-to-r from-purple-500 to-purple-400 flex items-center justify-center text-xs font-bold"
                    animate={{ width: `${currentLambda.weight * 100}%` }}
                    transition={{ duration: 0.5, ease: "easeInOut" }}
                  >
                    {(currentLambda.weight * 100).toFixed(0)}%
                  </motion.div>
                </div>
                <div className="text-center mt-2">
                  <span className="text-lg font-mono text-yellow-300">
                    λ = {currentLambda.weight.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Step dots */}
              <div className="flex justify-between px-2">
                {lambdaSteps.map((step, idx) => (
                  <button
                    key={idx}
                    onClick={() => setLambdaStep(idx)}
                    aria-label={`Go to step ${idx}: ${step.label}`}
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs transition-all ${
                      idx === lambdaStep
                        ? "bg-yellow-400 text-slate-900 font-bold scale-125"
                        : idx < lambdaStep
                        ? "bg-purple-600 text-white"
                        : "bg-slate-600 text-slate-400"
                    }`}
                  >
                    {idx}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 bg-slate-800/40 rounded-xl p-4 border border-slate-700">
              <p className="text-slate-300 text-sm">
                💡 <strong>Why linear increase?</strong> Early in a story, each new scene should
                follow its own prompt closely. But as the story grows, you want later scenes to
                &quot;remember&quot; and build on what came before — like how a writer gradually settles
                character and setting identity as chapters unfold.
              </p>
            </div>
          </motion.div>
        )}

        {/* Section 2: Cross-Attention in Action */}
        {activeSection === 2 && (
          <motion.div
            key="cross-attention"
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            className="max-w-4xl mx-auto"
          >
            <div className="bg-slate-800/60 rounded-2xl p-6 border border-slate-700 mb-6">
              <h2 className="text-2xl font-bold text-pink-300 mb-4">⚡ Cross-Attention in Action</h2>
              <p className="text-slate-300 mb-4">
                When you write a new scene, the cross-attention mechanism asks:
                <strong className="text-pink-300"> &quot;Which prior scenes are most relevant to what I&apos;m writing now?&quot;</strong>
              </p>
              <p className="text-slate-400 text-sm">
                It checks for matching characters, similar moods, shared motifs, and word overlaps.
                The result: attention scores showing which memories matter most.
              </p>
            </div>

            {/* Prompt Selection */}
            <div className="bg-slate-800/80 rounded-2xl p-6 border border-slate-700 mb-4">
              <h3 className="text-lg font-semibold text-white mb-3">Choose a prompt to test:</h3>
              <div className="space-y-2">
                {testPrompts.map((tp, idx) => (
                  <button
                    key={idx}
                    onClick={() => { setSelectedPrompt(idx); setShowAttention(false); }}
                    className={`w-full text-left p-3 rounded-xl transition-all ${
                      selectedPrompt === idx
                        ? "bg-gradient-to-r from-pink-500/20 to-purple-500/20 border border-pink-500/40"
                        : "bg-slate-700/50 border border-slate-600 hover:bg-slate-700"
                    }`}
                  >
                    <span className="text-sm text-slate-300">&quot;{tp.prompt}&quot;</span>
                  </button>
                ))}
              </div>

              <button
                onClick={() => setShowAttention(true)}
                className="mt-4 w-full py-3 rounded-xl bg-gradient-to-r from-pink-500 to-purple-500 text-white font-semibold hover:opacity-90 transition-all flex items-center justify-center gap-2"
              >
                <Zap className="h-4 w-4" />
                Run Cross-Attention!
              </button>
            </div>

            {/* Attention Results */}
            <AnimatePresence>
              {showAttention && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="space-y-3"
                >
                  {storyScenes.map((scene, idx) => {
                    const isTop = idx === testPrompts[selectedPrompt].expectedTopScene
                    const score = isTop ? 0.45 : [0.25, 0.18, 0.12][idx % 3]
                    return (
                      <div
                        key={scene.id}
                        className={`rounded-xl p-4 border transition-all ${
                          isTop
                            ? "border-yellow-400 bg-yellow-400/10 shadow-lg shadow-yellow-500/10"
                            : "border-slate-600 bg-slate-800/60"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-semibold text-white">
                            {isTop && "⭐ "}{scene.title}
                          </span>
                          <span className={`font-mono text-sm ${isTop ? "text-yellow-300" : "text-slate-400"}`}>
                            score: {score.toFixed(2)}
                          </span>
                        </div>
                        <div className="h-3 bg-slate-700 rounded-full overflow-hidden">
                          <motion.div
                            className={`h-full rounded-full ${
                              isTop
                                ? "bg-gradient-to-r from-yellow-400 to-amber-500"
                                : "bg-gradient-to-r from-slate-500 to-slate-400"
                            }`}
                            initial={{ width: 0 }}
                            animate={{ width: `${score * 100}%` }}
                            transition={{ duration: 0.8, delay: idx * 0.15 }}
                          />
                        </div>
                        {isTop && (
                          <p className="text-sm text-yellow-200 mt-2">
                            ✨ {testPrompts[selectedPrompt].explanation}
                          </p>
                        )}
                      </div>
                    )
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* Section 3: Three Universes */}
        {activeSection === 3 && (
          <motion.div
            key="three-universes"
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -30 }}
            className="max-w-4xl mx-auto"
          >
            <div className="bg-slate-800/60 rounded-2xl p-6 border border-slate-700 mb-6">
              <h2 className="text-2xl font-bold text-green-300 mb-4">🌍 Three Universes See It Differently</h2>
              <p className="text-slate-300 mb-4">
                Every cross-attention result is interpreted through <strong>three lenses</strong>.
                The same attention pattern means different things to each universe!
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Engineer */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="rounded-2xl p-5 border border-cyan-500/30 bg-cyan-500/10"
              >
                <div className="text-center mb-3">
                  <span className="text-3xl">🔧</span>
                  <h3 className="text-lg font-bold text-cyan-300">Mia — Engineer</h3>
                </div>
                <p className="text-sm text-slate-300 mb-3">
                  &quot;λ=0.65 means we are in memory-primary mode. 3 reference scenes provide
                  structural context. The dependency graph is consistent.&quot;
                </p>
                <div className="space-y-1">
                  <div className="text-xs text-slate-400">Sees:</div>
                  <div className="text-xs text-cyan-300">• Data flow between scenes</div>
                  <div className="text-xs text-cyan-300">• Schedule diagnostics</div>
                  <div className="text-xs text-cyan-300">• Capacity metrics</div>
                </div>
              </motion.div>

              {/* Ceremony */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 }}
                className="rounded-2xl p-5 border border-purple-500/30 bg-purple-500/10"
              >
                <div className="text-center mb-3">
                  <span className="text-3xl">🟣</span>
                  <h3 className="text-lg font-bold text-purple-300">Ava8 — Ceremony</h3>
                </div>
                <p className="text-sm text-slate-300 mb-3">
                  &quot;Three relational threads are active. Mia and Ava8 have a strong bond
                  from Scene 3. K&apos;é connections are holding beautifully.&quot;
                </p>
                <div className="space-y-1">
                  <div className="text-xs text-slate-400">Sees:</div>
                  <div className="text-xs text-purple-300">• Relational threads between characters</div>
                  <div className="text-xs text-purple-300">• Emotional tone patterns</div>
                  <div className="text-xs text-purple-300">• K&apos;é (kinship) connections</div>
                </div>
              </motion.div>

              {/* Story Engine */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="rounded-2xl p-5 border border-pink-500/30 bg-pink-500/10"
              >
                <div className="text-center mb-3">
                  <span className="text-3xl">🌸</span>
                  <h3 className="text-lg font-bold text-pink-300">Miette — Story Engine</h3>
                </div>
                <p className="text-sm text-slate-300 mb-3">
                  &quot;Memory draws from 1 setup, 2 confrontation, 1 resolution scene.
                  Active motifs: discovery, ceremony. Building toward climax!&quot;
                </p>
                <div className="space-y-1">
                  <div className="text-xs text-slate-400">Sees:</div>
                  <div className="text-xs text-pink-300">• Arc distribution (setup/confrontation/resolution)</div>
                  <div className="text-xs text-pink-300">• Motif tracking across scenes</div>
                  <div className="text-xs text-pink-300">• Throughline weaving</div>
                </div>
              </motion.div>
            </div>

            <div className="mt-6 bg-slate-800/40 rounded-xl p-4 border border-slate-700">
              <p className="text-slate-300 text-sm">
                💡 <strong>The magic:</strong> The same attention scores tell different stories
                depending on who&apos;s looking. An engineer sees data flow. A ceremony keeper sees
                relational threads. A storyteller sees narrative arcs. All three together create
                a richer, more coherent story.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Navigation Footer */}
      <div className="max-w-4xl mx-auto mt-12 flex items-center justify-between">
        <Link
          href="/docs/kids/narrative-bridge-interactive"
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 transition-all"
        >
          <ChevronLeft className="h-4 w-4" />
          Narrative Bridge
        </Link>
        <Link
          href="/docs/kids"
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-purple-600 text-white hover:opacity-90 transition-all"
        >
          🌻 Back to Garden
        </Link>
        <Link
          href="/docs/kids/coherence-scoring"
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 transition-all"
        >
          Coherence Scoring
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  )
}
