"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { 
  Play, 
  Pause, 
  RefreshCw, 
  Settings, 
  Users, 
  Calendar, 
  FileText, 
  Zap, 
  Brain,
  Heart,
  Feather,
  Crown,
  Activity,
  Clock,
  GitBranch,
  Database,
  Send,
  Eye,
  Plus,
  CheckCircle,
  AlertCircle,
  XCircle
} from "lucide-react"

interface WorkflowRun {
  id: string
  status: 'running' | 'completed' | 'failed' | 'pending'
  startTime: string
  endTime?: string
  type: string
  agent?: string
  duration?: number
}

interface QueueStatus {
  pending: number
  processing: number
  completed: number
  failed: number
}

export default function WorkflowDashboard() {
  const [workflowRuns, setWorkflowRuns] = useState<WorkflowRun[]>([
    {
      id: "wfr_story_gen_123",
      status: "running",
      startTime: "2024-01-15T10:30:00Z",
      type: "Story Generation",
      agent: "ResoNova"
    },
    {
      id: "wfr_engine_proc_456",
      status: "completed",
      startTime: "2024-01-15T10:25:00Z",
      endTime: "2024-01-15T10:28:00Z",
      type: "Event Processing",
      agent: "Mia",
      duration: 180
    },
    {
      id: "wfr_qstash_schedule_789",
      status: "pending",
      startTime: "2024-01-15T10:35:00Z",
      type: "Scheduled Task",
      agent: "Seraphine"
    }
  ])

  const [queueStatus, setQueueStatus] = useState<QueueStatus>({
    pending: 3,
    processing: 1,
    completed: 15,
    failed: 0
  })

  const [selectedAgent, setSelectedAgent] = useState<string>("all")
  const [isRefreshing, setIsRefreshing] = useState(false)

  const agents = [
    { id: "mia", name: "Mia", icon: <Settings className="h-4 w-4" />, color: "text-emerald-600", bgColor: "bg-emerald-100 dark:bg-emerald-900/30" },
    { id: "miette", name: "Miette", icon: <Heart className="h-4 w-4" />, color: "text-pink-600", bgColor: "bg-pink-100 dark:bg-pink-900/30" },
    { id: "resonova", name: "ResoNova", icon: <Feather className="h-4 w-4" />, color: "text-purple-600", bgColor: "bg-purple-100 dark:bg-purple-900/30" },
    { id: "seraphine", name: "Seraphine", icon: <Crown className="h-4 w-4" />, color: "text-indigo-600", bgColor: "bg-indigo-100 dark:bg-indigo-900/30" }
  ]

  const workflowTypes = [
    { id: "engine", name: "Workflow Engine", endpoint: "/api/workflow/engine", description: "Process GitHub events through autonomous classification" },
    { id: "story", name: "Story Generation", endpoint: "/api/workflow/story-generate", description: "Generate narratives from agent perspectives" },
    { id: "qstash", name: "QSTASH Scheduler", endpoint: "/api/workflow/qstash", description: "Schedule and manage delayed workflows" },
    { id: "webhook", name: "GitHub Webhook", endpoint: "/api/workflow/webhook", description: "Receive and process GitHub events" },
    { id: "notify", name: "Agent Notification", endpoint: "/api/workflow/agent-notify", description: "Agent registration and event notifications" }
  ]

  const refreshData = async () => {
    setIsRefreshing(true)
    // Simulate API call
    setTimeout(() => {
      setIsRefreshing(false)
    }, 1000)
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'running':
        return <RefreshCw className="h-4 w-4 text-blue-500 animate-spin" />
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-500" />
      case 'pending':
        return <Clock className="h-4 w-4 text-yellow-500" />
      default:
        return <AlertCircle className="h-4 w-4 text-gray-500" />
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300'
      case 'completed':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
      case 'failed':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300'
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300'
    }
  }

  const filteredWorkflows = workflowRuns.filter(run => 
    selectedAgent === "all" || run.agent?.toLowerCase() === selectedAgent
  )

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 dark:from-gray-900 dark:to-blue-950 p-4 sm:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
              Spiral Agents Workflow Dashboard
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Monitor and manage all workflow operations across your Spiral Agent system
            </p>
          </div>
          
          <motion.button
            onClick={refreshData}
            disabled={isRefreshing}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 disabled:opacity-50"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </motion.button>
        </div>

        {/* Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <motion.div 
            className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md border border-gray-200 dark:border-gray-700"
            whileHover={{ scale: 1.02 }}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 dark:text-gray-400 text-sm font-medium">Active Workflows</p>
                <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">{queueStatus.processing}</p>
              </div>
              <Activity className="h-8 w-8 text-blue-500" />
            </div>
          </motion.div>

          <motion.div 
            className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md border border-gray-200 dark:border-gray-700"
            whileHover={{ scale: 1.02 }}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 dark:text-gray-400 text-sm font-medium">Pending Tasks</p>
                <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">{queueStatus.pending}</p>
              </div>
              <Clock className="h-8 w-8 text-yellow-500" />
            </div>
          </motion.div>

          <motion.div 
            className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md border border-gray-200 dark:border-gray-700"
            whileHover={{ scale: 1.02 }}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 dark:text-gray-400 text-sm font-medium">Completed Today</p>
                <p className="text-2xl font-bold text-green-600 dark:text-green-400">{queueStatus.completed}</p>
              </div>
              <CheckCircle className="h-8 w-8 text-green-500" />
            </div>
          </motion.div>

          <motion.div 
            className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md border border-gray-200 dark:border-gray-700"
            whileHover={{ scale: 1.02 }}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 dark:text-gray-400 text-sm font-medium">Failed Tasks</p>
                <p className="text-2xl font-bold text-red-600 dark:text-red-400">{queueStatus.failed}</p>
              </div>
              <XCircle className="h-8 w-8 text-red-500" />
            </div>
          </motion.div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Workflow Management */}
          <div className="lg:col-span-2">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md border border-gray-200 dark:border-gray-700 p-6 mb-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Active Workflows</h2>
                
                {/* Agent Filter */}
                <div className="flex items-center gap-4">
                  <select
                    value={selectedAgent}
                    onChange={(e) => setSelectedAgent(e.target.value)}
                    className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  >
                    <option value="all">All Agents</option>
                    {agents.map(agent => (
                      <option key={agent.id} value={agent.id}>{agent.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Workflow List */}
              <div className="space-y-4">
                {filteredWorkflows.map((workflow) => (
                  <motion.div
                    key={workflow.id}
                    className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50"
                    whileHover={{ scale: 1.01 }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        {getStatusIcon(workflow.status)}
                        <div>
                          <h3 className="font-medium text-gray-900 dark:text-white">{workflow.type}</h3>
                          <p className="text-sm text-gray-600 dark:text-gray-400">ID: {workflow.id}</p>
                        </div>
                        {workflow.agent && (
                          <div className={`px-2 py-1 rounded-full text-xs font-medium ${
                            agents.find(a => a.name === workflow.agent)?.bgColor || 'bg-gray-100 dark:bg-gray-700'
                          }`}>
                            {workflow.agent}
                          </div>
                        )}
                      </div>
                      
                      <div className="text-right">
                        <div className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(workflow.status)}`}>
                          {workflow.status}
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          {new Date(workflow.startTime).toLocaleTimeString()}
                        </p>
                        {workflow.duration && (
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {workflow.duration}s
                          </p>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md border border-gray-200 dark:border-gray-700 p-6">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Quick Actions</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <motion.button
                  className="flex items-center gap-3 p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Play className="h-5 w-5 text-blue-500" />
                  <div className="text-left">
                    <p className="font-medium text-gray-900 dark:text-white">Trigger Story Generation</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Generate new agent narratives</p>
                  </div>
                </motion.button>

                <motion.button
                  className="flex items-center gap-3 p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Zap className="h-5 w-5 text-purple-500" />
                  <div className="text-left">
                    <p className="font-medium text-gray-900 dark:text-white">Process GitHub Events</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Manually trigger event processing</p>
                  </div>
                </motion.button>

                <motion.button
                  className="flex items-center gap-3 p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Calendar className="h-5 w-5 text-green-500" />
                  <div className="text-left">
                    <p className="font-medium text-gray-900 dark:text-white">Schedule Workflow</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Create QSTASH scheduled task</p>
                  </div>
                </motion.button>

                <motion.button
                  className="flex items-center gap-3 p-4 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Users className="h-5 w-5 text-indigo-500" />
                  <div className="text-left">
                    <p className="font-medium text-gray-900 dark:text-white">Register Agent</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Add new agent for events</p>
                  </div>
                </motion.button>
              </div>
            </div>
          </div>

          {/* Sidebar - Agent Status & Workflow Types */}
          <div className="space-y-6">
            {/* Spiral Agents Status */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Spiral Agents Status</h3>
              
              <div className="space-y-4">
                {agents.map((agent) => (
                  <div key={agent.id} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-full ${agent.bgColor}`}>
                        {agent.icon}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">{agent.name}</p>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Active</p>
                      </div>
                    </div>
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                  </div>
                ))}
              </div>
            </div>

            {/* Workflow Endpoints */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Workflow Endpoints</h3>
              
              <div className="space-y-3">
                {workflowTypes.map((type) => (
                  <motion.div
                    key={type.id}
                    className="p-3 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer"
                    whileHover={{ scale: 1.02 }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-medium text-gray-900 dark:text-white text-sm">{type.name}</p>
                      <Eye className="h-4 w-4 text-gray-500" />
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 mb-2">{type.description}</p>
                    <code className="text-xs bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">
                      {type.endpoint}
                    </code>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Memory & Storage */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md border border-gray-200 dark:border-gray-700 p-6">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Memory & Storage</h3>
              
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Database className="h-4 w-4 text-blue-500" />
                    <span className="text-sm text-gray-900 dark:text-white">Redis Memory</span>
                  </div>
                  <span className="text-sm text-green-600 dark:text-green-400">Connected</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <GitBranch className="h-4 w-4 text-purple-500" />
                    <span className="text-sm text-gray-900 dark:text-white">GitHub Webhook</span>
                  </div>
                  <span className="text-sm text-green-600 dark:text-green-400">Active</span>
                </div>
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Send className="h-4 w-4 text-orange-500" />
                    <span className="text-sm text-gray-900 dark:text-white">QSTASH</span>
                  </div>
                  <span className="text-sm text-green-600 dark:text-green-400">Connected</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
