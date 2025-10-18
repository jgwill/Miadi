"use client"
import type { Agent, AgentType } from "../../types/agents"

interface AgentSelectorProps {
  agents: Agent[]
  activeAgent?: string
  onAgentSelect: (agentId: string) => void
}

export function AgentSelector({ agents, activeAgent, onAgentSelect }: AgentSelectorProps) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium text-slate-300 mb-3">Available Agents</h3>

      {agents.map((agent) => (
        <button
          key={agent.id}
          onClick={() => onAgentSelect(agent.id)}
          className={`w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors ${
            activeAgent === agent.id ? "bg-blue-600 text-white" : "bg-slate-700 text-slate-300 hover:bg-slate-600"
          }`}
        >
          <div className="text-2xl">{getAgentIcon(agent.type)}</div>
          <div className="flex-1">
            <div className="font-medium">{agent.name}</div>
            <div className="text-sm opacity-75">{agent.description}</div>
          </div>
          {agent.isActive && <div className="w-2 h-2 bg-green-400 rounded-full"></div>}
        </button>
      ))}
    </div>
  )
}

function getAgentIcon(type: AgentType): string {
  switch (type) {
    case "mia":
      return "🧠"
    case "miette":
      return "🌸"
    default:
      return "🤖"
  }
}
