import type React from "react"

interface AgentPanelProps {
  children: React.ReactNode
  width?: string
}

export function AgentPanel({ children, width = "w-80" }: AgentPanelProps) {
  return (
    <div className={`${width} bg-slate-800 border-l border-slate-700 flex flex-col`}>
      <div className="p-4 border-b border-slate-700">
        <h3 className="font-semibold text-slate-200">AI Assistant</h3>
      </div>

      <div className="flex-1 overflow-y-auto">{children}</div>
    </div>
  )
}
