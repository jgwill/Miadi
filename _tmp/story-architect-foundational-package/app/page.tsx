"use client"

import { useState } from "react"
import { AppLayout } from "@/src/components/layout/AppLayout"
import { CharacterPanel } from "@/src/components/panels/CharacterPanel"
import { WorldPanel } from "@/src/components/panels/WorldPanel"
import { DialoguePanel } from "@/src/components/panels/DialoguePanel"
import { EditorPanel } from "@/src/components/panels/EditorPanel"
import { MainPanel } from "@/src/components/panels/MainPanel"
import { ConceptModal } from "@/src/components/ConceptModal"
import type {
  CharacterProfile,
  WorldElement,
  StoryStructure,
  ActiveElement,
  Subplot,
  AppView,
  StoryComponent,
} from "@/src/components/types"

export default function Page() {
  const [activePanel, setActivePanel] = useState<AppView>("writing")
  const [characterProfiles, setCharacterProfiles] = useState<CharacterProfile[]>([])
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null)
  const [worldElements, setWorldElements] = useState<WorldElement[]>([])
  const [selectedWorldElementId, setSelectedWorldElementId] = useState<string | null>(null)
  const [dialogueResult, setDialogueResult] = useState("")
  const [editorFeedback, setEditorFeedback] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [showConcepts, setShowConcepts] = useState(false)

  const [structure, setStructure] = useState<StoryStructure>([
    { id: "act1", title: "Act I: The Setup", components: [{ id: "comp1", title: "Inciting Incident", content: "" }] },
    { id: "act2", title: "Act II: Confrontation", components: [{ id: "comp2", title: "Rising Action", content: "" }] },
    { id: "act3", title: "Act III: Resolution", components: [{ id: "comp3", title: "Climax", content: "" }] },
  ])
  const [activeElement, setActiveElement] = useState<ActiveElement>({ type: "component", id: "comp1" })
  const [subplots, setSubplots] = useState<Subplot[]>([])
  const [aiSuggestion, setAiSuggestion] = useState("")

  const activeElementData = activeElement
    ? activeElement.type === "component"
      ? structure.flatMap((act) => act.components).find((c) => c.id === activeElement.id)
      : subplots.find((s) => s.id === activeElement.id)
    : null

  const content = activeElementData?.content || ""

  const handleContentChange = (newContent: string) => {
    if (!activeElement) return

    if (activeElement.type === "component") {
      setStructure((prev) => {
        const updatedStructure = prev.map((act) => ({
          ...act,
          components: act.components.map((c) =>
            c.id === activeElement.id ? { ...c, content: newContent } : c
          ),
        }));
        console.log("Updated structure:", updatedStructure);
        return updatedStructure;
      });
    } else if (activeElement.type === "subplot") {
      setSubplots((prev) =>
        prev.map((s) => (s.id === activeElement.id ? { ...s, content: newContent } : s))
      );
    }
  };

  const handleSelectElement = (element: ActiveElement) => {
    setActiveElement(element)
  }

  const handleAddSubplot = () => {
    const newSubplot: Subplot = {
      id: `subplot-${Date.now()}`,
      title: `New Subplot ${subplots.length + 1}`,
      description: "",
      plotPoints: [],
      linkedComponentIds: [],
      content: "",
    }
    setSubplots((prev) => [...prev, newSubplot])
    setActiveElement({ type: "subplot", id: newSubplot.id })
    setActivePanel("writing")
  }

  const handleUpdateSubplot = (updatedSubplot: Subplot) => {
    setSubplots((prev) => prev.map((s) => (s.id === updatedSubplot.id ? updatedSubplot : s)))
  }

  const handleDeleteSubplot = (id: string) => {
    setSubplots((prev) => prev.filter((s) => s.id !== id))
    if (activeElement?.type === "subplot" && activeElement.id === id) {
      setActiveElement(null)
    }
  }

  const handleGetSuggestion = async () => {
    if (!activeElementData) return
    setIsLoading(true)
    try {
      const precedingComponents = structure
        .flatMap((act) => act.components)
        .filter((c) => {
          const currentIndex = structure
            .flatMap((act) => act.components)
            .findIndex((comp) => comp.id === activeElement?.id)
          const compIndex = structure.flatMap((act) => act.components).findIndex((comp) => comp.id === c.id)
          return compIndex < currentIndex
        })

      const storyContent: Record<string, string> = {}
      structure.forEach((act) => {
        act.components.forEach((comp) => {
          storyContent[comp.id] = comp.content || ""
        })
      })

      const response = await fetch("/api/gemini/story", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: `Continue the story for ${activeElementData.title}`,
          context: "A futuristic story exploring the intersection of AI consciousness and human creativity",
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to get AI suggestion")
      }

      const data = await response.json()
      setAiSuggestion(data.suggestion)
    } catch (error) {
      console.error("Error getting AI suggestion:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleAppendSuggestion = (suggestion: string) => {
    handleContentChange(content + "\n\n" + suggestion)
  }

  const handleReplaceSuggestion = (suggestion: string) => {
    handleContentChange(suggestion)
  }

  const handleShowConcepts = () => setShowConcepts(true)
  const handleExportStory = () => console.log("Export Story")
  const handleExportCharacters = () => console.log("Export Characters")
  const handleExportWorld = () => console.log("Export World")
  const handleClearStory = () => console.log("Clear Story")

  // Placeholder handlers for panel functionality
  const handleGenerateCharacter = async (concept: string) => {
    console.log("[v0] Generate character:", concept)
    setIsLoading(true)
    try {
      const premise = "A futuristic story exploring the intersection of AI consciousness and human creativity"

      const response = await fetch("/api/gemini/character", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ premise, characterConcept: concept }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to generate character")
      }

      const newProfile: CharacterProfile = await response.json()
      setCharacterProfiles((prev) => [...prev, newProfile])
      setSelectedProfileId(newProfile.id)
      console.log("Generated character profile:", newProfile)
    } catch (error) {
      console.error("Error generating character:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeleteCharacter = (id: string) => {
    setCharacterProfiles((prev) => prev.filter((p) => p.id !== id))
    if (selectedProfileId === id) {
      setSelectedProfileId(null) // Deselect if the current one is deleted
    }
  }

  const handleSelectProfile = (id: string | null) => {
    setSelectedProfileId(id)
  }

  const handleGenerateWorldElement = async (concept: string) => {
    console.log("[v0] Generate world element:", concept)
    setIsLoading(true)
    try {
      const premise = "A futuristic story exploring the intersection of AI consciousness and human creativity"

      const response = await fetch("/api/gemini/world", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ premise, elementConcept: concept }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to generate world element")
      }

      const newWorldElement: WorldElement = await response.json()
      setWorldElements((prev) => [...prev, newWorldElement])
      setSelectedWorldElementId(newWorldElement.id)
      console.log("Generated world element:", newWorldElement)
    } catch (error) {
      console.error("Error generating world element:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeleteWorldElement = (id: string) => {
    setWorldElements((prev) => prev.filter((el) => el.id !== id))
    if (selectedWorldElementId === id) {
      setSelectedWorldElementId(null) // Deselect if the current one is deleted
    }
  }

  const handleSelectWorldElement = (id: string | null) => {
    setSelectedWorldElementId(id)
  }

  const handleEnhanceDialogue = async (dialogue: string, context: string) => {
    console.log("[v0] Enhance dialogue:", dialogue, context)
    setIsLoading(true)
    try {
      const response = await fetch("/api/gemini/dialogue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dialogue, context }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to enhance dialogue")
      }

      const data = await response.json()
      setDialogueResult(data.enhancedDialogue)
    } catch (error) {
      console.error("Error enhancing dialogue:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleGetEditorFeedback = async (currentStructure: StoryStructure) => {
    console.log("[v0] Get editor feedback")
    const fullStory = currentStructure.map((act) => act.components.map((c) => c.content).join("\n")).join("\n\n")
    setIsLoading(true)
    try {
      const response = await fetch("/api/gemini/editor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storyText: fullStory }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to get editor feedback")
      }

      const data = await response.json()
      setEditorFeedback(data.feedback)
    } catch (error) {
      console.error("Error getting editor feedback:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const agentPanelContent = (
    <div className="p-4">
      <div className="mb-4">
        <h4 className="font-medium text-slate-200 mb-2">Active Agents</h4>
        <div className="space-y-2">
          <div className="p-3 bg-slate-700 rounded-lg">
            <div className="flex items-center">
              <span className="text-blue-400 mr-2">🧠</span>
              <span className="text-slate-200 font-medium">MIA</span>
            </div>
            <div className="text-xs text-slate-400 mt-1">Structural Architect</div>
          </div>
          <div className="p-3 bg-slate-700 rounded-lg">
            <span className="flex items-center">
              <span className="text-pink-400 mr-2">🌸</span>
              <span className="text-slate-200 font-medium">Miette</span>
            </span>
            <div className="text-xs text-slate-400 mt-1">Narrative Echo</div>
          </div>
        </div>
      </div>

      <div className="p-4 bg-slate-700 rounded-lg">
        <h4 className="font-medium text-slate-200 mb-2">Current Context</h4>
        <div className="text-sm text-slate-400 space-y-1">
          <div>Panel: {activePanel}</div>
          <div>Mode: Creative</div>
          <div>Phase: Active Creation</div>
        </div>
      </div>
    </div>
  )

  return (
    <>
      <AppLayout
        structure={structure}
        activeElement={activeElement}
        onSelectElement={handleSelectElement}
        activeView={activePanel}
        onSetView={setActivePanel}
        onShowConcepts={handleShowConcepts}
        onExportStory={handleExportStory}
        onExportCharacters={handleExportCharacters}
        onExportWorld={handleExportWorld}
        onClearStory={handleClearStory}
        subplots={subplots}
        onAddSubplot={handleAddSubplot}
        agentPanelContent={agentPanelContent}
        showAgentPanel={true}
      >
        <div className="h-full">
          {activePanel === "characters" && (
            <CharacterPanel
              profiles={characterProfiles}
              onGenerate={handleGenerateCharacter}
              isLoading={isLoading}
              selectedProfileId={selectedProfileId}
              onSelectProfile={handleSelectProfile}
              onDeleteProfile={handleDeleteCharacter}
            />
          )}
          {activePanel === "world" && (
            <WorldPanel
              elements={worldElements}
              onGenerate={handleGenerateWorldElement}
              isLoading={isLoading}
              selectedElementId={selectedWorldElementId}
              onSelectElement={handleSelectWorldElement}
              onDeleteElement={handleDeleteWorldElement}
            />
          )}
          {activePanel === "dialogue" && (
            <DialoguePanel onEnhance={handleEnhanceDialogue} result={dialogueResult} isLoading={isLoading} />
          )}
          {activePanel === "editor" && (
            <EditorPanel onGetFeedback={() => handleGetEditorFeedback(structure)} feedback={editorFeedback} isLoading={isLoading} />
          )}
          {activePanel === "writing" && (
            <MainPanel
              activeElementData={
                activeElementData
                  ? ({ ...activeElementData, type: activeElement.type } as (StoryComponent | Subplot) & {
                      type: "component" | "subplot"
                    })
                  : null
              }
              content={content}
              onContentChange={handleContentChange}
              onGetSuggestion={handleGetSuggestion}
              onAppendSuggestion={handleAppendSuggestion}
              onReplaceSuggestion={handleReplaceSuggestion}
              aiSuggestion={aiSuggestion}
              onAiSuggestionChange={setAiSuggestion}
              isLoading={isLoading}
              allComponents={structure.flatMap((act) => act.components)}
              onUpdateSubplot={handleUpdateSubplot}
              onDeleteSubplot={handleDeleteSubplot}
            />
          )}
        </div>
      </AppLayout>
      {showConcepts && <ConceptModal onClose={() => setShowConcepts(false)} />}
    </>
  )
}
