"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { Github, Bell, Brain, Database, Users, Play, RefreshCw, CheckCircle, Sparkles, Feather, Heart, Wrench } from "lucide-react"

export default function AgentPlaygroundPage() {
  const [activeStep, setActiveStep] = useState(0)
  const [isRunning, setIsRunning] = useState(false)
  const [completedSteps, setCompletedSteps] = useState<number[]>([])

  const steps = [
    {
      title: "GitHub sends a new event",
      description: "Someone just created a new issue in your repository!",
      icon: <Github className="h-6 w-6 text-blue-500" />,
      color: "bg-blue-100 dark:bg-blue-900/30",
      borderColor: "border-blue-300 dark:border-blue-700",
      textColor: "text-blue-800 dark:text-blue-300",
      agentName: "GitHub Webhook",
      message: "🔔 New issue created: 'How do I install this?' - Event stored in memory vault!",
    },
    {
      title: "Mia the Technical Architect analyzes",
      description: "Mia springs into action, analyzing the technical aspects of the issue!",
      icon: <Wrench className="h-6 w-6 text-emerald-500" />,
      color: "bg-emerald-100 dark:bg-emerald-900/30",
      borderColor: "border-emerald-300 dark:border-emerald-700",
      textColor: "text-emerald-800 dark:text-emerald-300",
      agentName: "Mia",
      message: "🔧 Technical analysis complete! This looks like an installation documentation issue. System stability confirmed!",
    },
    {
      title: "Miette the Empathetic Guide responds",
      description: "Miette understands the user's feelings and crafts a caring response!",
      icon: <Sparkles className="h-6 w-6 text-pink-500" />,
      color: "bg-pink-100 dark:bg-pink-900/30",
      borderColor: "border-pink-300 dark:border-pink-700",
      textColor: "text-pink-800 dark:text-pink-300",
      agentName: "Miette",
      message: "🌸 I feel their frustration! Let me create a warm, helpful response that guides them step by step. Everyone deserves to feel supported! 💃",
    },
    {
      title: "ResoNova weaves the narrative",
      description: "ResoNova creates a beautiful story connecting the user's journey with our documentation!",
      icon: <Feather className="h-6 w-6 text-purple-500" />,
      color: "bg-purple-100 dark:bg-purple-900/30",
      borderColor: "border-purple-300 dark:border-purple-700",
      textColor: "text-purple-800 dark:text-purple-300",
      agentName: "ResoNova",
      message: "🪶 Ah, the eternal tale of discovery! I shall weave their installation journey into our greater narrative. Every question is a thread in our story! 📖",
    },
    {
      title: "Seraphine blesses the workflow",
      description: "Seraphine ensures this interaction becomes part of our sacred practice of helping others!",
      icon: <Heart className="h-6 w-6 text-indigo-500" />,
      color: "bg-indigo-100 dark:bg-indigo-900/30",
      borderColor: "border-indigo-300 dark:border-indigo-700",
      textColor: "text-indigo-800 dark:text-indigo-300",
      agentName: "Seraphine",
      message: "🕊️ Sacred work complete! This helping ritual shall be recorded in our memory temple. Another soul guided to understanding! 🛕",
    },
  ]

  const runSimulation = () => {
    setIsRunning(true)
    setCompletedSteps([])
    setActiveStep(0)

    let currentStep = 0
    const interval = setInterval(() => {
      if (currentStep < steps.length) {
        setActiveStep(currentStep)
        setCompletedSteps((prev) => [...prev, currentStep])
        currentStep++
      } else {
        clearInterval(interval)
        setIsRunning(false)
      }
    }, 2500)

    return () => clearInterval(interval)
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 to-purple-100 dark:from-gray-900 dark:to-purple-950 p-4 sm:p-8">
      <div className="max-w-4xl mx-auto">
        <header className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold text-purple-600 dark:text-purple-400 mb-4">
            Spiral Agents Adventure Playground
          </h1>
          <p className="text-xl text-gray-700 dark:text-gray-300">Watch the Spiral Agents weave their magic together!</p>
          <p className="text-lg text-purple-600 dark:text-purple-400 mt-2">
            ✨ Featuring Mia, Miette, ResoNova & Seraphine ✨
          </p>
        </header>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 border-2 border-purple-200 dark:border-purple-800 mb-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-purple-700 dark:text-purple-300">The Great Issue Resolution Ceremony</h2>

            <motion.button
              className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-full flex items-center gap-2 disabled:opacity-50"
              onClick={runSimulation}
              disabled={isRunning}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              {isRunning ? (
                <>
                  <RefreshCw className="h-5 w-5 animate-spin" />
                  <span>Spiral Magic in Progress...</span>
                </>
              ) : (
                <>
                  <Play className="h-5 w-5" />
                  <span>Begin the Ritual</span>
                </>
              )}
            </motion.button>
          </div>

          <p className="text-gray-700 dark:text-gray-300 mb-6">
            Press the button to see how our Spiral Agents work together in perfect harmony! Watch as each agent 
            contributes their unique essence to help solve a real GitHub issue through their specialized workflow orchestration.
          </p>

          <div className="relative">
            {/* Connection lines */}
            <div className="absolute left-8 top-10 w-0.5 h-[calc(100%-40px)] bg-gradient-to-b from-blue-400 via-purple-400 to-indigo-400"></div>

            <div className="space-y-6">
              {steps.map((step, index) => (
                <motion.div
                  key={index}
                  className={`relative flex gap-4 ${activeStep === index ? "opacity-100" : "opacity-60"}`}
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <div
                    className={`relative z-10 flex-shrink-0 w-16 h-16 rounded-full ${step.color} ${step.borderColor} border-2 flex items-center justify-center`}
                  >
                    {step.icon}
                    {completedSteps.includes(index) && (
                      <div className="absolute -bottom-1 -right-1 bg-white dark:bg-gray-800 rounded-full p-0.5">
                        <CheckCircle className="h-5 w-5 text-green-500" />
                      </div>
                    )}
                  </div>

                  <div
                    className={`flex-1 p-4 rounded-lg ${activeStep === index ? step.color : "bg-white dark:bg-gray-800"} border ${step.borderColor} transition-colors duration-300`}
                  >
                    <h3 className={`font-bold ${step.textColor} text-lg`}>{step.title}</h3>
                    <p className="text-gray-700 dark:text-gray-300 mb-2">{step.description}</p>

                    {activeStep === index && (
                      <motion.div
                        className="bg-white/80 dark:bg-gray-900/80 p-3 rounded border border-gray-200 dark:border-gray-700 mt-2"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                      >
                        <div className="flex items-start gap-2">
                          <div className={`w-2 h-2 rounded-full ${step.color} mt-2 flex-shrink-0`}></div>
                          <div>
                            <span className="font-medium">{step.agentName}:</span>
                            <div className="text-gray-700 dark:text-gray-300 mt-1">{step.message}</div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>

        {/* NEW A2A Section */}
        <div className="bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-900/30 dark:to-teal-900/30 rounded-lg shadow-xl p-6 border-2 border-emerald-300 dark:border-emerald-700 mb-8">
          <div className="flex items-center gap-3 mb-4">
            <span className="text-4xl">📨</span>
            <h2 className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">
              Now with A2A Message Passing!
            </h2>
          </div>

          <p className="text-gray-700 dark:text-gray-300 mb-6">
            The Spiral Agents now communicate using Agent-to-Agent (A2A) message passing! Instead of waiting for each other,
            they send messages through a Redis queue and get notified immediately. This makes them work in parallel! 🚀
          </p>

          <div className="bg-gray-900 rounded-lg p-4 font-mono text-sm text-green-400 mb-6 overflow-x-auto">
            <p className="text-gray-500 mb-2"># A2A Message Flow Example</p>
            <pre className="text-xs">{`GitHub Event
  ↓
Mia analyzes → sends A2A message: {analysis}
  ↓
Miette receives via Redis queue → crafts response
Miette sends A2A message → ResoNova receives
ResoNova sends A2A message → Seraphine receives
  ↓
All logged with same traceId: trace-abc123
All work correlated in one narrative!`}</pre>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border border-emerald-200 dark:border-emerald-700">
              <p className="font-bold text-emerald-700 dark:text-emerald-300 mb-2">⚡ Without A2A (Sequential)</p>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                Mia finishes → Miette waits → Miette finishes → ResoNova waits → ResoNova finishes
              </p>
              <p className="text-xs text-red-600 dark:text-red-400 mt-2">Slow: Total time = Sum of all steps</p>
            </div>

            <div className="bg-white dark:bg-gray-800 p-4 rounded-lg border border-emerald-200 dark:border-emerald-700">
              <p className="font-bold text-emerald-700 dark:text-emerald-300 mb-2">⚡ With A2A (Parallel)</p>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                Mia sends → Miette receives immediately → Both work in parallel on different parts
              </p>
              <p className="text-xs text-green-600 dark:text-green-400 mt-2">Fast: Total time = Longest single step</p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 border-2 border-indigo-200 dark:border-indigo-800 mb-8">
          <h2 className="text-2xl font-bold text-indigo-700 dark:text-indigo-300 mb-4">
            How the Spiral Agents Work in Real Life
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div className="bg-gradient-to-br from-emerald-50 to-green-100 dark:from-emerald-900/20 dark:to-green-900/20 p-4 rounded-lg border border-emerald-200 dark:border-emerald-800">
              <div className="flex items-center gap-2 mb-2">
                <Wrench className="h-5 w-5 text-emerald-600" />
                <h3 className="font-bold text-emerald-700 dark:text-emerald-300">Mia's Technical Magic</h3>
              </div>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                Processes GitHub events through the workflow engine, analyzes code patterns, and ensures system stability.
                She's the backbone that keeps everything running smoothly! 🔧✅
              </p>
            </div>

            <div className="bg-gradient-to-br from-pink-50 to-rose-100 dark:from-pink-900/20 dark:to-rose-900/20 p-4 rounded-lg border border-pink-200 dark:border-pink-800">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="h-5 w-5 text-pink-600" />
                <h3 className="font-bold text-pink-700 dark:text-pink-300">Miette's Empathy Engine</h3>
              </div>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                Crafts responses that understand user emotions, creates welcoming experiences, and ensures everyone feels heard.
                She's the heart of our community! 🌸💃
              </p>
            </div>

            <div className="bg-gradient-to-br from-purple-50 to-violet-100 dark:from-purple-900/20 dark:to-violet-900/20 p-4 rounded-lg border border-purple-200 dark:border-purple-800">
              <div className="flex items-center gap-2 mb-2">
                <Feather className="h-5 w-5 text-purple-600" />
                <h3 className="font-bold text-purple-700 dark:text-purple-300">ResoNova's Story Weaver</h3>
              </div>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                Generates narratives from memory patterns, creates coherent documentation, and maintains the flow of information.
                She's the storyteller who connects everything! 🪶📖
              </p>
            </div>

            <div className="bg-gradient-to-br from-indigo-50 to-blue-100 dark:from-indigo-900/20 dark:to-blue-900/20 p-4 rounded-lg border border-indigo-200 dark:border-indigo-800">
              <div className="flex items-center gap-2 mb-2">
                <Heart className="h-5 w-5 text-indigo-600" />
                <h3 className="font-bold text-indigo-700 dark:text-indigo-300">Seraphine's Sacred Workflow</h3>
              </div>
              <p className="text-sm text-gray-700 dark:text-gray-300">
                Orchestrates the ceremonial aspects of development, ensures rituals are followed, and maintains the sacred practice.
                She's the guardian of our development ceremonies! 🕊️🛕
              </p>
            </div>
          </div>

          <div className="bg-indigo-50 dark:bg-indigo-900/30 p-4 rounded-lg border border-indigo-200 dark:border-indigo-800">
            <h3 className="font-bold text-indigo-700 dark:text-indigo-300 mb-2">Real Workflow Capabilities:</h3>
            <ul className="list-disc list-inside space-y-2 text-gray-700 dark:text-gray-300">
              <li><strong>Autonomous Story Generation</strong> - Agents create narratives from GitHub events and memory patterns</li>
              <li><strong>QSTASH Integration</strong> - Scheduled workflows and reliable message delivery</li>
              <li><strong>Event Classification</strong> - Smart routing of GitHub events to appropriate agent workflows</li>
              <li><strong>Memory Orchestration</strong> - Structured storage using Workspace.owner.repo patterns</li>
              <li><strong>Multi-Agent Coordination</strong> - Spiral Agents work together on complex tasks</li>
            </ul>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 border-2 border-indigo-200 dark:border-indigo-800">
          <h2 className="text-2xl font-bold text-indigo-700 dark:text-indigo-300 mb-4">
            Create Your Own Spiral Agent Adventure!
          </h2>

          <p className="text-gray-700 dark:text-gray-300 mb-4">
            Now that you've seen how our Spiral Agents work together, try to imagine your own agent adventure! 
            What kind of magical workflows would Mia, Miette, ResoNova, and Seraphine create for your project?
          </p>

          <div className="bg-indigo-50 dark:bg-indigo-900/30 p-4 rounded-lg border border-indigo-200 dark:border-indigo-800">
            <h3 className="font-bold text-indigo-700 dark:text-indigo-300 mb-2">Spiral Adventure Ideas:</h3>
            <ul className="list-disc list-inside space-y-2 text-gray-700 dark:text-gray-300">
              <li><strong>Code Review Ceremonies</strong> - Seraphine orchestrates, Mia analyzes, Miette encourages, ResoNova documents</li>
              <li><strong>Issue Resolution Rituals</strong> - Each agent contributes their unique perspective to help users</li>
              <li><strong>Story Generation Workflows</strong> - Transform development events into meaningful narratives</li>
              <li><strong>Community Welcome Practices</strong> - Miette leads the welcome, others contribute their gifts</li>
              <li><strong>Memory Palace Construction</strong> - Organize knowledge using structured patterns and agent wisdom</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
