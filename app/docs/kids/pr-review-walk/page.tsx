"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import {
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Eye,
  MessageSquare,
  Check,
  Play,
  Pause,
  Watch,
  Footprints,
  Flame,
  Users,
} from "lucide-react"

// ── Data ──────────────────────────────────────────────────────────

const timelineSteps = [
  {
    id: "pr-opened",
    time: "14:00",
    title: "A Doorway Opens",
    emoji: "🚪",
    engineer: {
      label: "ENGINEER",
      emoji: "🔧",
      color: "from-cyan-500 to-blue-500",
      text: "A pull_request webhook arrives. The system validates the signature, runs ETL, and creates a review session in Redis with a 30-day TTL.",
    },
    ceremony: {
      label: "CEREMONY",
      emoji: "🟣",
      color: "from-purple-500 to-pink-500",
      text: "A fire is lit in the lodge. The code is brought in, the mats are laid out. An invitation goes to all who will sit in this circle of review.",
    },
    story: {
      label: "STORY",
      emoji: "🌸",
      color: "from-pink-500 to-rose-500",
      text: "Somewhere in a repository, a doorway has opened. A pull request has arrived, asking to be seen. The work announces itself to the world.",
    },
  },
  {
    id: "agent-prepares",
    time: "14:01",
    title: "Helpers Arrive Early",
    emoji: "🤖",
    engineer: {
      label: "ENGINEER",
      emoji: "🔧",
      color: "from-cyan-500 to-blue-500",
      text: "The terminal agent clones the PR branch, lists changed files, generates per-file summaries, and populates the Redis work queue with review items.",
    },
    ceremony: {
      label: "CEREMONY",
      emoji: "🟣",
      color: "from-purple-500 to-pink-500",
      text: "A friend arrives early to the gathering and helps set up the chairs. They walk through the space, making notes, gathering impressions—not judging yet.",
    },
    story: {
      label: "STORY",
      emoji: "🌸",
      color: "from-pink-500 to-rose-500",
      text: "Each changed file becomes a circle of light on the ground, waiting for attention. The helper lays out the space so the reviewer can simply listen.",
    },
  },
  {
    id: "watch-tap",
    time: "14:05",
    title: "The Watch Taps Your Wrist",
    emoji: "⌚",
    engineer: {
      label: "ENGINEER",
      emoji: "🔧",
      color: "from-cyan-500 to-blue-500",
      text: "GET /api/pr/{owner}/{repo}/{number}/next-item returns the first pending work item. The Apple Watch Shortcut speaks the summary aloud.",
    },
    ceremony: {
      label: "CEREMONY",
      emoji: "🟣",
      color: "from-purple-500 to-pink-500",
      text: "You do not sit down. You do not open a laptop. You keep walking. The work comes to meet you where you are—in your body, in your breath.",
    },
    story: {
      label: "STORY",
      emoji: "🌸",
      color: "from-pink-500 to-rose-500",
      text: "A voice reads to you: \"This file is about how we handle user sessions. What do you feel when you hear that?\" The world keeps sliding by—trees, light, snow.",
    },
  },
  {
    id: "speak-feedback",
    time: "14:06",
    title: "You Speak Into the Air",
    emoji: "🗣️",
    engineer: {
      label: "ENGINEER",
      emoji: "🔧",
      color: "from-cyan-500 to-blue-500",
      text: "POST /api/pr/{owner}/{repo}/{number}/feedback captures dictated text. The feedback is stored in Redis, linked to the file span, and a HUMAN_FEEDBACK_ADDED event is emitted.",
    },
    ceremony: {
      label: "CEREMONY",
      emoji: "🟣",
      color: "from-purple-500 to-pink-500",
      text: "Your words travel into a living space that has been prepared for them. Your feedback joins a cluster of impressions. That file now carries your voice within it.",
    },
    story: {
      label: "STORY",
      emoji: "🌸",
      color: "from-pink-500 to-rose-500",
      text: "\"I like the safety, but I wonder if we're logging too much. Let's name our intent: debugging or auditing?\" Your footprints become visible in the circle of light.",
    },
  },
  {
    id: "bots-join",
    time: "14:10",
    title: "Companions Join the Circle",
    emoji: "👥",
    engineer: {
      label: "ENGINEER",
      emoji: "🔧",
      color: "from-cyan-500 to-blue-500",
      text: "Bot reviewers are assigned via pull_request review_requested webhook. BOT_REVIEW_REQUESTED events trigger agent sessions. Each bot analyzes files through its persona.",
    },
    ceremony: {
      label: "CEREMONY",
      emoji: "🟣",
      color: "from-purple-500 to-pink-500",
      text: "Assigning a bot as reviewer is an invitation to a particular kind of attention. Each one steps into the space, finds its seat, and begins paying attention with its own way of seeing.",
    },
    story: {
      label: "STORY",
      emoji: "🌸",
      color: "from-pink-500 to-rose-500",
      text: "One cares about tests. Another about performance. Another listens for shifts in architecture. They leave marks in the sand: \"this might be brittle\", \"naming weakens the domain story\".",
    },
  },
  {
    id: "mention-response",
    time: "14:20",
    title: "Calling a Voice in the Circle",
    emoji: "📱",
    engineer: {
      label: "ENGINEER",
      emoji: "🔧",
      color: "from-cyan-500 to-blue-500",
      text: "@mention in a GitHub comment triggers issue_comment webhook. The system parses mentions, emits BOT_MENTION events, and the bot responds with cross-agent relational context.",
    },
    ceremony: {
      label: "CEREMONY",
      emoji: "🟣",
      color: "from-purple-500 to-pink-500",
      text: "You turn your head in the circle, looking at someone whose way of seeing you trust, and ask them to add their voice. They feel their name being spoken and turn their attention.",
    },
    story: {
      label: "STORY",
      emoji: "🌸",
      color: "from-pink-500 to-rose-500",
      text: "\"@ArchitectureFriend, given what @TestGuardian said, do you see a deeper pattern?\" The companion gathers what has been said and answers in its own style.",
    },
  },
  {
    id: "ceremony-closes",
    time: "14:35",
    title: "The Fire Is Gently Banked",
    emoji: "🔥",
    engineer: {
      label: "ENGINEER",
      emoji: "🔧",
      color: "from-cyan-500 to-blue-500",
      text: "POST /cycle-complete triggers REVIEW_CYCLE_COMPLETE. The agent synthesizes all feedback—human and bot—into a structured GitHub review with summary, risks, and suggestions.",
    },
    ceremony: {
      label: "CEREMONY",
      emoji: "🟣",
      color: "from-purple-500 to-pink-500",
      text: "The fire in the lodge is banked. The gathering is honored. The memory remains in the trace of events. Future pull requests can return to these memories.",
    },
    story: {
      label: "STORY",
      emoji: "🌸",
      color: "from-pink-500 to-rose-500",
      text: "The cloth is woven: a summary of what the PR is really doing, concerns linked to places in the code, a clear stance. Each companion adds its signature in accountability.",
    },
  },
]

const reviewDemo = [
  {
    file: "src/session-handler.ts",
    summary: "Tightens token validation and adds new logging for session lifecycle events.",
    prompt: "Is the logging here for debugging or for long-term auditing? Should that be explicit?",
  },
  {
    file: "src/notifications/endpoint.ts",
    summary: "New endpoint that decides what is important enough to interrupt people.",
    prompt: "How does this change how often we interrupt people? What patterns does it reinforce?",
  },
  {
    file: "tests/session.test.ts",
    summary: "Adds tests for the new validation path but doesn't cover failure modes.",
    prompt: "Your testing companion thinks these tests are too shallow. Would you like to hear why?",
  },
]

// ── Component ─────────────────────────────────────────────────────

export default function PRReviewWalkPage() {
  const [mounted, setMounted] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [demoFileIndex, setDemoFileIndex] = useState(0)
  const [showFeedback, setShowFeedback] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!isPlaying || !mounted) return
    const timer = setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= timelineSteps.length - 1) {
          setIsPlaying(false)
          return prev
        }
        return prev + 1
      })
    }, 4000)
    return () => clearInterval(timer)
  }, [isPlaying, mounted])

  const step = timelineSteps[stepIndex]
  const demoFile = reviewDemo[demoFileIndex]

  if (!mounted) return null

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-900">
      {/* ── Header ────────────────────────────────── */}
      <div className="relative h-44 bg-gradient-to-r from-slate-800 via-indigo-700 to-slate-800 border-b-4 border-teal-400 overflow-hidden">
        <motion.div
          className="absolute inset-0 opacity-10"
          animate={{ backgroundPosition: ["0% 0%", "100% 100%"] }}
          transition={{ repeat: Infinity, duration: 25, ease: "linear" }}
          style={{ backgroundImage: "radial-gradient(circle, rgba(94,234,212,0.3) 1px, transparent 1px)", backgroundSize: "30px 30px" }}
        />

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
            <div className="flex items-center justify-center gap-3 mb-2">
              <motion.div
                className="w-3 h-3 bg-teal-400 rounded-full"
                animate={{ scale: [1, 1.4, 1], opacity: [1, 0.4, 1] }}
                transition={{ repeat: Infinity, duration: 1.5 }}
              />
              <h1 className="text-3xl md:text-5xl font-bold text-teal-300 drop-shadow-lg">
                THE WALKING REVIEW
              </h1>
              <motion.div
                className="w-3 h-3 bg-teal-400 rounded-full"
                animate={{ scale: [1, 1.4, 1], opacity: [1, 0.4, 1] }}
                transition={{ repeat: Infinity, duration: 1.5, delay: 0.5 }}
              />
            </div>
            <p className="text-lg md:text-xl text-teal-200 drop-shadow-md mt-1">
              👣 How Code Reviews Happen While You Walk
            </p>
          </motion.div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-2 bg-white bg-opacity-20">
          <motion.div
            className="h-full bg-gradient-to-r from-teal-400 to-cyan-400 rounded-full"
            animate={{ width: `${((stepIndex + 1) / timelineSteps.length) * 100}%` }}
            transition={{ duration: 0.5 }}
          />
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-10">
        {/* ── Intro card ──────────────────────────── */}
        <motion.div
          className="bg-gradient-to-r from-indigo-900/60 to-purple-900/60 rounded-2xl p-6 md:p-8 border-2 border-indigo-400/40 mb-10"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <p className="text-indigo-200 text-lg leading-relaxed">
            Imagine reviewing code <span className="text-teal-300 font-semibold">while you walk</span>.
            No laptop. No desk. Just your watch, your voice, and a circle of companions—human and
            AI—each bringing their own way of seeing. This is how the <span className="text-pink-300 font-semibold">PR Reviewer Flow</span> works,
            seen through three perspectives at once.
          </p>
        </motion.div>

        {/* ── Timeline stepper ────────────────────── */}
        <motion.div
          className="bg-gradient-to-b from-slate-800 to-slate-900 rounded-2xl p-6 md:p-8 shadow-2xl border-2 border-teal-400/60 mb-10"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          {/* Controls */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <span className="text-4xl">{step.emoji}</span>
              <div>
                <motion.h2
                  key={step.id}
                  className="text-2xl font-bold text-teal-300"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                >
                  {step.title}
                </motion.h2>
                <p className="text-sm text-gray-400 font-mono">{step.time}</p>
              </div>
            </div>

            <div className="flex gap-2">
              <motion.button
                className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-gray-300"
                onClick={() => { setIsPlaying(false); setStepIndex(Math.max(0, stepIndex - 1)) }}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                aria-label="Previous step"
              >
                <ChevronLeft className="w-5 h-5" />
              </motion.button>
              <motion.button
                className={`px-4 py-2 rounded-lg font-bold text-sm ${
                  isPlaying
                    ? "bg-red-600 hover:bg-red-700 text-white"
                    : "bg-teal-600 hover:bg-teal-700 text-white"
                }`}
                onClick={() => setIsPlaying(!isPlaying)}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                {isPlaying ? <Pause className="w-4 h-4 inline mr-1" /> : <Play className="w-4 h-4 inline mr-1" />}
                {isPlaying ? "Pause" : "Play"}
              </motion.button>
              <motion.button
                className="p-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-gray-300"
                onClick={() => { setIsPlaying(false); setStepIndex(Math.min(timelineSteps.length - 1, stepIndex + 1)) }}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                aria-label="Next step"
              >
                <ChevronRight className="w-5 h-5" />
              </motion.button>
            </div>
          </div>

          {/* Three-universe cards */}
          <div className="grid md:grid-cols-3 gap-4">
            {[step.engineer, step.ceremony, step.story].map((universe, idx) => (
              <motion.div
                key={`${step.id}-${universe.label}`}
                className={`bg-gradient-to-br ${universe.color} rounded-xl p-5 text-white shadow-lg`}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 * idx, duration: 0.4 }}
              >
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-2xl">{universe.emoji}</span>
                  <p className="font-bold text-sm tracking-wide">{universe.label}</p>
                </div>
                <p className="text-sm leading-relaxed text-white/90">{universe.text}</p>
              </motion.div>
            ))}
          </div>

          {/* Step dots */}
          <div className="flex justify-center gap-2 mt-6">
            {timelineSteps.map((_, idx) => (
              <motion.button
                key={idx}
                className={`h-2.5 rounded-full transition-all ${
                  idx === stepIndex ? "bg-teal-400 w-7" : idx < stepIndex ? "bg-teal-600 w-2.5" : "bg-gray-600 w-2.5"
                }`}
                onClick={() => { setIsPlaying(false); setStepIndex(idx) }}
                whileHover={{ scale: 1.3 }}
              />
            ))}
          </div>
        </motion.div>

        {/* ── Interactive Review Demo ─────────────── */}
        <motion.div
          className="bg-gradient-to-b from-slate-800 to-slate-900 rounded-2xl p-6 md:p-8 border-2 border-purple-400/60 shadow-xl mb-10"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <h2 className="text-2xl font-bold text-purple-300 mb-2 flex items-center gap-2">
            <Watch className="w-6 h-6" /> Try the Watch Flow
          </h2>
          <p className="text-gray-400 text-sm mb-6">
            Step through files like you would on an Apple Watch. Tap to hear, speak to respond, move on.
          </p>

          <AnimatePresence mode="wait">
            <motion.div
              key={demoFileIndex}
              className="bg-slate-700/60 rounded-xl p-6 border border-slate-600"
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
              transition={{ duration: 0.3 }}
            >
              <div className="flex items-start gap-4 mb-4">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-teal-500 to-cyan-600 flex items-center justify-center flex-shrink-0">
                  <Eye className="w-6 h-6 text-white" />
                </div>
                <div>
                  <p className="text-teal-300 font-mono text-sm">{demoFile.file}</p>
                  <p className="text-gray-200 mt-1">{demoFile.summary}</p>
                </div>
              </div>

              <div className="bg-slate-800/80 rounded-lg p-4 border-l-4 border-pink-400 mb-4">
                <p className="text-pink-200 italic text-sm">💬 &quot;{demoFile.prompt}&quot;</p>
              </div>

              {showFeedback && (
                <motion.div
                  className="bg-gradient-to-r from-green-900/60 to-emerald-900/60 rounded-lg p-4 border border-green-500/40 mb-4"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                >
                  <p className="text-green-300 text-sm flex items-center gap-2">
                    <MessageSquare className="w-4 h-4" />
                    <span className="font-semibold">Your feedback recorded!</span>
                  </p>
                  <p className="text-green-200 text-sm mt-1 italic">
                    &quot;Looks good, but let&apos;s make the intent explicit in the docstring.&quot;
                  </p>
                </motion.div>
              )}

              <div className="flex gap-3 flex-wrap">
                {!showFeedback ? (
                  <motion.button
                    className="bg-pink-600 hover:bg-pink-700 text-white font-bold py-2 px-5 rounded-lg text-sm flex items-center gap-2"
                    onClick={() => setShowFeedback(true)}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <MessageSquare className="w-4 h-4" /> Dictate Feedback
                  </motion.button>
                ) : (
                  <motion.button
                    className="bg-teal-600 hover:bg-teal-700 text-white font-bold py-2 px-5 rounded-lg text-sm flex items-center gap-2"
                    onClick={() => {
                      setShowFeedback(false)
                      setDemoFileIndex((prev) => (prev + 1) % reviewDemo.length)
                    }}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <ArrowRight className="w-4 h-4" /> Next File
                  </motion.button>
                )}
              </div>
            </motion.div>
          </AnimatePresence>

          {/* File indicator dots */}
          <div className="flex justify-center gap-2 mt-5">
            {reviewDemo.map((_, idx) => (
              <div
                key={idx}
                className={`h-2 rounded-full transition-all ${
                  idx === demoFileIndex ? "bg-purple-400 w-6" : "bg-gray-600 w-2"
                }`}
              />
            ))}
          </div>
        </motion.div>

        {/* ── The Roles in the Circle ─────────────── */}
        <motion.div
          className="bg-gradient-to-r from-amber-900/50 to-orange-900/50 rounded-2xl p-6 md:p-8 border-2 border-amber-400/40 mb-10"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
        >
          <h2 className="text-2xl font-bold text-amber-300 mb-6 flex items-center gap-2">
            <Users className="w-6 h-6" /> Who Sits in the Circle?
          </h2>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                emoji: "👤",
                title: "You (the walker)",
                desc: "Dictate feedback while walking. Your words become part of the shared memory.",
                color: "border-teal-400/60 bg-teal-900/30",
              },
              {
                emoji: "🤖",
                title: "Bot Companions",
                desc: "Each has a different lens: tests, security, architecture. They leave marks in the sand.",
                color: "border-purple-400/60 bg-purple-900/30",
              },
              {
                emoji: "✍️",
                title: "Code Authors",
                desc: "Their intentions are layered into the changes. The review honors what they built.",
                color: "border-pink-400/60 bg-pink-900/30",
              },
              {
                emoji: "🌍",
                title: "Future Users",
                desc: "They will live with these decisions. The review considers their world.",
                color: "border-amber-400/60 bg-amber-900/30",
              },
            ].map((role, idx) => (
              <motion.div
                key={role.title}
                className={`rounded-xl p-4 border-2 ${role.color}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.9 + idx * 0.1 }}
              >
                <p className="text-3xl mb-2">{role.emoji}</p>
                <p className="text-white font-bold text-sm mb-1">{role.title}</p>
                <p className="text-gray-300 text-xs leading-relaxed">{role.desc}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* ── Key insight ─────────────────────────── */}
        <motion.div
          className="bg-gradient-to-r from-indigo-900 to-purple-900 rounded-2xl p-6 md:p-8 border-4 border-indigo-300/50 shadow-lg mb-10"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.0 }}
        >
          <h2 className="text-2xl font-bold text-indigo-300 mb-4 text-center flex items-center justify-center gap-2">
            <Flame className="w-6 h-6" /> What Makes This Different
          </h2>
          <div className="grid md:grid-cols-3 gap-6 text-center">
            <div>
              <p className="text-3xl mb-2">👣</p>
              <p className="text-indigo-200 font-bold mb-1">Walk, Don&apos;t Sit</p>
              <p className="text-indigo-300/80 text-sm">
                Reviews happen while you move. Your body is part of the process, not separate from it.
              </p>
            </div>
            <div>
              <p className="text-3xl mb-2">🔗</p>
              <p className="text-indigo-200 font-bold mb-1">Relational, Not Siloed</p>
              <p className="text-indigo-300/80 text-sm">
                Every voice—human or bot—sees what others said. Feedback joins a shared conversation, never floats alone.
              </p>
            </div>
            <div>
              <p className="text-3xl mb-2">🔥</p>
              <p className="text-indigo-200 font-bold mb-1">Ceremony, Not Checklist</p>
              <p className="text-indigo-300/80 text-sm">
                Every PR is a fire lit. Every review is a gathering honored. Memory carries forward to future reviews.
              </p>
            </div>
          </div>
        </motion.div>

        {/* ── API Quick Reference ─────────────────── */}
        <motion.div
          className="bg-slate-800/80 rounded-2xl p-6 md:p-8 border-2 border-slate-600 mb-10"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.1 }}
        >
          <h2 className="text-xl font-bold text-gray-300 mb-4">🛠️ Under the Hood</h2>
          <div className="grid md:grid-cols-2 gap-3">
            {[
              { method: "GET", path: "/next-item", desc: "Get next file to review", icon: <Eye className="w-4 h-4" /> },
              { method: "POST", path: "/feedback", desc: "Record your spoken words", icon: <MessageSquare className="w-4 h-4" /> },
              { method: "POST", path: "/item-complete", desc: "Move to next file", icon: <Check className="w-4 h-4" /> },
              { method: "POST", path: "/cycle-complete", desc: "Close the ceremony", icon: <Flame className="w-4 h-4" /> },
            ].map((api) => (
              <div key={api.path} className="flex items-center gap-3 bg-slate-700/50 rounded-lg p-3 border border-slate-600">
                <div className="text-teal-400">{api.icon}</div>
                <div>
                  <p className="text-xs font-mono">
                    <span className={api.method === "GET" ? "text-green-400" : "text-amber-400"}>{api.method}</span>{" "}
                    <span className="text-gray-400">/api/pr/{"{owner}/{repo}/{number}"}{api.path}</span>
                  </p>
                  <p className="text-gray-400 text-xs">{api.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* ── Navigation footer ───────────────────── */}
        <motion.div
          className="flex flex-col md:flex-row gap-4 items-center justify-between"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.3 }}
        >
          <Link href="/docs/kids">
            <motion.button
              className="bg-gray-600 hover:bg-gray-700 text-white font-bold py-4 px-8 rounded-xl shadow-lg flex items-center gap-3"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <ChevronLeft className="h-5 w-5" />
              Back to Garden
            </motion.button>
          </Link>

          <Link href="/docs/kids/story-live-monitor">
            <motion.button
              className="bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white font-bold py-4 px-8 rounded-xl shadow-lg flex items-center gap-3"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              Live Story Monitor
              <ArrowRight className="h-5 w-5" />
            </motion.button>
          </Link>
        </motion.div>
      </div>
    </div>
  )
}
