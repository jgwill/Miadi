"use client"

import { useEffect, useState, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { ALL_PERSONAS, Persona, getPersonaById } from "@/lib/personas"
import { initializeGeminiService, sendMessageToGemini, resetGeminiSession } from "@/lib/geminiService"
import { getWelcomeMessage } from "@/lib/messageTemplates"

interface Message {
  sender: string
  content: string
  timestamp: Date
  type: "user" | "agent"
  agentId?: string
}

export function AgentInterface() {
  const [selectedAgent, setSelectedAgent] = useState<Persona | null>(null)
  const [message, setMessage] = useState("")
  const [conversation, setConversation] = useState<Message[]>([])
  const [isTyping, setIsTyping] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const conversationEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (conversationEndRef.current) {
      conversationEndRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [conversation])

  const handleAgentSelect = async (agent: Persona) => {
    setSelectedAgent(agent)
    setConversation([]) // Clear conversation on agent change
    setApiError(null) // Clear any previous API errors
    setIsTyping(true) // Show loading state while initializing

    try {
      await initializeGeminiService(agent.systemInstruction)
      // Add welcome message from the selected agent
      const welcomeMessageContent = getWelcomeMessage(agent, "gemini-pro") // Assuming gemini-pro for now
      const welcomeMessage: Message = {
        sender: agent.name,
        content: welcomeMessageContent,
        timestamp: new Date(),
        type: "agent",
        agentId: agent.id,
      }
      setConversation([welcomeMessage])
    } catch (error: any) {
      setApiError(error.message || "Failed to initialize Gemini service.")
    } finally {
      setIsTyping(false) // Hide loading state
    }
  }

  const handleSendMessage = async () => {
    if (!message.trim() || !selectedAgent) return

    const userMessage: Message = {
      sender: "You",
      content: message,
      timestamp: new Date(),
      type: "user",
    }

    setConversation((prev) => [...prev, userMessage])
    setMessage("")
    setIsTyping(true)
    setApiError(null) // Clear previous errors

    let currentAgentResponse = ""
    const agentMessageIndex = conversation.length + 1 // Index for the new agent message

    try {
      await sendMessageToGemini(
        message,
        (chunk) => {
          currentAgentResponse += chunk
          setConversation((prev) => {
            const newConversation = [...prev]
            // If it's the first chunk, add a new message object
            if (newConversation.length <= agentMessageIndex || newConversation[agentMessageIndex]?.type !== "agent") {
              newConversation[agentMessageIndex] = {
                sender: selectedAgent.name,
                content: currentAgentResponse,
                timestamp: new Date(),
                type: "agent",
                agentId: selectedAgent.id,
              }
            } else {
              // Otherwise, update the content of the existing message
              newConversation[agentMessageIndex].content = currentAgentResponse
            }
            return newConversation
          })
        },
        () => {
          setIsTyping(false)
        },
        (error) => {
          setApiError(error)
          setIsTyping(false)
        }
      )
    } catch (error: any) {
      setApiError(error.message || "An unexpected error occurred during message sending.")
      setIsTyping(false)
    }
  }

  const handleClearChat = () => {
    setConversation([])
    setMessage("")
    setIsTyping(false)
    setApiError(null)
    if (selectedAgent) {
      resetGeminiSession(selectedAgent.systemInstruction); // Reset Gemini session with current persona's instruction
      // Add welcome message again after clearing
      const welcomeMessageContent = getWelcomeMessage(selectedAgent, "gemini-pro");
      const welcomeMessage: Message = {
        sender: selectedAgent.name,
        content: welcomeMessageContent,
        timestamp: new Date(),
        type: "agent",
        agentId: selectedAgent.id,
      };
      setConversation([welcomeMessage]);
    } else {
      resetGeminiSession(); // Reset without specific instruction if no agent selected
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3 lg:gap-8">
      {/* Agent Selection Panel - Mobile Optimized */}
      <div className="space-y-4 lg:space-y-6">
        <div>
          <h3 className="text-lg lg:text-xl font-semibold text-foreground mb-2">Available Agents</h3>
          <p className="text-sm text-muted-foreground">
            Each agent brings unique perspectives to the ceremonial technology dialogue
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          {ALL_PERSONAS.map((agent) => (
            <Card
              key={agent.id}
              className={`cursor-pointer transition-all hover:shadow-lg ${
                selectedAgent?.id === agent.id ? "ring-2 ring-primary shadow-lg" : ""
              }`}
              onClick={() => handleAgentSelect(agent)}
            >
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-3">
                    <span className="text-2xl lg:text-3xl">{agent.glyph}</span>
                    <div className="min-w-0 flex-1">
                      <CardTitle className="text-base lg:text-lg truncate">{agent.name}</CardTitle>
                      <p className="text-xs lg:text-sm text-muted-foreground font-medium">{agent.description}</p>
                    </div>
                  </div>
                  {/* Agent status badge - simplified for now */}
                  <Badge variant="default" className="shrink-0 text-xs">
                    Active
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-foreground">{agent.systemInstruction.substring(0, 100)}...</p>
                {/* Removed mindset, quote, capabilities for brevity as they are in personas.ts now */}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Conversation Interface - Mobile Optimized */}
      <div className="lg:col-span-2">
        {selectedAgent ? (
          <Card className="h-[600px] lg:h-[800px] flex flex-col">
            <CardHeader className="border-b border-border">
              <div className="flex items-center space-x-3 lg:space-x-4">
                <span className="text-2xl lg:text-3xl">{selectedAgent.glyph}</span>
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-lg lg:text-xl truncate">Dialogue with {selectedAgent.name}</CardTitle>
                  <p className="text-xs lg:text-sm text-muted-foreground truncate">{selectedAgent.description}</p>
                </div>
                <Badge variant="secondary" className="shrink-0 text-xs">
                  Ceremonial Technology Mode
                </Badge>
              </div>
            </CardHeader>

            {/* Conversation History - Mobile Optimized */}
            <CardContent className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-4 lg:space-y-6">
              {conversation.length === 0 ? (
                <div className="text-center py-8 lg:py-12">
                  <span className="text-4xl lg:text-6xl block mb-4">{selectedAgent.glyph}</span>
                  <h3 className="text-lg lg:text-xl font-semibold text-foreground mb-2">
                    Begin Sacred Dialogue with {selectedAgent.name}
                  </h3>
                  <p className="text-sm lg:text-base text-muted-foreground mb-4 max-w-md mx-auto">
                    This conversation follows ceremonial technology principles, spiral thinking patterns, and the
                    creative orientation framework.
                  </p>
                  <div className="bg-muted/50 p-3 lg:p-4 rounded-lg max-w-lg mx-auto">
                    <p className="text-xs lg:text-sm italic text-foreground">
                      "{selectedAgent.systemInstruction.substring(0, 100)}..."
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {conversation.map((msg, index) => (
                    <div key={index} className="space-y-2">
                      <div className={`flex ${msg.type === "user" ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[90%] lg:max-w-[85%] ${
                            msg.type === "user"
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-foreground border border-border"
                          } p-3 lg:p-4 rounded-lg`}
                        >
                          <div className="flex items-center space-x-2 mb-2">
                            <p className="text-xs lg:text-sm font-semibold">
                              {msg.type === "user" ? "You" : msg.sender}
                            </p>
                            <span className="text-xs opacity-70">{msg.timestamp.toLocaleTimeString()}</span>
                          </div>
                          <div className="prose prose-sm max-w-none">
                            {msg.content.split("\n").map((line, i) => (
                              <p key={i} className="mb-2 last:mb-0 text-xs lg:text-sm">
                                {line}
                              </p>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}

                  {isTyping && (
                    <div className="flex justify-start">
                      <div className="bg-muted text-foreground border border-border p-4 rounded-lg">
                        <div className="flex items-center space-x-2">
                          <span className="text-2xl">{selectedAgent.glyph}</span>
                          <p className="text-sm font-semibold">{selectedAgent.name} is thinking...</p>
                        </div>
                        <div className="flex space-x-1 mt-2">
                          <div className="w-2 h-2 bg-primary rounded-full animate-bounce" />
                          <div
                            className="w-2 h-2 bg-primary rounded-full animate-bounce"
                            style={{ animationDelay: "0.1s" }}
                          />
                          <div
                            className="w-2 h-2 bg-primary rounded-full animate-bounce"
                            style={{ animationDelay: "0.2s" }}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                  <div ref={conversationEndRef} /> {/* Scroll to bottom */}
                </>
              )}
              {apiError && (
                <div className="text-red-500 text-sm mt-2">
                  Error: {apiError}
                </div>
              )}
            </CardContent>

            {/* Message Input - Mobile Optimized */}
            <div className="border-t border-border p-3 lg:p-4">
              <div className="space-y-3">
                <div className="flex flex-col lg:flex-row space-y-3 lg:space-y-0 lg:space-x-3">
                  <Textarea
                    placeholder={`Share your thoughts with ${selectedAgent.name} using ceremonial technology principles...`}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="flex-1 min-h-[80px] resize-none text-sm"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault()
                        handleSendMessage()
                      }
                    }}
                  />
                  <div className="flex flex-row lg:flex-col space-x-2 lg:space-x-0 lg:space-y-2">
                    <Button
                      onClick={handleSendMessage}
                      disabled={!message.trim() || isTyping}
                      className="flex-1 lg:flex-none px-6"
                    >
                      Send
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleClearChat}
                      disabled={conversation.length === 0 && !apiError}
                      className="flex-1 lg:flex-none"
                    >
                      Clear
                    </Button>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Press Enter to send, Shift+Enter for new line</span>
                  <span className="hidden lg:inline">Ceremonial Technology Mode Active</span>
                </div>
              </div>
            </div>
          </Card>
        ) : (
          <Card className="h-[600px] lg:h-[800px] flex items-center justify-center">
            <div className="text-center space-y-4 p-4">
              <div className="text-4xl lg:text-6xl">🌀</div>
              <h3 className="text-lg lg:text-2xl font-semibold text-foreground">Select an Agent to Begin</h3>
              <p className="text-sm lg:text-base text-muted-foreground max-w-md">
                Choose Mia for structural architecture, Miette for emotional resonance, or Heyva for tension navigation
                between knowledge systems.
              </p>
              <div className="flex flex-col sm:flex-row justify-center space-y-2 sm:space-y-0 sm:space-x-4 pt-4">
                {ALL_PERSONAS.map((agent) => (
                  <Button
                    key={agent.id}
                    variant="outline"
                    onClick={() => handleAgentSelect(agent)}
                    className="flex items-center space-x-2"
                  >
                    <span>{agent.glyph}</span>
                    <span>{agent.name}</span>
                  </Button>
                ))}
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  )
}
