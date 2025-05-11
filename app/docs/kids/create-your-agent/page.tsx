"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Sparkles, Wand2, Share2 } from "lucide-react"

export default function CreateYourAgentPage() {
  const [agentName, setAgentName] = useState("")
  const [agentPower, setAgentPower] = useState("")
  const [agentColor, setAgentColor] = useState("#6366f1")
  const [agentEvents, setAgentEvents] = useState<string[]>([])
  const [showCertificate, setShowCertificate] = useState(false)

  const eventOptions = [
    { id: "push", label: "New Code (push)", description: "When someone adds new code" },
    { id: "issues", label: "Questions (issues)", description: "When someone asks a question" },
    { id: "pull_request", label: "Suggestions (pull request)", description: "When someone suggests changes" },
    { id: "star", label: "Stars (star)", description: "When someone likes your project" },
    { id: "fork", label: "Copies (fork)", description: "When someone copies your project" },
  ]

  const handleEventToggle = (eventId: string) => {
    if (agentEvents.includes(eventId)) {
      setAgentEvents(agentEvents.filter((id) => id !== eventId))
    } else {
      setAgentEvents([...agentEvents, eventId])
    }
  }

  const handleCreateAgent = () => {
    if (agentName && agentPower && agentEvents.length > 0) {
      setShowCertificate(true)
    }
  }

  const getAgentCommand = () => {
    if (!agentName) return ""

    const safeName = agentName.toLowerCase().replace(/\s+/g, "-")
    return `tushell register-agent ${safeName} --events ${agentEvents.join(",")}`
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-pink-50 to-purple-100 dark:from-gray-900 dark:to-purple-950 p-4 sm:p-8">
      <div className="max-w-4xl mx-auto">
        <header className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold text-pink-600 dark:text-pink-400 mb-4">
            Create Your Own Agent!
          </h1>
          <p className="text-xl text-gray-700 dark:text-gray-300">Design a magical robot friend with special powers</p>
        </header>

        {!showCertificate ? (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 border-2 border-pink-200 dark:border-pink-800">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <h2 className="text-2xl font-bold text-pink-700 dark:text-pink-300 mb-6 flex items-center">
                  <Wand2 className="h-6 w-6 mr-2" />
                  Agent Creator
                </h2>

                <div className="space-y-6">
                  <div>
                    <label className="block text-gray-700 dark:text-gray-300 font-medium mb-2">
                      What's your agent's name?
                    </label>
                    <input
                      type="text"
                      value={agentName}
                      onChange={(e) => setAgentName(e.target.value)}
                      placeholder="Bobbi the Bug Finder"
                      className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100"
                    />
                  </div>

                  <div>
                    <label className="block text-gray-700 dark:text-gray-300 font-medium mb-2">
                      What's your agent's special power?
                    </label>
                    <input
                      type="text"
                      value={agentPower}
                      onChange={(e) => setAgentPower(e.target.value)}
                      placeholder="Finding bugs in code"
                      className="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100"
                    />
                  </div>

                  <div>
                    <label className="block text-gray-700 dark:text-gray-300 font-medium mb-2">
                      What color is your agent?
                    </label>
                    <div className="flex items-center">
                      <input
                        type="color"
                        value={agentColor}
                        onChange={(e) => setAgentColor(e.target.value)}
                        className="w-12 h-12 rounded-lg border border-gray-300 dark:border-gray-700 mr-3"
                      />
                      <div className="w-10 h-10 rounded-full" style={{ backgroundColor: agentColor }}></div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-gray-700 dark:text-gray-300 font-medium mb-2">
                      What events should your agent listen for?
                    </label>
                    <div className="space-y-2">
                      {eventOptions.map((event) => (
                        <div
                          key={event.id}
                          className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                            agentEvents.includes(event.id)
                              ? "bg-pink-100 dark:bg-pink-900/30 border-pink-300 dark:border-pink-700"
                              : "bg-white dark:bg-gray-900 border-gray-300 dark:border-gray-700"
                          }`}
                          onClick={() => handleEventToggle(event.id)}
                        >
                          <div className="flex items-center">
                            <div
                              className={`w-4 h-4 rounded-full mr-2 ${
                                agentEvents.includes(event.id) ? "bg-pink-500" : "bg-gray-300 dark:bg-gray-700"
                              }`}
                            ></div>
                            <span className="font-medium text-gray-800 dark:text-gray-200">{event.label}</span>
                          </div>
                          <p className="text-sm text-gray-600 dark:text-gray-400 ml-6">{event.description}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <motion.button
                    className="w-full bg-gradient-to-r from-pink-500 to-purple-600 text-white py-3 rounded-lg font-bold text-lg flex items-center justify-center gap-2 disabled:opacity-50"
                    onClick={handleCreateAgent}
                    disabled={!agentName || !agentPower || agentEvents.length === 0}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <Sparkles className="h-5 w-5" />
                    Create My Agent!
                  </motion.button>
                </div>
              </div>

              <div>
                <h2 className="text-2xl font-bold text-purple-700 dark:text-purple-300 mb-6 flex items-center">
                  <Sparkles className="h-6 w-6 mr-2" />
                  Agent Preview
                </h2>

                <div className="bg-gradient-to-br from-indigo-50 to-purple-100 dark:from-gray-900 dark:to-purple-900/30 rounded-lg p-6 border-2 border-purple-200 dark:border-purple-800 h-[calc(100%-4rem)]">
                  {agentName ? (
                    <div className="h-full flex flex-col">
                      <div className="flex-1">
                        <div
                          className="w-20 h-20 rounded-full mx-auto mb-4 flex items-center justify-center"
                          style={{ backgroundColor: agentColor }}
                        >
                          <span className="text-2xl font-bold text-white">{agentName.charAt(0).toUpperCase()}</span>
                        </div>

                        <h3 className="text-xl font-bold text-center text-gray-800 dark:text-gray-200 mb-2">
                          {agentName}
                        </h3>

                        {agentPower && (
                          <div className="bg-white/70 dark:bg-gray-800/70 rounded-lg p-3 mb-4 text-center">
                            <p className="font-medium text-gray-800 dark:text-gray-200">Special Power: {agentPower}</p>
                          </div>
                        )}

                        {agentEvents.length > 0 && (
                          <div>
                            <p className="text-center font-medium text-gray-700 dark:text-gray-300 mb-2">
                              Listens for:
                            </p>
                            <div className="flex flex-wrap justify-center gap-2">
                              {agentEvents.map((eventId) => {
                                const event = eventOptions.find((e) => e.id === eventId)
                                return (
                                  <span
                                    key={eventId}
                                    className="px-3 py-1 rounded-full text-sm bg-white/70 dark:bg-gray-800/70 text-gray-800 dark:text-gray-200"
                                  >
                                    {event?.label}
                                  </span>
                                )
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      {agentName && agentEvents.length > 0 && (
                        <div className="mt-6">
                          <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Magic Command:</p>
                          <div className="bg-gray-800 text-gray-200 p-3 rounded-lg font-mono text-sm overflow-x-auto">
                            {getAgentCommand()}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="h-full flex items-center justify-center">
                      <p className="text-gray-500 dark:text-gray-400 text-center italic">
                        Fill out the form to see your agent preview here!
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <motion.div
            className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-8 border-4 border-gold-300 dark:border-gold-700"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
          >
            <div className="text-center mb-8">
              <h2 className="text-3xl font-bold text-purple-700 dark:text-purple-300 mb-2">Certificate of Creation</h2>
              <p className="text-gray-700 dark:text-gray-300">
                This certifies that a new magical agent has been created!
              </p>
            </div>

            <div className="flex justify-center mb-8">
              <div
                className="w-32 h-32 rounded-full flex items-center justify-center"
                style={{ backgroundColor: agentColor }}
              >
                <span className="text-4xl font-bold text-white">{agentName.charAt(0).toUpperCase()}</span>
              </div>
            </div>

            <div className="text-center mb-8">
              <h3 className="text-2xl font-bold text-gray-800 dark:text-gray-200 mb-2">{agentName}</h3>
              <p className="text-xl text-gray-700 dark:text-gray-300 mb-4">Special Power: {agentPower}</p>

              <div className="inline-block bg-purple-100 dark:bg-purple-900/30 px-4 py-2 rounded-lg">
                <p className="font-medium text-purple-800 dark:text-purple-300">
                  Listens for:{" "}
                  {agentEvents
                    .map((e) => {
                      const event = eventOptions.find((opt) => opt.id === e)
                      return event?.label
                    })
                    .join(", ")}
                </p>
              </div>
            </div>

            <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg mb-8">
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Magic Command:</p>
              <div className="bg-gray-800 text-gray-200 p-3 rounded-lg font-mono text-sm overflow-x-auto">
                {getAgentCommand()}
              </div>
            </div>

            <div className="flex justify-center gap-4">
              <motion.button
                className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg flex items-center gap-2"
                onClick={() => setShowCertificate(false)}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Wand2 className="h-5 w-5" />
                Create Another Agent
              </motion.button>

              <motion.button
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Share2 className="h-5 w-5" />
                Share Your Agent
              </motion.button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  )
}
