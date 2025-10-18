"use client"

import type React from "react"
import { useState } from "react"
import { ChatBubbleLeftRightIcon, LoadingSpinner, SparklesIcon } from "../icons"

interface DialoguePanelProps {
  onEnhance: (dialogue: string, context: string) => void
  result: string
  isLoading: boolean
  className?: string
}

export const DialoguePanel: React.FC<DialoguePanelProps> = ({ onEnhance, result, isLoading, className = "" }) => {
  const [dialogue, setDialogue] = useState("")
  const [context, setContext] = useState("")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (dialogue.trim()) {
      onEnhance(dialogue, context)
    }
  }

  const formatResult = (text: string) => {
    return text
      .replace(/^### (.*?)$/gm, '<h3 class="text-xl font-bold text-sky-300 mt-6 mb-3">$1</h3>')
      .replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-gray-100">$1</strong>')
      .replace(/^\* (.*?)$/gm, '<li class="ml-4 list-disc">$1</li>')
  }

  return (
    <div className={`flex flex-col p-8 h-full ${className}`}>
      <header className="mb-6 pb-4 border-b border-gray-700/50 flex-shrink-0">
        <h2 className="text-3xl font-bold text-gray-100 font-lora">Dialogue Enhancer</h2>
        <p className="text-gray-400 mt-2">
          Refine your characters' conversations. The AI will help improve flow, subtext, and voice.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 flex-1 min-h-0">
        {/* Input Area */}
        <form onSubmit={handleSubmit} className="flex flex-col">
          <h3 className="text-lg font-semibold text-gray-300 mb-3">Your Dialogue</h3>
          <div className="flex flex-col space-y-4 flex-grow">
            <textarea
              value={dialogue}
              onChange={(e) => setDialogue(e.target.value)}
              placeholder={'Paste your dialogue here...\n\nCharacter A: "Hello."\nCharacter B: "What do you want?"'}
              className="w-full flex-1 bg-gray-800/50 border border-gray-700 rounded-lg p-4 text-gray-200 font-lora text-lg leading-relaxed focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
            />
            <input
              type="text"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Scene context (optional), e.g., 'Two old rivals meet in a rainy alley.'"
              className="w-full bg-gray-800 border border-gray-700 rounded-md px-3 py-2 text-gray-200 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading || !dialogue.trim()}
            className="w-full mt-4 flex items-center justify-center px-4 py-3 bg-indigo-600 text-white rounded-lg text-base font-medium hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-indigo-500 disabled:bg-indigo-800 disabled:cursor-not-allowed transition-colors"
          >
            {isLoading ? <LoadingSpinner /> : <SparklesIcon className="h-5 w-5 mr-2" />}
            {isLoading ? "Enhancing..." : "Enhance Dialogue"}
          </button>
        </form>

        {/* Output Area */}
        <div className="flex flex-col">
          <h3 className="text-lg font-semibold text-gray-300 mb-3">AI Suggestions</h3>
          <div className="w-full flex-1 bg-gray-950/70 border border-gray-700/50 rounded-lg p-4 text-gray-300 font-lora text-lg leading-relaxed whitespace-pre-wrap overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center h-full text-gray-500">
                <LoadingSpinner />
                <span className="ml-2">Analyzing...</span>
              </div>
            ) : result ? (
              <div dangerouslySetInnerHTML={{ __html: formatResult(result) }} />
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center text-gray-500 p-4">
                <div className="p-8 border-2 border-dashed border-gray-700/50 rounded-2xl">
                  <ChatBubbleLeftRightIcon className="h-16 w-16 mx-auto mb-2" />
                  <p className="mt-4 font-semibold text-gray-400">Enhanced dialogue will appear here</p>
                  <p className="text-sm mt-1">Provide some dialogue and click the button to start.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default DialoguePanel
