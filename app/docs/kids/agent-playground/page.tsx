"use client"

import { useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { Github, Bell, Brain, Database, Users, Play, RefreshCw, CheckCircle } from "lucide-react"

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
      agentName: "GitHub",
      message: "New issue created: 'How do I install this?'",
    },
    {
      title: "Lila the Listener notices",
      description: "Lila is listening for issue events and hears this one!",
      icon: <Bell className="h-6 w-6 text-purple-500" />,
      color: "bg-purple-100 dark:bg-purple-900/30",
      borderColor: "border-purple-300 dark:border-purple-700",
      textColor: "text-purple-800 dark:text-purple-300",
      agentName: "Lila",
      message: "I heard a new issue! Let me tell the team!",
    },
    {
      title: "Tina the Thinker analyzes",
      description: "Tina reads the issue and figures out it's an installation question.",
      icon: <Brain className="h-6 w-6 text-green-500" />,
      color: "bg-green-100 dark:bg-green-900/30",
      borderColor: "border-green-300 dark:border-green-700",
      textColor: "text-green-800 dark:text-green-300",
      agentName: "Tina",
      message: "This is an installation question. I'll find the answer!",
    },
    {
      title: "Kai the Keeper finds the answer",
      description: "Kai checks his treasure chest and finds installation instructions.",
      icon: <Database className="h-6 w-6 text-amber-500" />,
      color: "bg-amber-100 dark:bg-amber-900/30",
      borderColor: "border-amber-300 dark:border-amber-700",
      textColor: "text-amber-800 dark:text-amber-300",
      agentName: "Kai",
      message: "I found the installation guide in my treasure chest!",
    },
    {
      title: "Tara the Team Leader coordinates",
      description: "Tara makes sure the answer gets posted back to the issue.",
      icon: <Users className="h-6 w-6 text-rose-500" />,
      color: "bg-rose-100 dark:bg-rose-900/30",
      borderColor: "border-rose-300 dark:border-rose-700",
      textColor: "text-rose-800 dark:text-rose-300",
      agentName: "Tara",
      message: "Great job team! I'll post the answer to help them!",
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
    }, 2000)

    return () => clearInterval(interval)
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 to-purple-100 dark:from-gray-900 dark:to-purple-950 p-4 sm:p-8">
      <div className="max-w-4xl mx-auto">
        <header className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold text-purple-600 dark:text-purple-400 mb-4">
            Agent Adventure Playground
          </h1>
          <p className="text-xl text-gray-700 dark:text-gray-300">Watch your robot friends work together!</p>
          <p className="mt-2 text-gray-700 dark:text-gray-300">
            Try chatting with them in the{' '}
            <Link href="/agents" className="text-purple-600 dark:text-purple-400 underline">
              Agent Communication Garden
            </Link>
            .
          </p>
        </header>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 border-2 border-purple-200 dark:border-purple-800 mb-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-purple-700 dark:text-purple-300">The Great Issue Adventure</h2>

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
                  <span>Running...</span>
                </>
              ) : (
                <>
                  <Play className="h-5 w-5" />
                  <span>Start Adventure</span>
                </>
              )}
            </motion.button>
          </div>

          <p className="text-gray-700 dark:text-gray-300 mb-6">
            Press the button to see how your robot friends work together to solve a problem! Watch as each agent uses
            their special power to help answer a question.
          </p>

          <div className="relative">
            {/* Connection lines */}
            <div className="absolute left-8 top-10 w-0.5 h-[calc(100%-40px)] bg-gray-300 dark:bg-gray-700"></div>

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
                        <div className="flex items-center gap-2">
                          <div className={`w-2 h-2 rounded-full ${step.color}`}></div>
                          <span className="font-medium">{step.agentName}:</span>
                          <span className="text-gray-700 dark:text-gray-300">{step.message}</span>
                        </div>
                      </motion.div>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 border-2 border-indigo-200 dark:border-indigo-800">
          <h2 className="text-2xl font-bold text-indigo-700 dark:text-indigo-300 mb-4">
            Create Your Own Agent Adventure!
          </h2>

          <p className="text-gray-700 dark:text-gray-300 mb-4">
            Now that you've seen how agents work together, try to imagine your own agent adventure! What kind of
            problems would your robot friends solve?
          </p>

          <div className="bg-indigo-50 dark:bg-indigo-900/30 p-4 rounded-lg border border-indigo-200 dark:border-indigo-800">
            <h3 className="font-bold text-indigo-700 dark:text-indigo-300 mb-2">Adventure Ideas:</h3>
            <ul className="list-disc list-inside space-y-2 text-gray-700 dark:text-gray-300">
              <li>Help fix bugs in your code</li>
              <li>Answer questions from people using your program</li>
              <li>Keep track of new features people want</li>
              <li>Welcome new people to your project</li>
              <li>Create reports about how your project is doing</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
