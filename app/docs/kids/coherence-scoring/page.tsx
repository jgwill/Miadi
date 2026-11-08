"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { Zap, Heart, BookOpen } from "lucide-react"

interface ScenarioVote {
  title: string
  description: string
  miaVote: number
  ava8Vote: number
  miettevVote: number
  leadPerspective: string
  explanation: string
}

export default function CoherenceScoringPage() {
  const [mounted, setMounted] = useState(false)
  const [miaVote, setMiaVote] = useState(85)
  const [ava8Vote, setAva8Vote] = useState(72)
  const [miettevVote, setMiettevVote] = useState(91)
  const [selectedScenario, setSelectedScenario] = useState<number | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  const scenarios: ScenarioVote[] = [
    {
      title: "Security Issue from Maintainer",
      description: "A project maintainer reports a critical security vulnerability",
      miaVote: 95,
      ava8Vote: 98,
      miettevVote: 100,
      leadPerspective: "Ceremony",
      explanation:
        "All three perspectives strongly agree. Mia sees: urgent technical threat. Ava8 sees: trustworthy reporter. Miette sees: climactic moment in the story.",
    },
    {
      title: "Feature Request from Spammer",
      description: "Unknown account requests random feature with spam links",
      miaVote: 15,
      ava8Vote: 8,
      miettevVote: 20,
      leadPerspective: "Engineer",
      explanation:
        "All three perspectives disagree strongly. Mia: low priority feature. Ava8: relationship red flag. Miette: this isn't part of our story.",
    },
    {
      title: "Beginner Contribution with Typo",
      description: "New contributor submits their first PR with a small typo",
      miaVote: 70,
      ava8Vote: 88,
      miettevVote: 82,
      leadPerspective: "Ceremony",
      explanation:
        "Mia: small technical change (70). Ava8: high confidence—first-time contributor deserves nurturing (88). Miette: new protagonist entering story (82). Ceremony leads because relationship matters.",
    },
    {
      title: "Code Refactoring from Active Dev",
      description: "Long-time contributor refactors codebase for performance",
      miaVote: 92,
      ava8Vote: 95,
      miettevVote: 88,
      leadPerspective: "Engineer",
      explanation:
        "All high but Engineer leads. Mia: solid technical decision (92). Ava8: trusted voice (95). Miette: evolution of system (88). Consensus, so Engineer executes.",
    },
    {
      title: "Controversial Design Proposal",
      description: "Senior dev proposes design change that solves problem but breaks some workflows",
      miaVote: 65,
      ava8Vote: 45,
      miettevVote: 78,
      leadPerspective: "Story",
      explanation:
        "Disagreement! Mia: technically sound (65). Ava8: concerns about impact on other users (45). Miette: this is the turning point in the narrative (78). Story perspective leads—need to understand what this change MEANS.",
    },
  ]

  const coherenceScore =
    Math.round(((miaVote + ava8Vote + miettevVote) / 3 / 100) * 100) / 100

  const getLeadPerspective = (): string => {
    const votes = [
      { name: "Engineer", score: miaVote },
      { name: "Ceremony", score: ava8Vote },
      { name: "Story", score: miettevVote },
    ]
    const sorted = [...votes].sort((a, b) => Math.abs(b.score - coherenceScore * 100) - Math.abs(a.score - coherenceScore * 100))
    return sorted[0].name
  }

  const getVoteAlignment = (): string => {
    const min = Math.min(miaVote, ava8Vote, miettevVote)
    const max = Math.max(miaVote, ava8Vote, miettevVote)
    const spread = max - min

    if (spread < 10) return "🎯 Perfect Alignment"
    if (spread < 25) return "✅ Strong Agreement"
    if (spread < 45) return "⚠️ Some Disagreement"
    return "⚡ Major Disagreement"
  }

  const applyScenario = (idx: number) => {
    const scenario = scenarios[idx]
    setMiaVote(scenario.miaVote)
    setAva8Vote(scenario.ava8Vote)
    setMiettevVote(scenario.miettevVote)
    setSelectedScenario(idx)
  }

  if (!mounted) return null

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 to-orange-100 dark:from-gray-900 dark:to-orange-950 p-4 sm:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <header className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold text-orange-600 dark:text-orange-400 mb-4">
            Coherence Scoring System 🎯
          </h1>
          <p className="text-xl text-gray-700 dark:text-gray-300">
            Watch how three perspectives vote on decisions and calculate their agreement!
          </p>
        </header>

        {/* Main Visualization */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-8 mb-8 border-2 border-orange-300 dark:border-orange-700">
          {/* Vote Sliders */}
          <div className="space-y-8 mb-12">
            {/* Mia Vote */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0 }}
            >
              <div className="flex items-center gap-4 mb-3">
                <div className="w-20 h-20 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-3xl">
                  🔧
                </div>
                <div className="flex-1">
                  <h3 className="text-2xl font-bold text-cyan-700 dark:text-cyan-300">Mia (Engineer)</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">How good is the technical solution?</p>
                </div>
                <div className="text-right">
                  <p className="text-4xl font-bold text-cyan-600 dark:text-cyan-400">{miaVote}</p>
                  <p className="text-xs text-gray-600 dark:text-gray-400">/ 100</p>
                </div>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={miaVote}
                onChange={(e) => {
                  setMiaVote(Number(e.target.value))
                  setSelectedScenario(null)
                }}
                className="w-full h-3 bg-cyan-200 dark:bg-cyan-900 rounded-lg appearance-none cursor-pointer accent-cyan-500"
              />
            </motion.div>

            {/* Ava8 Vote */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <div className="flex items-center gap-4 mb-3">
                <div className="w-20 h-20 rounded-lg bg-gradient-to-br from-purple-400 to-pink-500 flex items-center justify-center text-3xl">
                  🟣
                </div>
                <div className="flex-1">
                  <h3 className="text-2xl font-bold text-purple-700 dark:text-purple-300">Ava8 (Ceremony)</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Is this respectful to all involved?</p>
                </div>
                <div className="text-right">
                  <p className="text-4xl font-bold text-purple-600 dark:text-purple-400">{ava8Vote}</p>
                  <p className="text-xs text-gray-600 dark:text-gray-400">/ 100</p>
                </div>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={ava8Vote}
                onChange={(e) => {
                  setAva8Vote(Number(e.target.value))
                  setSelectedScenario(null)
                }}
                className="w-full h-3 bg-purple-200 dark:bg-purple-900 rounded-lg appearance-none cursor-pointer accent-purple-500"
              />
            </motion.div>

            {/* Miette Vote */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <div className="flex items-center gap-4 mb-3">
                <div className="w-20 h-20 rounded-lg bg-gradient-to-br from-pink-400 to-rose-500 flex items-center justify-center text-3xl">
                  🌸
                </div>
                <div className="flex-1">
                  <h3 className="text-2xl font-bold text-rose-700 dark:text-rose-300">Miette (Story)</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Does this fit our narrative?</p>
                </div>
                <div className="text-right">
                  <p className="text-4xl font-bold text-rose-600 dark:text-rose-400">{miettevVote}</p>
                  <p className="text-xs text-gray-600 dark:text-gray-400">/ 100</p>
                </div>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={miettevVote}
                onChange={(e) => {
                  setMiettevVote(Number(e.target.value))
                  setSelectedScenario(null)
                }}
                className="w-full h-3 bg-pink-200 dark:bg-pink-900 rounded-lg appearance-none cursor-pointer accent-pink-500"
              />
            </motion.div>
          </div>

          {/* Coherence Meter and Results */}
          <div className="border-t-2 border-gray-300 dark:border-gray-600 pt-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Coherence Meter */}
              <motion.div
                className="flex flex-col items-center justify-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <h3 className="text-2xl font-bold text-orange-700 dark:text-orange-300 mb-6">Coherence Score</h3>

                {/* Circular Meter */}
                <motion.div className="relative w-48 h-48 mb-8">
                  {/* Background circle */}
                  <svg className="absolute inset-0" viewBox="0 0 200 200">
                    <circle
                      cx="100"
                      cy="100"
                      r="90"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="8"
                      className="text-gray-300 dark:text-gray-600"
                    />
                    {/* Progress circle */}
                    <motion.circle
                      cx="100"
                      cy="100"
                      r="90"
                      fill="none"
                      stroke="url(#scoreGradient)"
                      strokeWidth="8"
                      strokeDasharray={`${coherenceScore * 565.48} 565.48`}
                      strokeLinecap="round"
                      transform="rotate(-90 100 100)"
                      animate={{
                        strokeDasharray: `${coherenceScore * 565.48} 565.48`,
                      }}
                      transition={{ duration: 0.5 }}
                    />
                    <defs>
                      <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="rgb(251, 146, 60)" />
                        <stop offset="100%" stopColor="rgb(239, 68, 68)" />
                      </linearGradient>
                    </defs>
                  </svg>

                  {/* Center text */}
                  <motion.div
                    className="absolute inset-0 flex flex-col items-center justify-center"
                    animate={{ scale: coherenceScore > 0.7 ? [1, 1.05, 1] : 1 }}
                    transition={{ duration: 0.5, repeat: Infinity }}
                  >
                    <p className="text-5xl font-bold text-orange-600 dark:text-orange-400">
                      {coherenceScore.toFixed(2)}
                    </p>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">/ 1.00</p>
                  </motion.div>
                </motion.div>

                {/* Score Interpretation */}
                <div className="text-center space-y-2">
                  <p className="text-lg font-bold text-gray-800 dark:text-gray-100">
                    {coherenceScore > 0.8 && "✅ Excellent Coherence"}
                    {coherenceScore > 0.6 && coherenceScore <= 0.8 && "👍 Good Alignment"}
                    {coherenceScore > 0.4 && coherenceScore <= 0.6 && "⚠️ Moderate Coherence"}
                    {coherenceScore > 0.2 && coherenceScore <= 0.4 && "🔴 Weak Agreement"}
                    {coherenceScore <= 0.2 && "⚡ Major Disagreement"}
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {getVoteAlignment()}
                  </p>
                </div>
              </motion.div>

              {/* Vote Summary and Lead Perspective */}
              <motion.div
                className="space-y-6"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
              >
                <div className="bg-gradient-to-br from-gray-100 to-gray-50 dark:from-gray-900 dark:to-gray-800 rounded-lg p-6">
                  <h4 className="text-xl font-bold text-gray-800 dark:text-gray-100 mb-4">Vote Summary</h4>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">🔧</span>
                        <span className="font-semibold text-gray-700 dark:text-gray-300">Mia (Engineer)</span>
                      </div>
                      <div className="flex gap-1">
                        {Array.from({ length: Math.round(miaVote / 10) }).map((_, i) => (
                          <motion.div
                            key={i}
                            className="w-2 h-6 bg-cyan-500 rounded"
                            initial={{ height: 0 }}
                            animate={{ height: 24 }}
                            transition={{ delay: i * 0.05 }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">🟣</span>
                        <span className="font-semibold text-gray-700 dark:text-gray-300">Ava8 (Ceremony)</span>
                      </div>
                      <div className="flex gap-1">
                        {Array.from({ length: Math.round(ava8Vote / 10) }).map((_, i) => (
                          <motion.div
                            key={i}
                            className="w-2 h-6 bg-purple-500 rounded"
                            initial={{ height: 0 }}
                            animate={{ height: 24 }}
                            transition={{ delay: i * 0.05 }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">🌸</span>
                        <span className="font-semibold text-gray-700 dark:text-gray-300">Miette (Story)</span>
                      </div>
                      <div className="flex gap-1">
                        {Array.from({ length: Math.round(miettevVote / 10) }).map((_, i) => (
                          <motion.div
                            key={i}
                            className="w-2 h-6 bg-pink-500 rounded"
                            initial={{ height: 0 }}
                            animate={{ height: 24 }}
                            transition={{ delay: i * 0.05 }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Lead Perspective Badge */}
                <motion.div
                  className="bg-gradient-to-r from-amber-100 to-orange-100 dark:from-amber-900/30 dark:to-orange-900/30 rounded-lg p-6 border-2 border-amber-300 dark:border-amber-700"
                  initial={{ scale: 0.95 }}
                  animate={{ scale: 1 }}
                >
                  <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">DECISION LEAD</p>
                  <p className="text-2xl font-bold text-amber-700 dark:text-amber-300">
                    {getLeadPerspective() === "Engineer" && "🔧 Engineer Perspective"}
                    {getLeadPerspective() === "Ceremony" && "🟣 Ceremony Perspective"}
                    {getLeadPerspective() === "Story" && "🌸 Story Perspective"}
                  </p>
                  <p className="text-xs text-gray-600 dark:text-gray-400 mt-2">
                    This perspective takes priority for decision-making
                  </p>
                </motion.div>
              </motion.div>
            </div>
          </div>
        </div>

        {/* Try Scenarios */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 mb-8 border-2 border-blue-300 dark:border-blue-700">
          <h3 className="text-2xl font-bold text-blue-700 dark:text-blue-300 mb-6">🎬 Try Scenarios</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {scenarios.map((scenario, idx) => (
              <motion.button
                key={idx}
                onClick={() => applyScenario(idx)}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={`p-4 rounded-lg border-2 text-left transition ${
                  selectedScenario === idx
                    ? "bg-blue-100 dark:bg-blue-900/30 border-blue-500 dark:border-blue-400"
                    : "bg-gray-50 dark:bg-gray-900 border-gray-300 dark:border-gray-600 hover:border-blue-300 dark:hover:border-blue-500"
                }`}
              >
                <p className="font-bold text-gray-900 dark:text-gray-100">{scenario.title}</p>
                <p className="text-xs text-gray-600 dark:text-gray-400 mt-2">{scenario.description}</p>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Selected Scenario Explanation */}
        {selectedScenario !== null && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-900/30 dark:to-purple-900/30 rounded-lg p-6 border-2 border-indigo-300 dark:border-indigo-700 mb-8"
          >
            <h3 className="text-2xl font-bold text-indigo-700 dark:text-indigo-300 mb-4">
              🎯 Scenario Analysis
            </h3>
            <p className="text-gray-700 dark:text-gray-300 mb-4 leading-relaxed">
              {scenarios[selectedScenario].explanation}
            </p>
            <div className="flex gap-4 mt-4">
              <div className="flex-1 bg-white dark:bg-gray-800 p-3 rounded text-center">
                <p className="text-sm font-bold text-gray-600 dark:text-gray-400">Lead Perspective</p>
                <p className="text-lg font-bold text-indigo-700 dark:text-indigo-300">
                  {scenarios[selectedScenario].leadPerspective}
                </p>
              </div>
              <div className="flex-1 bg-white dark:bg-gray-800 p-3 rounded text-center">
                <p className="text-sm font-bold text-gray-600 dark:text-gray-400">Coherence Score</p>
                <p className="text-lg font-bold text-indigo-700 dark:text-indigo-300">
                  {Math.round(
                    ((scenarios[selectedScenario].miaVote +
                      scenarios[selectedScenario].ava8Vote +
                      scenarios[selectedScenario].miettevVote) /
                      3 /
                      100) *
                      100
                  ) / 100}
                </p>
              </div>
            </div>
          </motion.div>
        )}

        {/* How It Works */}
        <div className="bg-gradient-to-r from-amber-100 to-orange-100 dark:from-amber-900/30 dark:to-orange-900/30 rounded-lg p-6 border-2 border-amber-300 dark:border-amber-700">
          <h3 className="text-2xl font-bold text-amber-700 dark:text-amber-300 mb-4">🔍 How Coherence Scoring Works</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
            <div>
              <p className="font-bold text-amber-700 dark:text-amber-300 mb-2">🧮 The Math</p>
              <p className="text-gray-700 dark:text-gray-300">
                Coherence = (Mia + Ava8 + Miette) ÷ 3 ÷ 100. Ranges from 0.0 (total disagreement) to 1.0 (perfect alignment).
              </p>
            </div>
            <div>
              <p className="font-bold text-amber-700 dark:text-amber-300 mb-2">⚖️ Lead Perspective</p>
              <p className="text-gray-700 dark:text-gray-300">
                Whichever perspective is highest/most confident takes decision priority. Changes based on agreement strength.
              </p>
            </div>
            <div>
              <p className="font-bold text-amber-700 dark:text-amber-300 mb-2">✅ Decisions</p>
              <p className="text-gray-700 dark:text-gray-300">
                High coherence = all three agree, execute fast. Low coherence = need dialogue between perspectives.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
