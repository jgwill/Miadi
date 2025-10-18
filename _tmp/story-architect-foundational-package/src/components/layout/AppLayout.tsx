import type React from "react"
import { Sidebar } from "./Sidebar"
import { MainContent } from "./MainContent"
import { AgentPanel } from "./AgentPanel"
import { StoryStructure, AppView, ActiveElement, Subplot } from "@/src/components/types"

interface AppLayoutProps {
  children: React.ReactNode
  agentPanelContent?: React.ReactNode
  showAgentPanel?: boolean
  structure: StoryStructure
  activeElement: ActiveElement
  onSelectElement: (element: ActiveElement) => void
  activeView: AppView
  onSetView: (view: AppView) => void
  onShowConcepts: () => void
  onExportStory: () => void
  onExportCharacters: () => void
  onExportWorld: () => void
  onClearStory: () => void
  subplots: Subplot[]
  onAddSubplot: () => void
}

export function AppLayout({ 
  children, 
  agentPanelContent, 
  showAgentPanel = false,
  ...sidebarProps 
}: AppLayoutProps) {
  return (
    <div className="flex h-screen bg-slate-900 text-slate-100">
      <Sidebar {...sidebarProps} />

      <MainContent>{children}</MainContent>

      {showAgentPanel && <AgentPanel>{agentPanelContent}</AgentPanel>}
    </div>
  )
}
