"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Play, RotateCcw, Zap, Copy } from "lucide-react"

interface SessionEvent {
  timestamp: number
  status: string
  icon: string
  description: string
}

export default function NewsessionuuidExplainedPage() {
  const [mounted, setMounted] = useState(false)
  const [isRunning, setIsRunning] = useState(false)
  const [timeline, setTimeline] = useState<SessionEvent[]>([])
  const [parentSessionId, setParentSessionId] = useState<string>("")
  const [childSessionId, setChildSessionId] = useState<string>("")
  const [inheritedContext, setInheritedContext] = useState<Record<string, any> | null>(null)

  useEffect(() => {
    setMounted(true)
    setParentSessionId(`session-${Math.random().toString(36).substring(2, 9)}`)
  }, [])

  const generateUUID = () => `session-${Math.random().toString(36).substring(2, 9)}`

  const startSimulation = async () => {
    if (isRunning) return

    setIsRunning(true)
    setTimeline([])
    setChildSessionId("")
    setInheritedContext(null)

    // Parent session is running
    setTimeline((prev) => [
      ...prev,
      {
        timestamp: Date.now(),
        status: "Parent Session Running",
        icon: "▶️",
        description: `Parent session ${parentSessionId} is active`,
      },
    ])

    await new Promise((resolve) => setTimeout(resolve, 1200))

    // Webhook fires
    setTimeline((prev) => [
      ...prev,
      {
        timestamp: Date.now(),
        status: "Webhook Triggered",
        icon: "🔔",
        description: "newsessionuuid webhook: Creating new session...",
      },
    ])

    await new Promise((resolve) => setTimeout(resolve, 1000))

    // Child session created
    const newChildId = generateUUID()
    setChildSessionId(newChildId)

    setTimeline((prev) => [
      ...prev,
      {
        timestamp: Date.now(),
        status: "Child Session Created",
        icon: "🎂",
        description: `New session created: ${newChildId}`,
      },
    ])

    await new Promise((resolve) => setTimeout(resolve, 1200))

    // A2A message sent
    setTimeline((prev) => [
      ...prev,
      {
        timestamp: Date.now(),
        status: "A2A Message Sent",
        icon: "📨",
        description: "Parent → Child: Sending context via A2A message broker...",
      },
    ])

    await new Promise((resolve) => setTimeout(resolve, 1000))

    // Message in Redis
    setTimeline((prev) => [
      ...prev,
      {
        timestamp: Date.now(),
        status: "Message Queued",
        icon: "📬",
        description: "Message stored in Redis queue for child session",
      },
    ])

    await new Promise((resolve) => setTimeout(resolve, 1200))

    // Child receives
    setTimeline((prev) => [
      ...prev,
      {
        timestamp: Date.now(),
        status: "Child Receives Context",
        icon: "📥",
        description: "Child session retrieves inherited context from A2A queue",
      },
    ])

    // Set inherited context
    const context = {
      parent_session_id: parentSessionId,
      trace_id: `trace-${Math.random().toString(36).substring(2, 9)}`,
      inherited_work: {
        task: "Analyze GitHub issue #123",
        progress: "Partially complete",
        notes: "Need to check performance implications",
      },
      timestamp: new Date().toISOString(),
    }
    setInheritedContext(context)

    await new Promise((resolve) => setTimeout(resolve, 1200))

    // Child ready
    setTimeline((prev) => [
      ...prev,
      {
        timestamp: Date.now(),
        status: "Child Ready",
        icon: "✅",
        description: "Child session initialized with parent context. Ready to continue work!",
      },
    ])

    setIsRunning(false)
  }

  const reset = () => {
    setTimeline([])
    setChildSessionId("")
    setInheritedContext(null)
    setIsRunning(false)
  }

  if (!mounted) return null

  return (
    <div className="min-h-screen bg-gradient-to-b from-purple-50 to-indigo-100 dark:from-gray-900 dark:to-indigo-950 p-4 sm:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <header className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold text-purple-600 dark:text-purple-400 mb-4">
            Session Inheritance with A2A 👨‍👦
          </h1>
          <p className="text-xl text-gray-700 dark:text-gray-300">
            Watch how new sessions inherit context from their parents via A2A message passing!
          </p>
        </header>

        {/* Main Visualization */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-8 mb-8 border-2 border-purple-300 dark:border-purple-700">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
            {/* Parent Session */}
            <motion.div
              className="border-2 border-indigo-300 dark:border-indigo-700 rounded-lg p-6 bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-indigo-900/30 dark:to-blue-900/30"
              animate={isRunning ? { boxShadow: "0 0 20px rgb(99, 102, 241)" } : {}}
              transition={{ duration: 0.5 }}
            >
              <div className="flex items-center gap-3 mb-4">
                <span className="text-4xl">👨</span>
                <div>
                  <h2 className="text-2xl font-bold text-indigo-700 dark:text-indigo-300">Parent Session</h2>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Running, doing work</p>
                </div>
              </div>

              <div className="bg-white dark:bg-gray-900 rounded p-4 font-mono text-xs mb-4 max-h-32 overflow-auto">
                <p className="text-gray-600 dark:text-gray-400">Session ID:</p>
                <p className="text-indigo-600 dark:text-indigo-400 font-bold break-all">{parentSessionId}</p>
                <p className="text-gray-600 dark:text-gray-400 mt-2">Status:</p>
                <motion.p
                  className="text-green-600 dark:text-green-400 font-bold"
                  animate={isRunning ? { opacity: [1, 0.5, 1] } : {}}
                  transition={{ duration: 1, repeat: Infinity }}
                >
                  🟢 Active
                </motion.p>
              </div>

              <div className="text-sm text-gray-700 dark:text-gray-300 p-3 bg-blue-100 dark:bg-blue-900/30 rounded">
                <p className="font-bold mb-2">📝 Current Work:</p>
                <ul className="space-y-1 text-xs">
                  <li>✓ Analyzed GitHub issue #123</li>
                  <li>○ Writing response comment</li>
                  <li>○ Creating follow-up tasks</li>
                </ul>
              </div>
            </motion.div>

            {/* Child Session (appears on demand) */}
            <AnimatePresence>
              {childSessionId ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="border-2 border-rose-300 dark:border-rose-700 rounded-lg p-6 bg-gradient-to-br from-rose-50 to-pink-50 dark:from-rose-900/30 dark:to-pink-900/30"
                >
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-4xl">👶</span>
                    <div>
                      <h2 className="text-2xl font-bold text-rose-700 dark:text-rose-300">Child Session</h2>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Just created</p>
                    </div>
                  </div>

                  <div className="bg-white dark:bg-gray-900 rounded p-4 font-mono text-xs mb-4 max-h-32 overflow-auto">
                    <p className="text-gray-600 dark:text-gray-400">Session ID:</p>
                    <p className="text-rose-600 dark:text-rose-400 font-bold break-all">{childSessionId}</p>
                    <p className="text-gray-600 dark:text-gray-400 mt-2">Parent:</p>
                    <p className="text-purple-600 dark:text-purple-400 font-bold text-xs break-all">{parentSessionId}</p>
                  </div>

                  <div className="text-sm text-gray-700 dark:text-gray-300 p-3 bg-pink-100 dark:bg-pink-900/30 rounded">
                    <p className="font-bold mb-2">🎁 Inherited Work:</p>
                    <ul className="space-y-1 text-xs">
                      <li>✓ GitHub issue #123 analysis</li>
                      <li>✓ Parent context loaded</li>
                      <li>○ Ready to continue...</li>
                    </ul>
                  </div>
                </motion.div>
              ) : (
                <div className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg p-6 flex items-center justify-center h-full">
                  <p className="text-gray-500 dark:text-gray-400 text-center">
                    Click "Create Child Session" to see a new session appear here →
                  </p>
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* Control Button */}
          <div className="flex gap-4 justify-center mb-8">
            <motion.button
              onClick={startSimulation}
              disabled={isRunning}
              whileHover={!isRunning ? { scale: 1.05 } : {}}
              whileTap={!isRunning ? { scale: 0.95 } : {}}
              className="px-8 py-4 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 disabled:from-gray-400 disabled:to-gray-400 text-white rounded-lg font-bold flex items-center gap-2 transition text-lg"
            >
              <Play className="h-6 w-6" />
              {isRunning ? "Creating..." : "Create Child Session"}
            </motion.button>
            {timeline.length > 0 && (
              <motion.button
                onClick={reset}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className="px-6 py-3 bg-gray-400 hover:bg-gray-500 text-white rounded-lg font-bold flex items-center gap-2 transition"
              >
                <RotateCcw className="h-5 w-5" />
                Reset
              </motion.button>
            )}
          </div>

          {/* A2A Message Bridge */}
          {childSessionId && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="border-t-2 border-purple-300 dark:border-purple-700 pt-8"
            >
              <h3 className="text-xl font-bold text-purple-700 dark:text-purple-300 mb-4 flex items-center gap-2">
                <Zap className="h-6 w-6" />
                A2A Message Bridge
              </h3>

              <div className="bg-gray-900 rounded-lg p-4 font-mono text-sm text-yellow-400 overflow-auto max-h-40">
                <p className="text-gray-500 mb-2">$ Redis message from {parentSessionId} to {childSessionId}</p>
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
                  <pre className="text-green-400">{`{
  "messageId": "msg-abc123",
  "from": "${parentSessionId.substring(0, 20)}...",
  "to": "${childSessionId.substring(0, 20)}...",
  "traceId": "trace-xyz789",
  "type": "session_inheritance",
  "payload": {
    "parent_session_id": "${parentSessionId}",
    "inherited_work": {...},
    "timestamp": "${new Date().toISOString()}"
  }
}`}</pre>
                </motion.div>
              </div>
            </motion.div>
          )}
        </div>

        {/* Timeline */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 mb-8 border-2 border-indigo-300 dark:border-indigo-700">
          <h3 className="text-2xl font-bold text-indigo-700 dark:text-indigo-300 mb-6">📋 Event Timeline</h3>

          <div className="relative">
            {/* Timeline line */}
            <div className="absolute left-8 top-0 bottom-0 w-1 bg-gradient-to-b from-purple-400 to-pink-400"></div>

            {/* Timeline events */}
            <div className="space-y-6 pl-24">
              {timeline.map((event, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="relative"
                >
                  {/* Timeline dot */}
                  <motion.div
                    className="absolute -left-20 top-1 w-8 h-8 bg-white dark:bg-gray-800 border-4 border-purple-500 rounded-full flex items-center justify-center text-lg"
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ delay: i * 0.1, duration: 0.5 }}
                  >
                    {event.icon}
                  </motion.div>

                  {/* Event content */}
                  <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg border-l-4 border-purple-400">
                    <p className="font-bold text-gray-900 dark:text-gray-100">{event.status}</p>
                    <p className="text-sm text-gray-700 dark:text-gray-300 mt-1">{event.description}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-500 mt-2">
                      {new Date(event.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>

            {timeline.length === 0 && (
              <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                <p>Click "Create Child Session" to start the timeline →</p>
              </div>
            )}
          </div>
        </div>

        {/* Inherited Context Details */}
        {inheritedContext && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-br from-pink-50 to-rose-50 dark:from-pink-900/30 dark:to-rose-900/30 rounded-lg shadow-xl p-6 border-2 border-pink-300 dark:border-pink-700 mb-8"
          >
            <h3 className="text-2xl font-bold text-pink-700 dark:text-pink-300 mb-4">🎁 Inherited Context</h3>
            <div className="bg-white dark:bg-gray-900 rounded-lg p-4 font-mono text-sm overflow-x-auto">
              <pre className="text-gray-800 dark:text-gray-200">{JSON.stringify(inheritedContext, null, 2)}</pre>
            </div>
            <button
              onClick={() => {
                navigator.clipboard.writeText(JSON.stringify(inheritedContext, null, 2))
              }}
              className="mt-4 px-4 py-2 bg-pink-500 hover:bg-pink-600 text-white rounded-lg font-bold flex items-center gap-2 transition w-full justify-center"
            >
              <Copy className="h-4 w-4" />
              Copy Context
            </button>
          </motion.div>
        )}

        {/* How It Works */}
        <div className="bg-gradient-to-r from-purple-100 to-indigo-100 dark:from-purple-900/30 dark:to-indigo-900/30 rounded-lg p-6 border-2 border-purple-300 dark:border-purple-700 mb-8">
          <h3 className="text-2xl font-bold text-purple-700 dark:text-purple-300 mb-4">🔍 How Session Inheritance Works</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <p className="font-bold text-purple-700 dark:text-purple-300 mb-2">🔔 The newsessionuuid Webhook</p>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                When a new Claude session is created, the newsessionuuid webhook fires. It has access to the parent session ID and context.
              </p>
            </div>
            <div>
              <p className="font-bold text-purple-700 dark:text-purple-300 mb-2">📨 A2A Message Broker</p>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                The webhook sends an A2A message to the new child session with inherited context, parent ID, and pending work.
              </p>
            </div>
            <div>
              <p className="font-bold text-purple-700 dark:text-purple-300 mb-2">📬 Redis Queue</p>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                Message stored in Redis with unique traceId. Child session retrieves from its queue when it initializes.
              </p>
            </div>
            <div>
              <p className="font-bold text-purple-700 dark:text-purple-300 mb-2">🎬 Story Continues</p>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                Child session knows its parent, the work in progress, and can continue the narrative from where parent left off.
              </p>
            </div>
          </div>
        </div>

        {/* Code Example */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 border-2 border-cyan-300 dark:border-cyan-700">
          <h3 className="text-2xl font-bold text-cyan-700 dark:text-cyan-300 mb-4">💻 Code: newsessionuuid Hook</h3>
          <div className="bg-gray-900 rounded-lg p-4 text-green-400 font-mono text-sm overflow-x-auto">
            <pre>{`// .github-hooks/newsessionuuid - triggered when new session created
const parentSessionId = process.env.PARENT_SESSION_ID
const childSessionId = process.env.SESSION_ID
const traceId = generateTraceId()

// Send inheritance message via A2A
await sendMessage(
  'newsessionuuid-handler',
  childSessionId,
  'session_inheritance',
  {
    parent_session_id: parentSessionId,
    trace_id: traceId,
    inherited_work: {
      task: 'Continue analysis from parent',
      progress: 'Inherited from parent session'
    },
    timestamp: new Date().toISOString()
  }
)

// Child session retrieves on startup:
const messages = await getMessages(childSessionId)
const inheritanceMsg = messages.find(m => m.type === 'session_inheritance')
const parentContext = inheritanceMsg.payload

// Now child can access parent's work!
console.log(\`Inherited from \${parentContext.parent_session_id}\`)
`}</pre>
          </div>
        </div>
      </div>
    </div>
  )
}
