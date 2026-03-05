"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Send, Database, CheckCircle, Copy, Play, RotateCcw } from "lucide-react"

interface Message {
  id: string
  from: string
  to: string
  status: "sending" | "queued" | "received" | "processing" | "complete"
  traceId: string
  timestamp: number
}

export default function A2AMessageFlowPage() {
  const [mounted, setMounted] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [queueSize, setQueueSize] = useState(0)
  const [selectedMessage, setSelectedMessage] = useState<string | null>(null)
  const [isRunning, setIsRunning] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const agents = [
    { id: "agent-a", name: "Agent A", color: "from-cyan-400 to-blue-500", emoji: "🔧" },
    { id: "agent-b", name: "Agent B", color: "from-pink-400 to-rose-500", emoji: "🌸" },
  ]

  const sendMessage = async () => {
    if (isRunning) return

    setIsRunning(true)
    const traceId = `trace-${Math.random().toString(36).substring(2, 9)}`
    const newMessage: Message = {
      id: `msg-${Date.now()}`,
      from: "Agent A",
      to: "Agent B",
      status: "sending",
      traceId,
      timestamp: Date.now(),
    }

    setMessages((prev) => [...prev, newMessage])
    setSelectedMessage(newMessage.id)

    // Simulate message journey
    await new Promise((resolve) => setTimeout(resolve, 800))
    setMessages((prev) =>
      prev.map((m) => (m.id === newMessage.id ? { ...m, status: "queued" } : m))
    )
    setQueueSize((prev) => prev + 1)

    await new Promise((resolve) => setTimeout(resolve, 1200))
    setMessages((prev) =>
      prev.map((m) => (m.id === newMessage.id ? { ...m, status: "received" } : m))
    )
    setQueueSize((prev) => Math.max(0, prev - 1))

    await new Promise((resolve) => setTimeout(resolve, 800))
    setMessages((prev) =>
      prev.map((m) => (m.id === newMessage.id ? { ...m, status: "processing" } : m))
    )

    await new Promise((resolve) => setTimeout(resolve, 1200))
    setMessages((prev) =>
      prev.map((m) => (m.id === newMessage.id ? { ...m, status: "complete" } : m))
    )

    setIsRunning(false)
  }

  const resetMessages = () => {
    setMessages([])
    setQueueSize(0)
    setSelectedMessage(null)
    setIsRunning(false)
  }

  const getStatusIcon = (status: Message["status"]) => {
    switch (status) {
      case "sending":
        return "📤"
      case "queued":
        return "📬"
      case "received":
        return "📥"
      case "processing":
        return "⚙️"
      case "complete":
        return "✅"
      default:
        return "❓"
    }
  }

  const getStatusColor = (status: Message["status"]) => {
    switch (status) {
      case "sending":
        return "bg-yellow-100 border-yellow-300 dark:bg-yellow-900/30 dark:border-yellow-700"
      case "queued":
        return "bg-blue-100 border-blue-300 dark:bg-blue-900/30 dark:border-blue-700"
      case "received":
        return "bg-purple-100 border-purple-300 dark:bg-purple-900/30 dark:border-purple-700"
      case "processing":
        return "bg-orange-100 border-orange-300 dark:bg-orange-900/30 dark:border-orange-700"
      case "complete":
        return "bg-green-100 border-green-300 dark:bg-green-900/30 dark:border-green-700"
    }
  }

  if (!mounted) return null

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-emerald-100 dark:from-gray-900 dark:to-emerald-950 p-4 sm:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <header className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold text-emerald-600 dark:text-emerald-400 mb-4">
            Agent-to-Agent Message Flow 📨
          </h1>
          <p className="text-xl text-gray-700 dark:text-gray-300">
            Watch how agents send messages through Redis and coordinate their work!
          </p>
        </header>

        {/* Main Visualization */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-8 mb-8 border-2 border-emerald-300 dark:border-emerald-700">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
            {/* Agent A */}
            <motion.div className="flex flex-col items-center">
              <motion.div
                className="w-24 h-24 rounded-lg bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-5xl shadow-lg mb-4 cursor-pointer"
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.95 }}
              >
                🔧
              </motion.div>
              <h2 className="text-2xl font-bold text-cyan-700 dark:text-cyan-300">Agent A</h2>
              <p className="text-gray-600 dark:text-gray-400 mt-2">Sender</p>
            </motion.div>

            {/* Message Flow Visualization */}
            <div className="flex flex-col items-center justify-center gap-4">
              <motion.button
                onClick={sendMessage}
                disabled={isRunning}
                whileHover={!isRunning ? { scale: 1.05 } : {}}
                whileTap={!isRunning ? { scale: 0.95 } : {}}
                className="px-6 py-3 bg-emerald-500 hover:bg-emerald-600 disabled:bg-gray-400 text-white rounded-lg font-bold flex items-center gap-2 transition"
              >
                <Send className="h-5 w-5" />
                {isRunning ? "Sending..." : "Send Message"}
              </motion.button>

              {/* Message Journey Timeline */}
              <div className="space-y-3 w-full">
                {["sending", "queued", "received", "processing", "complete"].map((status, i) => (
                  <motion.div
                    key={status}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className={`p-2 rounded text-center text-sm font-medium ${
                      messages.some((m) => m.status === status || ["complete"].includes(m.status))
                        ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                        : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400"
                    }`}
                  >
                    {status === "sending" && "📤 Sending"}
                    {status === "queued" && "📬 Queued in Redis"}
                    {status === "received" && "📥 Agent B Received"}
                    {status === "processing" && "⚙️ Processing"}
                    {status === "complete" && "✅ Complete"}
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Agent B */}
            <motion.div className="flex flex-col items-center">
              <motion.div
                className="w-24 h-24 rounded-lg bg-gradient-to-br from-pink-400 to-rose-500 flex items-center justify-center text-5xl shadow-lg mb-4"
                animate={
                  messages.some((m) => m.status === "received" || m.status === "processing" || m.status === "complete")
                    ? { scale: [1, 1.1, 1] }
                    : {}
                }
                transition={{ duration: 0.5 }}
              >
                🌸
              </motion.div>
              <h2 className="text-2xl font-bold text-rose-700 dark:text-rose-300">Agent B</h2>
              <p className="text-gray-600 dark:text-gray-400 mt-2">Receiver</p>
            </motion.div>
          </div>

          {/* Redis Queue Visualization */}
          <div className="border-t-2 border-gray-300 dark:border-gray-600 pt-8">
            <div className="flex items-center gap-3 mb-4">
              <Database className="h-6 w-6 text-amber-600 dark:text-amber-400" />
              <h3 className="text-2xl font-bold text-amber-700 dark:text-amber-300">Redis Queue</h3>
              <span className="ml-auto bg-amber-500 text-white px-3 py-1 rounded-full font-bold">
                {queueSize} messages
              </span>
            </div>

            <div className="bg-gray-900 rounded-lg p-4 font-mono text-sm text-green-400 min-h-16 overflow-auto">
              {messages.length === 0 ? (
                <p className="text-gray-500">$ redis-cli LRANGE agent:messages:agent-b:queue 0 -1</p>
              ) : (
                <div className="space-y-1">
                  <p className="text-gray-500">$ redis-cli LRANGE agent:messages:agent-b:queue 0 -1</p>
                  {messages.map((msg) => (
                    <p key={msg.id} className={msg.status === "queued" ? "text-yellow-400" : "text-green-400"}>
                      {msg.status === "queued" && "→ "} message-{msg.id.split("-")[1].substring(0, 4)}
                    </p>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Message Details */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Message List */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 border-2 border-blue-300 dark:border-blue-700">
            <h3 className="text-2xl font-bold text-blue-700 dark:text-blue-300 mb-4">📋 Message History</h3>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {messages.length === 0 ? (
                <p className="text-gray-500 dark:text-gray-400">Click "Send Message" to see messages appear here!</p>
              ) : (
                messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    onClick={() => setSelectedMessage(msg.id)}
                    className={`p-4 rounded-lg cursor-pointer border-2 transition ${
                      selectedMessage === msg.id
                        ? `${getStatusColor(msg.status)} border-2 border-emerald-500 dark:border-emerald-400`
                        : `${getStatusColor(msg.status)}`
                    }`}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-bold text-gray-800 dark:text-gray-100">
                          {getStatusIcon(msg.status)} {msg.from} → {msg.to}
                        </p>
                        <p className="text-sm text-gray-600 dark:text-gray-400 font-mono mt-1">
                          {msg.traceId}
                        </p>
                      </div>
                      <span className="text-xs bg-gray-300 dark:bg-gray-600 px-2 py-1 rounded font-mono">
                        {new Date(msg.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
            {messages.length > 0 && (
              <button
                onClick={resetMessages}
                className="mt-4 w-full px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg font-bold flex items-center justify-center gap-2 transition"
              >
                <RotateCcw className="h-4 w-4" />
                Clear All
              </button>
            )}
          </div>

          {/* Message Details */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 border-2 border-purple-300 dark:border-purple-700">
            <h3 className="text-2xl font-bold text-purple-700 dark:text-purple-300 mb-4">💾 Message Payload</h3>
            {selectedMessage ? (
              <div>
                {messages
                  .filter((m) => m.id === selectedMessage)
                  .map((msg) => (
                    <div key={msg.id} className="space-y-4">
                      <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-lg font-mono text-sm overflow-auto">
                        <pre>{JSON.stringify(
                          {
                            messageId: msg.id,
                            from: msg.from,
                            to: msg.to,
                            traceId: msg.traceId,
                            status: msg.status,
                            timestamp: new Date(msg.timestamp).toISOString(),
                            payload: {
                              type: "analysis",
                              data: "Issue analysis complete. High priority.",
                              confidence: 0.92,
                            },
                          },
                          null,
                          2
                        )}</pre>
                      </div>
                      <button
                        onClick={() => {
                          const json = JSON.stringify(
                            {
                              messageId: msg.id,
                              from: msg.from,
                              to: msg.to,
                              traceId: msg.traceId,
                              status: msg.status,
                            },
                            null,
                            2
                          )
                          navigator.clipboard.writeText(json)
                        }}
                        className="w-full px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white rounded-lg font-bold flex items-center justify-center gap-2 transition"
                      >
                        <Copy className="h-4 w-4" />
                        Copy JSON
                      </button>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="text-gray-500 dark:text-gray-400">Select a message to see its details!</p>
            )}
          </div>
        </div>

        {/* How It Works */}
        <div className="mt-8 bg-gradient-to-r from-emerald-100 to-blue-100 dark:from-emerald-900/30 dark:to-blue-900/30 rounded-lg p-6 border-2 border-emerald-300 dark:border-emerald-700">
          <h3 className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mb-4">🔍 How A2A Works</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="font-bold text-emerald-700 dark:text-emerald-300">1️⃣ Send</p>
              <p className="text-gray-700 dark:text-gray-300 mt-2">Agent A calls sendMessage() with the recipient and payload</p>
            </div>
            <div>
              <p className="font-bold text-emerald-700 dark:text-emerald-300">2️⃣ Store</p>
              <p className="text-gray-700 dark:text-gray-300 mt-2">Message stored in Redis with unique traceId</p>
            </div>
            <div>
              <p className="font-bold text-emerald-700 dark:text-emerald-300">3️⃣ Queue</p>
              <p className="text-gray-700 dark:text-gray-300 mt-2">Message ID added to recipient's queue</p>
            </div>
            <div>
              <p className="font-bold text-emerald-700 dark:text-emerald-300">4️⃣ Retrieve</p>
              <p className="text-gray-700 dark:text-gray-300 mt-2">Agent B gets messages from queue and processes</p>
            </div>
          </div>
        </div>

        {/* Code Example */}
        <div className="mt-8 bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 border-2 border-cyan-300 dark:border-cyan-700">
          <h3 className="text-2xl font-bold text-cyan-700 dark:text-cyan-300 mb-4">💻 Code Example</h3>
          <div className="bg-gray-900 rounded-lg p-4 text-green-400 font-mono text-sm overflow-x-auto">
            <pre>{`// Agent A sends message to Agent B
const message = await sendMessage(
  "agent-a",           // from
  "agent-b",           // to
  "analysis",          // type
  {
    issue_id: 123,
    analysis: "High priority security bug",
    confidence: 0.92
  }
)

// Agent B retrieves messages
const messages = await getMessages("agent-b")
messages.forEach(msg => {
  console.log(\`Got message from \${msg.from} with traceId: \${msg.traceId}\`)
  // Process the payload
})
`}</pre>
          </div>
        </div>
      </div>
    </div>
  )
}
