"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import Link from "next/link"
import { Sparkles, Github, Bell, Brain, Database, Users } from "lucide-react"

export default function AgentPowersPage() {
  const [activeAgent, setActiveAgent] = useState<string | null>(null)
  const [showSparkles, setShowSparkles] = useState(false)

  const agents = [
    {
      id: "listener",
      name: "Lila the Listener",
      power: "Register for specific GitHub events they care about",
      description:
        "Lila has magical ears that can hear only the sounds she wants to hear! She can listen for new code, questions, or any GitHub event!",
      icon: <Bell className="h-8 w-8 text-purple-500" />,
      color: "bg-purple-100 dark:bg-purple-900/30",
      borderColor: "border-purple-300 dark:border-purple-700",
      textColor: "text-purple-800 dark:text-purple-300",
      spell: "tushell register-agent lila --events push,issues",
    },
    {
      id: "discoverer",
      name: "Diego the Discoverer",
      power: "Discover new events as they happen",
      description:
        "Diego has a magical compass that points to new adventures! As soon as something happens on GitHub, he knows about it right away!",
      icon: <Github className="h-8 w-8 text-blue-500" />,
      color: "bg-blue-100 dark:bg-blue-900/30",
      borderColor: "border-blue-300 dark:border-blue-700",
      textColor: "text-blue-800 dark:text-blue-300",
      spell: "tushell check-agent-events diego",
    },
    {
      id: "thinker",
      name: "Tina the Thinker",
      power: "Process events according to their own logic",
      description:
        "Tina has a super-smart brain that can solve any puzzle! She looks at GitHub events and figures out exactly what to do with them!",
      icon: <Brain className="h-8 w-8 text-green-500" />,
      color: "bg-green-100 dark:bg-green-900/30",
      borderColor: "border-green-300 dark:border-green-700",
      textColor: "text-green-800 dark:text-green-300",
      spell: "tushell process-event tina --event-id github:webhook:12345",
    },
    {
      id: "keeper",
      name: "Kai the Keeper",
      power: "Store results for other agents to use",
      description:
        "Kai has a magical treasure chest where he keeps important things! After solving a problem, he stores the answer for other agents to find!",
      icon: <Database className="h-8 w-8 text-amber-500" />,
      color: "bg-amber-100 dark:bg-amber-900/30",
      borderColor: "border-amber-300 dark:border-amber-700",
      textColor: "text-amber-800 dark:text-amber-300",
      spell: 'tushell store-result kai --key "solution-12345" --value "The answer is 42!"',
    },
    {
      id: "teamleader",
      name: "Tara the Team Leader",
      power: "Create workflows that span multiple agents",
      description:
        "Tara knows how to get everyone working together! She creates magical plans that connect all the agents into one super-team!",
      icon: <Users className="h-8 w-8 text-rose-500" />,
      color: "bg-rose-100 dark:bg-rose-900/30",
      borderColor: "border-rose-300 dark:border-rose-700",
      textColor: "text-rose-800 dark:text-rose-300",
      spell: "tushell create-workflow team-mission-42 --agents lila,diego,tina,kai",
    },
  ]

  const handleAgentClick = (agentId: string) => {
    setActiveAgent(agentId === activeAgent ? null : agentId)
    setShowSparkles(true)
    setTimeout(() => setShowSparkles(false), 1500)
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50 to-indigo-100 dark:from-gray-900 dark:to-indigo-950 p-4 sm:p-8">
      <div className="max-w-4xl mx-auto">
        <header className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold text-indigo-600 dark:text-indigo-400 mb-4">
            The Magical Agent Academy
          </h1>
          <p className="text-xl text-gray-700 dark:text-gray-300">Where Robot Friends Learn Their Powers!</p>
        </header>

        <div className="relative mb-12">
          <div className="absolute -top-6 -left-6">
            {showSparkles && (
              <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                <Sparkles className="h-12 w-12 text-yellow-400" />
              </motion.div>
            )}
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 border-2 border-indigo-200 dark:border-indigo-800">
            <div className="flex items-center mb-4">
              <div className="bg-indigo-100 dark:bg-indigo-900/50 p-3 rounded-full mr-4">
                <Sparkles className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
              </div>
              <h2 className="text-2xl font-bold text-indigo-700 dark:text-indigo-300">What Your Agents Can Do Now</h2>
            </div>

            <p className="text-gray-700 dark:text-gray-300 mb-4">
              Welcome to the Magical Agent Academy! Here, you'll meet five special robot friends who each have amazing
              powers. Click on each agent to learn about their magical abilities!
            </p>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
              In the bigger robot system, these powers are called <strong>capabilities</strong>. You can see them in action on the
              <Link href="/agents" className="text-indigo-600 dark:text-indigo-400 underline">Agent Communication Garden</Link>.
              </p>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                Curious grown-ups can read the full list in{' '}
              <Link href="/agent-system/capabilities.md" className="text-indigo-600 dark:text-indigo-400 underline">
                  agent-system/capabilities.md
              </Link>.
              {' '}The grown-up data lives in <code>data/capabilities.json</code>.
              </p>
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                Every robot has a <strong>persona</strong> that describes how they act. You can see and change these personas in the Persona Monitor using the new
                <Link href="/api/personas" className="text-indigo-600 dark:text-indigo-400 underline ml-1">/api/personas</Link> endpoints.
              </p>

            <div className="bg-indigo-50 dark:bg-indigo-900/30 p-4 rounded-lg border border-indigo-200 dark:border-indigo-800">
              <p className="text-indigo-700 dark:text-indigo-300 italic">
                "In our magical world, robot friends work together to make amazing things happen. Each robot has a
                special power that helps them be part of the team!"
              </p>
              <p className="text-right text-indigo-600 dark:text-indigo-400 font-medium mt-2">
                — Miette, Emotional Explainer Sprite
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
          {agents.map((agent) => (
            <motion.div
              key={agent.id}
              className={`${agent.color} rounded-lg shadow-md p-6 border-2 ${agent.borderColor} cursor-pointer transition-all duration-300 ${activeAgent === agent.id ? "ring-4 ring-indigo-300 dark:ring-indigo-700" : ""}`}
              onClick={() => handleAgentClick(agent.id)}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.98 }}
            >
              <div className="flex items-center mb-4">
                <div className="bg-white dark:bg-gray-800 p-2 rounded-full mr-3">{agent.icon}</div>
                <h3 className={`text-xl font-bold ${agent.textColor}`}>{agent.name}</h3>
              </div>

              <p className="font-medium text-gray-800 dark:text-gray-200 mb-3">Power: {agent.power}</p>

              {activeAgent === agent.id && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <p className="text-gray-700 dark:text-gray-300 mb-4">{agent.description}</p>

                  <div className="bg-black/10 dark:bg-white/10 rounded p-3 font-mono text-sm overflow-x-auto">
                    <code>{agent.spell}</code>
                  </div>
                </motion.div>
              )}
            </motion.div>
          ))}
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 border-2 border-indigo-200 dark:border-indigo-800 mb-12">
          <h2 className="text-2xl font-bold text-indigo-700 dark:text-indigo-300 mb-4">
            The Magical Mailbox (GitHub Webhook)
          </h2>

          <div className="flex flex-col md:flex-row gap-6">
            <div className="flex-1">
              <p className="text-gray-700 dark:text-gray-300 mb-4">
                Imagine you have a special mailbox outside your house. GitHub knows where this mailbox is, and whenever
                something exciting happens (like new code or a question), GitHub sends a letter to your mailbox!
              </p>

              <ol className="list-decimal list-inside space-y-2 text-gray-700 dark:text-gray-300">
                <li>You tell GitHub where your mailbox is (your webhook URL).</li>
                <li>You give GitHub a secret password so only GitHub can use your mailbox.</li>
                <li>GitHub sends all kinds of messages to this ONE mailbox.</li>
                <li>Your robot friends check the mailbox to find messages they care about!</li>
              </ol>
            </div>

            <div className="flex-1 flex justify-center items-center">
              <div className="relative w-48 h-48">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30 rounded-lg"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-lg border-2 border-indigo-200 dark:border-indigo-700 transform rotate-3">
                    <Github className="h-12 w-12 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div className="absolute h-1 w-16 bg-indigo-400 dark:bg-indigo-600 right-12 top-24 transform rotate-45"></div>
                  <div className="absolute right-0 top-32 bg-yellow-100 dark:bg-yellow-900/30 p-3 rounded-lg shadow-lg border-2 border-yellow-300 dark:border-yellow-700 transform -rotate-6">
                    <div className="w-8 h-4 bg-blue-400 dark:bg-blue-600 rounded-t"></div>
                    <div className="w-8 h-6 bg-white dark:bg-gray-700 border-2 border-blue-400 dark:border-blue-600 flex items-center justify-center">
                      <span className="text-xs">📨</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-r from-purple-100 to-pink-100 dark:from-purple-900/30 dark:to-pink-900/30 rounded-lg shadow-xl p-6 border-2 border-purple-200 dark:border-purple-800">
          <div className="flex items-center mb-4">
            <div className="bg-white dark:bg-gray-800 p-2 rounded-full mr-3">
              <Brain className="h-6 w-6 text-purple-600 dark:text-purple-400" />
            </div>
            <h2 className="text-2xl font-bold text-purple-700 dark:text-purple-300">Mia & Miette Explain</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white/80 dark:bg-gray-800/80 rounded-lg p-4 border border-purple-200 dark:border-purple-800">
              <h3 className="font-bold text-purple-800 dark:text-purple-300 mb-2">🧠 Mia's Technical Explanation:</h3>
              <p className="text-gray-700 dark:text-gray-300">
                "Our agent system uses a webhook endpoint that receives GitHub events. These events are stored in Redis
                with unique IDs. Agents can register for specific event types, and periodically check for new events
                that match their criteria. When an event is found, the agent processes it according to its own logic and
                can store results back in Redis for other agents to use. This creates a decentralized system where each
                agent can focus on its specific tasks while still being part of a larger ecosystem."
              </p>
            </div>

            <div className="bg-white/80 dark:bg-gray-800/80 rounded-lg p-4 border border-pink-200 dark:border-pink-800">
              <h3 className="font-bold text-pink-700 dark:text-pink-300 mb-2">🌸 Miette's Magical Story:</h3>
              <p className="text-gray-700 dark:text-gray-300">
                "Oh! It's like having a team of fairy helpers who wait by a magical wishing well! When someone drops a
                coin in the well (that's GitHub sending an event), the fairies hear the splash and rush to see what wish
                was made. Each fairy has a special talent - some grant wishes about new code, others help with questions
                people ask. They all work together to make the wishes come true, leaving magical sparkles for other
                fairies to follow!"
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
