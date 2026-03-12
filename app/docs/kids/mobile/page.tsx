"use client"

import { useState } from "react"
import Link from "next/link"
import { motion, AnimatePresence } from "framer-motion"
import { 
  Smartphone, 
  Package, 
  CheckCircle, 
  Circle, 
  ArrowRight, 
  Compass, 
  Zap, 
  FileText, 
  RefreshCw,
  Home,
  ChevronDown,
  ChevronUp
} from "lucide-react"

interface ActionStep {
  id: string
  order: number
  direction: "east" | "south" | "west" | "north"
  description: string
  completed: boolean
}

interface DecisionPoint {
  id: string
  question: string
  options: string[]
}

export default function MobilePayloadPage() {
  const [expandedSection, setExpandedSection] = useState<string | null>("overview")
  const [checkedItems, setCheckedItems] = useState<Set<string>>(new Set())

  // STC data from the payload
  const stcChart = {
    name: "Voice Routing System Design",
    issue: "#180",
    confidence: 0.95,
    urgency: "immediate",
    vision: [
      "Self-contained mobile document for productive voice routing discussion anywhere",
      "Decision points clearly marked so mobile review drives action on return"
    ],
    currentReality: [
      "Time-sensitive handoff needed",
      "Existing PDE decompositions accessible (0d80e28b, 783e9cc6, 104a7bd8)",
      "Document needs phone-readable format"
    ],
    desiredOutcome: "Portable mobile discussion document for #180 with decision markers"
  }

  const actionSteps: ActionStep[] = [
    { id: "1", order: 1, direction: "south", description: "Gather existing PDE decompositions + #180 issue body", completed: false },
    { id: "2", order: 2, direction: "north", description: "Session registry schema with MCP capability interface", completed: false },
    { id: "3", order: 3, direction: "north", description: "Routing engine pipeline (4 stages with data flow)", completed: false },
    { id: "4", order: 4, direction: "north", description: "Handoff package lifecycle (4 phases with triggers)", completed: false },
    { id: "5", order: 5, direction: "north", description: "Ingest API endpoints (5 endpoints)", completed: false },
    { id: "6", order: 6, direction: "north", description: "PDE to routing integration flow", completed: false },
    { id: "7", order: 7, direction: "west", description: "Mark decision points throughout", completed: false },
    { id: "8", order: 8, direction: "west", description: "Format for mobile readability", completed: false },
  ]

  const decisionPoints: DecisionPoint[] = [
    { 
      id: "d1", 
      question: "Do the existing PDE decompositions (0d80e28b, 783e9cc6, 104a7bd8) still live in .pde/?",
      options: ["Yes, they exist", "No, need to regenerate", "Check different workspace"]
    },
    { 
      id: "d2", 
      question: "Schema format for mobile doc?",
      options: ["TypeScript interfaces (concise)", "Prose descriptions", "Both with tabs"]
    },
    { 
      id: "d3", 
      question: "Include LangGraph orchestration details?",
      options: ["Yes, include now", "Defer to later", "Optional section"]
    },
  ]

  const systemComponents = {
    sessionRegistry: {
      title: "Session Registry Schema",
      fields: ["id", "name", "project", "status", "mcp_capabilities", "receive_message", "get_context", "list_tools"]
    },
    routingPipeline: {
      title: "Routing Engine Pipeline",
      stages: ["decompose_utterance", "propose_routing", "apply_feedback", "finalize_units_for_ingestion"]
    },
    handoffLifecycle: {
      title: "Handoff Package Lifecycle",
      phases: ["Generate on departure", "Fetch on mobile", "Update with feedback", "Review on return"]
    },
    ingestEndpoints: {
      title: "Ingest API Endpoints",
      endpoints: ["/ingest/raw", "/handoff/current", "/handoff/update", "/sessions/list", "/sessions/ingest"]
    }
  }

  const toggleCheck = (id: string) => {
    const newChecked = new Set(checkedItems)
    if (newChecked.has(id)) {
      newChecked.delete(id)
    } else {
      newChecked.add(id)
    }
    setCheckedItems(newChecked)
  }

  const getDirectionIcon = (direction: string) => {
    switch (direction) {
      case "east": return "🌅"
      case "south": return "🔥"
      case "west": return "🌊"
      case "north": return "❄️"
      default: return "📍"
    }
  }

  const getDirectionColor = (direction: string) => {
    switch (direction) {
      case "east": return "bg-amber-50 border-amber-300 text-amber-800"
      case "south": return "bg-red-50 border-red-300 text-red-800"
      case "west": return "bg-blue-50 border-blue-300 text-blue-800"
      case "north": return "bg-cyan-50 border-cyan-300 text-cyan-800"
      default: return "bg-gray-50 border-gray-300 text-gray-800"
    }
  }

  const Section = ({ id, title, icon, children }: { id: string; title: string; icon: React.ReactNode; children: React.ReactNode }) => (
    <div className="bg-white rounded-xl shadow-md border border-gray-200 overflow-hidden mb-4">
      <button
        onClick={() => setExpandedSection(expandedSection === id ? null : id)}
        className="w-full px-4 py-3 flex items-center justify-between bg-gradient-to-r from-gray-50 to-white hover:from-gray-100 hover:to-gray-50 transition-colors"
      >
        <div className="flex items-center gap-3">
          {icon}
          <span className="font-semibold text-gray-800">{title}</span>
        </div>
        {expandedSection === id ? (
          <ChevronUp className="h-5 w-5 text-gray-500" />
        ) : (
          <ChevronDown className="h-5 w-5 text-gray-500" />
        )}
      </button>
      <AnimatePresence>
        {expandedSection === id && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 py-3 border-t border-gray-100">
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-blue-50 p-4">
      {/* Header - Mobile optimized */}
      <div className="mb-6">
        <Link href="/docs/kids" className="inline-flex items-center gap-2 text-sm text-blue-600 hover:text-blue-800 mb-3">
          <Home className="h-4 w-4" />
          Back to Garden
        </Link>
        
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-xl p-4 text-white shadow-lg">
          <div className="flex items-center gap-3 mb-2">
            <Smartphone className="h-8 w-8" />
            <div>
              <h1 className="text-xl font-bold">Mobile Payload</h1>
              <p className="text-blue-100 text-sm">Voice Routing Design #{stcChart.issue}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-2 text-sm text-blue-100">
            <span className="bg-blue-500 px-2 py-0.5 rounded">Confidence: {stcChart.confidence * 100}%</span>
            <span className="bg-amber-500 px-2 py-0.5 rounded text-white">Urgency: {stcChart.urgency}</span>
          </div>
        </div>
      </div>

      {/* Overview Section */}
      <Section id="overview" title="Payload Overview" icon={<Package className="h-5 w-5 text-blue-600" />}>
        <div className="space-y-4">
          <div>
            <h3 className="font-semibold text-green-700 mb-2 flex items-center gap-2">
              <span>🎯</span> Vision
            </h3>
            <ul className="space-y-1 text-sm text-gray-700">
              {stcChart.vision.map((v, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-green-500 mt-1">•</span>
                  {v}
                </li>
              ))}
            </ul>
          </div>
          
          <div>
            <h3 className="font-semibold text-amber-700 mb-2 flex items-center gap-2">
              <span>📍</span> Current Reality
            </h3>
            <ul className="space-y-1 text-sm text-gray-700">
              {stcChart.currentReality.map((r, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-amber-500 mt-1">•</span>
                  {r}
                </li>
              ))}
            </ul>
          </div>
          
          <div className="bg-indigo-50 rounded-lg p-3 border border-indigo-200">
            <h3 className="font-semibold text-indigo-700 mb-1 flex items-center gap-2">
              <span>✨</span> Desired Outcome
            </h3>
            <p className="text-sm text-indigo-800">{stcChart.desiredOutcome}</p>
          </div>
        </div>
      </Section>

      {/* Action Steps */}
      <Section id="actions" title="Action Steps (0/8)" icon={<RefreshCw className="h-5 w-5 text-purple-600" />}>
        <div className="space-y-2">
          {actionSteps.map((step) => (
            <button
              key={step.id}
              onClick={() => toggleCheck(step.id)}
              className={`w-full text-left p-3 rounded-lg border transition-all ${
                checkedItems.has(step.id) 
                  ? "bg-green-50 border-green-300" 
                  : getDirectionColor(step.direction)
              }`}
            >
              <div className="flex items-start gap-3">
                {checkedItems.has(step.id) ? (
                  <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                ) : (
                  <Circle className="h-5 w-5 text-gray-400 flex-shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-medium bg-white px-2 py-0.5 rounded border">
                      {getDirectionIcon(step.direction)} {step.direction.toUpperCase()}
                    </span>
                    <span className="text-xs text-gray-500">Step {step.order}</span>
                  </div>
                  <p className={`text-sm ${checkedItems.has(step.id) ? "line-through text-gray-500" : "text-gray-800"}`}>
                    {step.description}
                  </p>
                </div>
              </div>
            </button>
          ))}
        </div>
        <div className="mt-3 text-center text-sm text-gray-500">
          Tap items to track progress
        </div>
      </Section>

      {/* Decision Points */}
      <Section id="decisions" title="Decision Points" icon={<Zap className="h-5 w-5 text-amber-600" />}>
        <div className="space-y-4">
          {decisionPoints.map((dp, idx) => (
            <div key={dp.id} className="bg-amber-50 rounded-lg p-3 border border-amber-200">
              <div className="flex items-start gap-2 mb-2">
                <Zap className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm font-medium text-amber-800">{dp.question}</p>
              </div>
              <div className="flex flex-wrap gap-2 ml-6">
                {dp.options.map((opt, i) => (
                  <button
                    key={i}
                    onClick={() => toggleCheck(`${dp.id}-${i}`)}
                    className={`text-xs px-2 py-1 rounded border transition-colors ${
                      checkedItems.has(`${dp.id}-${i}`)
                        ? "bg-amber-500 text-white border-amber-600"
                        : "bg-white text-amber-700 border-amber-300 hover:bg-amber-100"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* System Components Quick Reference */}
      <Section id="components" title="System Components" icon={<FileText className="h-5 w-5 text-cyan-600" />}>
        <div className="space-y-4">
          {/* Session Registry */}
          <div className="bg-cyan-50 rounded-lg p-3 border border-cyan-200">
            <h4 className="font-semibold text-cyan-800 text-sm mb-2">{systemComponents.sessionRegistry.title}</h4>
            <div className="flex flex-wrap gap-1">
              {systemComponents.sessionRegistry.fields.map((f) => (
                <code key={f} className="text-xs bg-white px-2 py-0.5 rounded border border-cyan-200 text-cyan-700">{f}</code>
              ))}
            </div>
          </div>

          {/* Routing Pipeline */}
          <div className="bg-purple-50 rounded-lg p-3 border border-purple-200">
            <h4 className="font-semibold text-purple-800 text-sm mb-2">{systemComponents.routingPipeline.title}</h4>
            <div className="flex flex-col gap-1">
              {systemComponents.routingPipeline.stages.map((s, i) => (
                <div key={s} className="flex items-center gap-2 text-xs text-purple-700">
                  <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-purple-200">{i + 1}</span>
                  <ArrowRight className="h-3 w-3 text-purple-400" />
                  <code className="bg-white px-2 py-0.5 rounded border border-purple-200">{s}</code>
                </div>
              ))}
            </div>
          </div>

          {/* Handoff Lifecycle */}
          <div className="bg-green-50 rounded-lg p-3 border border-green-200">
            <h4 className="font-semibold text-green-800 text-sm mb-2">{systemComponents.handoffLifecycle.title}</h4>
            <ol className="space-y-1">
              {systemComponents.handoffLifecycle.phases.map((p, i) => (
                <li key={p} className="flex items-center gap-2 text-xs text-green-700">
                  <span className="font-mono bg-white w-5 h-5 flex items-center justify-center rounded-full border border-green-300 text-green-600">{i + 1}</span>
                  {p}
                </li>
              ))}
            </ol>
          </div>

          {/* API Endpoints */}
          <div className="bg-rose-50 rounded-lg p-3 border border-rose-200">
            <h4 className="font-semibold text-rose-800 text-sm mb-2">{systemComponents.ingestEndpoints.title}</h4>
            <div className="flex flex-wrap gap-1">
              {systemComponents.ingestEndpoints.endpoints.map((e) => (
                <code key={e} className="text-xs bg-white px-2 py-0.5 rounded border border-rose-200 text-rose-700 font-mono">{e}</code>
              ))}
            </div>
          </div>
        </div>
      </Section>

      {/* Medicine Wheel Context */}
      <Section id="medicine-wheel" title="Four Directions Guide" icon={<Compass className="h-5 w-5 text-indigo-600" />}>
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-amber-50 rounded-lg p-3 border border-amber-200 text-center">
            <span className="text-2xl">🌅</span>
            <p className="text-xs font-semibold text-amber-800 mt-1">EAST</p>
            <p className="text-xs text-amber-600">Vision</p>
          </div>
          <div className="bg-red-50 rounded-lg p-3 border border-red-200 text-center">
            <span className="text-2xl">🔥</span>
            <p className="text-xs font-semibold text-red-800 mt-1">SOUTH</p>
            <p className="text-xs text-red-600">Analysis</p>
          </div>
          <div className="bg-blue-50 rounded-lg p-3 border border-blue-200 text-center">
            <span className="text-2xl">🌊</span>
            <p className="text-xs font-semibold text-blue-800 mt-1">WEST</p>
            <p className="text-xs text-blue-600">Validation</p>
          </div>
          <div className="bg-cyan-50 rounded-lg p-3 border border-cyan-200 text-center">
            <span className="text-2xl">❄️</span>
            <p className="text-xs font-semibold text-cyan-800 mt-1">NORTH</p>
            <p className="text-xs text-cyan-600">Action</p>
          </div>
        </div>
        <p className="text-xs text-gray-500 text-center mt-3">
          Each action step is mapped to a direction for balanced progress
        </p>
      </Section>

      {/* Navigation */}
      <div className="mt-6 grid grid-cols-2 gap-3">
        <Link href="/docs/kids/stc-bots">
          <div className="bg-white rounded-xl p-4 shadow-md border border-gray-200 hover:border-amber-300 transition-colors">
            <div className="flex items-center gap-2 mb-1">
              <Compass className="h-5 w-5 text-amber-600" />
              <span className="font-semibold text-gray-800 text-sm">STC Bots</span>
            </div>
            <p className="text-xs text-gray-500">Learn about goal tracking</p>
          </div>
        </Link>
        <Link href="/docs/kids/agent-workflow">
          <div className="bg-white rounded-xl p-4 shadow-md border border-gray-200 hover:border-purple-300 transition-colors">
            <div className="flex items-center gap-2 mb-1">
              <RefreshCw className="h-5 w-5 text-purple-600" />
              <span className="font-semibold text-gray-800 text-sm">Agent Workflows</span>
            </div>
            <p className="text-xs text-gray-500">Robot collaboration</p>
          </div>
        </Link>
      </div>

      {/* Footer */}
      <div className="mt-6 text-center text-xs text-gray-500">
        <p>Payload from local agent handoff</p>
        <p className="mt-1">Progress tracked locally on device</p>
      </div>
    </div>
  )
}
