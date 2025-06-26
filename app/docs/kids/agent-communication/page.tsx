"use client"

import { useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { Sparkles, Users, MessageCircle, Volume2 } from "lucide-react"

export default function AgentCommunicationPage() {
  const [step, setStep] = useState(0)
  const steps = [
    {
      title: "Pick an agent",
      description: "Choose which robot friend you want to talk to.",
      icon: <Users className="h-8 w-8 text-blue-500" />,
    },
    {
      title: "Type your message",
      description: "Tell your agent anything!",
      icon: <MessageCircle className="h-8 w-8 text-green-500" />,
    },
    {
      title: "Hear their reply",
      description: "Listen to their voice or read their words.",
      icon: <Volume2 className="h-8 w-8 text-purple-500" />,
    },
  ]

  const next = () => setStep((step + 1) % steps.length)

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-purple-100 p-6">
      <div className="max-w-3xl mx-auto bg-white rounded-xl shadow-lg p-8">
        <h1 className="text-3xl font-bold text-purple-600 flex items-center gap-2 mb-4">
          <Sparkles className="h-8 w-8" /> Chat with Your Agents!
        </h1>
        <p className="text-gray-700 mb-6">
          Visit the{' '}
          <Link href="/agents" className="text-blue-600 underline">
            Agent Communication Garden
          </Link>{' '}
          to send messages, give abilities, and even change how your agents sound!
        </p>
        <div className="text-center mb-8">
          <motion.div
            animate={{ opacity: [0.8, 1, 0.8] }}
            transition={{ repeat: Infinity, duration: 2 }}
            className="mx-auto"
          >
            {steps[step].icon}
          </motion.div>
          <h2 className="text-xl font-bold mt-2">{steps[step].title}</h2>
          <p className="text-gray-600">{steps[step].description}</p>
        </div>
        <div className="flex justify-center">
          <button
            onClick={next}
            className="px-4 py-2 bg-purple-500 hover:bg-purple-600 text-white rounded-lg"
          >
            Next Step
          </button>
        </div>
      </div>
    </div>
  )
}
