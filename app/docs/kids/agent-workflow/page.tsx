"use client"

import { useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { Sparkles, Github, Bell, Brain, Database, Users, ArrowRight } from "lucide-react"

export default function AgentWorkflowPage() {
  const [activeSection, setActiveSection] = useState<string | null>(null)

  const sections = [
    {
      id: "what-are-agents",
      title: "What are Agent Workflows?",
      icon: <Sparkles className="h-6 w-6 text-purple-500" />,
      content: (
        <div>
          <p className="mb-4">
            🌟 Imagine you have a team of magical robot friends who can listen for special events and do cool tasks for
            you! Agent Workflows are like giving your robot friends special jobs and teaching them how to work together
            on exciting missions!
          </p>
          <p className="mb-6">
            Curious to see the robots chat? Visit the{' '}
            <Link href="/agents" className="text-purple-600 dark:text-purple-400 underline">
              Agent Communication Garden
            </Link>{' '}
            and watch them in action!
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
            <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg border border-purple-200 dark:border-purple-700">
              <h3 className="font-bold text-purple-800 dark:text-purple-300 mb-2">🧠 Mia's Explanation:</h3>
              <p className="text-gray-700 dark:text-gray-300">
                "GitHub (a place where people store their code) sends a message to our special mailbox whenever
                something happens. Our magical system stores these messages in a treasure chest (Redis). Your robot
                friends (agents) can check the treasure chest to find messages they care about. Each robot friend can
                then do their special job based on the message they found!"
              </p>
            </div>

            <div className="bg-pink-50 dark:bg-pink-900/20 p-4 rounded-lg border border-pink-200 dark:border-pink-700">
              <h3 className="font-bold text-pink-700 dark:text-pink-300 mb-2">🌸 Miette's Story:</h3>
              <p className="text-gray-700 dark:text-gray-300">
                "Oh! It's like having a team of fairy helpers who wait by a magical wishing well! When someone drops a
                coin in the well (that's GitHub sending an event), the fairies hear the splash and rush to see what wish
                was made. Each fairy has a special talent - some grant wishes about new code, others help with questions
                people ask. They all work together to make the wishes come true!"
              </p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "how-it-works",
      title: "How Does It Work?",
      icon: <Github className="h-6 w-6 text-blue-500" />,
      content: (
        <div>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 border border-blue-200 dark:border-blue-700 mb-6">
            <h3 className="font-bold text-blue-700 dark:text-blue-300 mb-2">The Magical Mailbox (GitHub Webhook)</h3>
            <p className="text-gray-700 dark:text-gray-300 mb-4">
              Imagine you have a special mailbox outside your house. GitHub knows where this mailbox is, and whenever
              something exciting happens (like new code or a question), GitHub sends a letter to your mailbox!
            </p>

            <ol className="list-decimal list-inside space-y-1 text-gray-700 dark:text-gray-300">
              <li>You tell GitHub where your mailbox is (your webhook URL).</li>
              <li>You give GitHub a secret password so only GitHub can use your mailbox.</li>
              <li>GitHub sends all kinds of messages to this ONE mailbox.</li>
              <li>Your robot friends check the mailbox to find messages they care about!</li>
            </ol>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg border border-green-200 dark:border-green-700">
              <h3 className="font-bold text-green-700 dark:text-green-300 mb-2">For Robot Friends:</h3>
              <ol className="list-decimal list-inside space-y-1 text-gray-700 dark:text-gray-300">
                <li>Register for events you care about</li>
                <li>Check the mailbox for new messages</li>
                <li>Process the messages using your special powers</li>
                <li>Store results for other robots to find</li>
                <li>Work together with other robots on big missions</li>
              </ol>
            </div>

            <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-lg border border-amber-200 dark:border-amber-700">
              <h3 className="font-bold text-amber-700 dark:text-amber-300 mb-2">For Humans:</h3>
              <ol className="list-decimal list-inside space-y-1 text-gray-700 dark:text-gray-300">
                <li>Create robot friends with special powers</li>
                <li>Tell GitHub where your magical mailbox is</li>
                <li>Let your robots handle events automatically</li>
                <li>Watch as your robots work together</li>
                <li>Get more free time to play and create!</li>
              </ol>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "agent-powers",
      title: "What Your Agents Can Do Now",
      icon: <Brain className="h-6 w-6 text-green-500" />,
      content: (
        <div>
          <p className="mb-6">
            With this magical system, your robot friends can do amazing things! Here are the special powers they have:
          </p>

          <div className="space-y-4">
            <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg border border-purple-200 dark:border-purple-700">
              <div className="flex items-center mb-2">
                <Bell className="h-5 w-5 text-purple-600 dark:text-purple-400 mr-2" />
                <h3 className="font-bold text-purple-800 dark:text-purple-300">
                  Register for specific GitHub events they care about
                </h3>
              </div>
              <p className="text-gray-700 dark:text-gray-300">
                Your robots can wait for specific types of events, like when new code appears or when someone asks a
                question. It's like giving your robot special ears that only hear the sounds they care about!
              </p>
            </div>

            <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-200 dark:border-blue-700">
              <div className="flex items-center mb-2">
                <Github className="h-5 w-5 text-blue-600 dark:text-blue-400 mr-2" />
                <h3 className="font-bold text-blue-800 dark:text-blue-300">Discover new events as they happen</h3>
              </div>
              <p className="text-gray-700 dark:text-gray-300">
                As soon as something exciting happens, your robots will know about it! It's like having a magical alarm
                that wakes up your robots when adventure calls!
              </p>
            </div>

            <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg border border-green-200 dark:border-green-700">
              <div className="flex items-center mb-2">
                <Brain className="h-5 w-5 text-green-600 dark:text-green-400 mr-2" />
                <h3 className="font-bold text-green-800 dark:text-green-300">
                  Process events according to their own logic
                </h3>
              </div>
              <p className="text-gray-700 dark:text-gray-300">
                Each robot can use their unique talents to handle different events. Some robots might be good at
                checking code, while others might be good at answering questions!
              </p>
            </div>

            <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-lg border border-amber-200 dark:border-amber-700">
              <div className="flex items-center mb-2">
                <Database className="h-5 w-5 text-amber-600 dark:text-amber-400 mr-2" />
                <h3 className="font-bold text-amber-800 dark:text-amber-300">Store results for other agents to use</h3>
              </div>
              <p className="text-gray-700 dark:text-gray-300">
                After a robot finishes their job, they can leave clues in the treasure chest for other robots. It's like
                a magical game of telephone where robots pass messages to each other!
              </p>
            </div>

            <div className="bg-rose-50 dark:bg-rose-900/20 p-4 rounded-lg border border-rose-200 dark:border-rose-700">
              <div className="flex items-center mb-2">
                <Users className="h-5 w-5 text-rose-600 dark:text-rose-400 mr-2" />
                <h3 className="font-bold text-rose-800 dark:text-rose-300">
                  Create workflows that span multiple agents
                </h3>
              </div>
              <p className="text-gray-700 dark:text-gray-300">
                Your robots can work together on complicated tasks. One robot might find a bug, another might fix it,
                and a third might tell everyone the bug is fixed!
              </p>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: "try-it-out",
      title: "Try It Out!",
      icon: <Sparkles className="h-6 w-6 text-amber-500" />,
      content: (
        <div>
          <p className="mb-6">Here are some magical spells (commands) you can use to work with your robot friends:</p>

          <div className="space-y-6">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 border border-purple-200 dark:border-purple-700">
              <h3 className="font-bold text-purple-700 dark:text-purple-300 mb-2">Register Your Robot Friend</h3>
              <p className="text-gray-700 dark:text-gray-300 mb-3">
                This tells your robot friend to listen for "push" and "issues" events!
              </p>
              <div className="bg-gray-800 text-gray-200 p-3 rounded-lg font-mono text-sm overflow-x-auto">
                tushell register-agent my-cool-robot --events push,issues
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 border border-blue-200 dark:border-blue-700">
              <h3 className="font-bold text-blue-700 dark:text-blue-300 mb-2">Check for New Messages</h3>
              <p className="text-gray-700 dark:text-gray-300 mb-3">
                Your robot friend will look in the treasure chest for new messages!
              </p>
              <div className="bg-gray-800 text-gray-200 p-3 rounded-lg font-mono text-sm overflow-x-auto">
                tushell check-agent-events my-cool-robot
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 border border-green-200 dark:border-green-700">
              <h3 className="font-bold text-green-700 dark:text-green-300 mb-2">Make Your Robot Do Something Cool</h3>
              <p className="text-gray-700 dark:text-gray-300 mb-3">
                This tells your robot to work on a specific message!
              </p>
              <div className="bg-gray-800 text-gray-200 p-3 rounded-lg font-mono text-sm overflow-x-auto">
                tushell process-event my-cool-robot --event-id github:webhook:12345
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 border border-rose-200 dark:border-rose-700">
              <h3 className="font-bold text-rose-700 dark:text-rose-300 mb-2">Create a Robot Team</h3>
              <p className="text-gray-700 dark:text-gray-300 mb-3">
                This creates a team of robots that work together on a mission!
              </p>
              <div className="bg-gray-800 text-gray-200 p-3 rounded-lg font-mono text-sm overflow-x-auto">
                tushell create-workflow team-mission-42 --agents robot1,robot2,robot3
              </div>
            </div>
          </div>
        </div>
      ),
    },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-50 to-purple-100 dark:from-gray-900 dark:to-purple-950 p-4 sm:p-8">
      <div className="max-w-4xl mx-auto">
        <header className="text-center mb-12">
          <h1 className="text-4xl sm:text-5xl font-bold text-indigo-600 dark:text-indigo-400 mb-4">
            🤖 Agent Workflow for Kids
          </h1>
          <p className="text-xl text-gray-700 dark:text-gray-300">
            Learn about your magical robot friends and how they work together!
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          {sections.map((section) => (
            <motion.div
              key={section.id}
              className={`bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 cursor-pointer border-2 ${
                activeSection === section.id
                  ? "border-indigo-400 dark:border-indigo-600"
                  : "border-gray-200 dark:border-gray-700"
              }`}
              onClick={() => setActiveSection(section.id === activeSection ? null : section.id)}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.98 }}
            >
              <div className="flex items-center">
                <div className="bg-indigo-100 dark:bg-indigo-900/30 p-2 rounded-full mr-3">{section.icon}</div>
                <h2 className="font-bold text-gray-800 dark:text-gray-200">{section.title}</h2>
              </div>
            </motion.div>
          ))}
        </div>

        {activeSection && (
          <motion.div
            className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 border-2 border-indigo-200 dark:border-indigo-800 mb-8"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <h2 className="text-2xl font-bold text-indigo-700 dark:text-indigo-300 mb-6">
              {sections.find((s) => s.id === activeSection)?.title}
            </h2>

            {sections.find((s) => s.id === activeSection)?.content}
          </motion.div>
        )}

        <div className="bg-gradient-to-r from-purple-100 to-pink-100 dark:from-purple-900/30 dark:to-pink-900/30 rounded-lg shadow-xl p-6 border-2 border-purple-200 dark:border-purple-800">
          <h2 className="text-2xl font-bold text-purple-700 dark:text-purple-300 mb-4">Ready for More Adventures?</h2>

          <p className="text-gray-700 dark:text-gray-300 mb-6">
            Now that you know about Agent Workflows, try these fun activities:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link href="/docs/kids/agent-powers">
              <motion.div
                className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-purple-200 dark:border-purple-700 h-full flex flex-col"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
              >
                <h3 className="font-bold text-purple-700 dark:text-purple-300 mb-2 flex items-center">
                  <Brain className="h-5 w-5 mr-2" />
                  Meet the Agents
                </h3>
                <p className="text-gray-700 dark:text-gray-300 text-sm flex-1">
                  Learn about each agent's special powers and how they help you!
                </p>
                <div className="flex justify-end mt-2">
                  <ArrowRight className="h-5 w-5 text-purple-500" />
                </div>
              </motion.div>
            </Link>

            <Link href="/docs/kids/agent-playground">
              <motion.div
                className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-blue-200 dark:border-blue-700 h-full flex flex-col"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
              >
                <h3 className="font-bold text-blue-700 dark:text-blue-300 mb-2 flex items-center">
                  <Github className="h-5 w-5 mr-2" />
                  Agent Playground
                </h3>
                <p className="text-gray-700 dark:text-gray-300 text-sm flex-1">
                  Watch your robot friends work together to solve problems!
                </p>
                <div className="flex justify-end mt-2">
                  <ArrowRight className="h-5 w-5 text-blue-500" />
                </div>
              </motion.div>
            </Link>

            <Link href="/docs/kids/create-your-agent">
              <motion.div
                className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-pink-200 dark:border-pink-700 h-full flex flex-col"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.98 }}
              >
                <h3 className="font-bold text-pink-700 dark:text-pink-300 mb-2 flex items-center">
                  <Sparkles className="h-5 w-5 mr-2" />
                  Create Your Agent
                </h3>
                <p className="text-gray-700 dark:text-gray-300 text-sm flex-1">
                  Design your own magical robot friend with special powers!
                </p>
                <div className="flex justify-end mt-2">
                  <ArrowRight className="h-5 w-5 text-pink-500" />
                </div>
              </motion.div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
