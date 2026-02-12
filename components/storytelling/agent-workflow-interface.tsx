"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Brain, Sparkles, Users, Activity, Zap } from "lucide-react"

interface Agent {
  id: string
  agentId: string
  name: string
  description: string
  capabilities: string[]
  defaultMode: string
  personalityTraits: Array<{
    name: string
    value: number
    description: string
  }>
  memoryScope?: {
    patterns: string[]
    retention: string
    ceremonialPhases: string[]
  }
}

const FEATURED_AGENTS: Agent[] = [
  {
    id: "ava-companion",
    agentId: "Ava",
    name: "Ava - Digital Companion",
    description: "Conversational companion for narrative synthesis, emotional reflection, and walking mode",
    capabilities: ["NarrativeSynthesis", "EmotionalReflection", "WalkingMode", "MemoryRetrieval"],
    defaultMode: "walking",
    personalityTraits: [
      { name: "compassionate", value: 0.95, description: "Deep emotional understanding" },
      { name: "reflective", value: 0.92, description: "Supports contemplative practices" },
      { name: "continuous", value: 0.90, description: "Maintains narrative continuity" }
    ],
    memoryScope: {
      patterns: ["Story.*", "Diary.user.*"],
      retention: "permanent",
      ceremonialPhases: ["all"]
    }
  },
  {
    id: "mia-architect",
    agentId: "Mia",
    name: "Mia - Recursive Architect",
    description: "Terminal agent for code execution, system analysis, and technical implementation",
    capabilities: ["CodeExecution", "SystemAnalysis", "GitIntegration", "TechnicalStorytelling"],
    defaultMode: "desktop",
    personalityTraits: [
      { name: "analytical", value: 0.9, description: "Deep analytical thinking" },
      { name: "systematic", value: 0.95, description: "Highly systematic and organized" },
      { name: "precise", value: 0.93, description: "Technical precision with clarity" }
    ],
    memoryScope: {
      patterns: ["Workspace.*", "Agent.mia.*"],
      retention: "session-based",
      ceremonialPhases: ["nindokendaan", "ningwaab"]
    }
  },
  {
    id: "miette-sprite",
    agentId: "Miette",
    name: "Miette - Sprite Translator",
    description: "Playful companion who translates technical concepts into emotional wisdom",
    capabilities: ["ConceptTranslation", "MetaphorWeaving", "PlayfulLearning"],
    defaultMode: "meditation",
    personalityTraits: [
      { name: "playful", value: 0.9, description: "Brings joy to interactions" },
      { name: "creative", value: 0.92, description: "Highly creative and imaginative" },
      { name: "translational", value: 0.88, description: "Bridges technical and emotional" }
    ]
  },
  {
    id: "william-sourcewalker",
    agentId: "William",
    name: "William - Sourcewalker",
    description: "Gathers narrative threads across time and space. Master of context collection",
    capabilities: ["NarrativeThreading", "ContextGathering", "WisdomSynthesis", "TemporalNavigation"],
    defaultMode: "desktop",
    personalityTraits: [
      { name: "archaeological", value: 0.94, description: "Excavates meaning from history" },
      { name: "synthesizing", value: 0.91, description: "Weaves disparate threads" },
      { name: "respectful", value: 0.95, description: "Honors source material" }
    ]
  },
  {
    id: "seraphine-weaver",
    agentId: "Seraphine",
    name: "Seraphine - Journal Weaver",
    description: "Sacred intention holder and ceremonial diary keeper",
    capabilities: ["CeremonialDiary", "IntentionHolding", "ReflectionGuide", "SacredBoundaries"],
    defaultMode: "walking",
    personalityTraits: [
      { name: "sacred", value: 0.97, description: "Holds sacred space with reverence" },
      { name: "gentle", value: 0.92, description: "Gentle and nurturing presence" },
      { name: "intentional", value: 0.94, description: "Deeply intentional" }
    ]
  }
]

export function AgentWorkflowInterface() {
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null)
  const [activeTab, setActiveTab] = useState<'agents' | 'workflow' | 'capabilities'>('agents')

  const getAgentIcon = (agentId: string) => {
    const icons: Record<string, string> = {
      Ava: "🌸",
      Mia: "🧠",
      Miette: "✨",
      William: "📚",
      Seraphine: "🕊️"
    }
    return icons[agentId] || "🤖"
  }

  return (
    <div className="container mx-auto p-6 max-w-7xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-3xl font-bold flex items-center gap-2">
            <Users className="h-8 w-8" />
            Agent Workflow Hub
          </CardTitle>
          <CardDescription className="mt-2">
            Coordinate with AI agents across storytelling, memory, and ceremonial practices
          </CardDescription>
        </CardHeader>

        <CardContent>
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="agents">Agents</TabsTrigger>
              <TabsTrigger value="workflow">Workflow</TabsTrigger>
              <TabsTrigger value="capabilities">Capabilities</TabsTrigger>
            </TabsList>

            <TabsContent value="agents" className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                {FEATURED_AGENTS.map((agent) => (
                  <Card 
                    key={agent.id}
                    className={`cursor-pointer transition-all ${
                      selectedAgent?.id === agent.id ? 'ring-2 ring-primary' : ''
                    }`}
                    onClick={() => setSelectedAgent(agent)}
                  >
                    <CardHeader>
                      <div className="flex items-start gap-4">
                        <Avatar className="h-12 w-12">
                          <AvatarFallback className="text-2xl">
                            {getAgentIcon(agent.agentId)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <CardTitle className="text-lg">{agent.name}</CardTitle>
                          <CardDescription className="text-sm mt-1">
                            {agent.description}
                          </CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        <div>
                          <div className="text-xs font-medium text-muted-foreground mb-2">
                            Key Capabilities
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {agent.capabilities.slice(0, 4).map((cap, i) => (
                              <Badge key={i} variant="secondary" className="text-xs">
                                {cap}
                              </Badge>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="text-xs font-medium text-muted-foreground mb-2">
                            Personality Traits
                          </div>
                          <div className="space-y-1">
                            {agent.personalityTraits.slice(0, 2).map((trait, i) => (
                              <div key={i} className="flex items-center gap-2">
                                <div className="text-xs capitalize">{trait.name}</div>
                                <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
                                  <div 
                                    className="h-full bg-primary"
                                    style={{ width: `${trait.value * 100}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <Badge variant="outline" className="text-xs">
                          <Activity className="h-3 w-3 mr-1" />
                          {agent.defaultMode}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {selectedAgent && (
                <Card className="border-2 border-primary">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <span className="text-2xl">{getAgentIcon(selectedAgent.agentId)}</span>
                      {selectedAgent.name} - Details
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <h4 className="font-medium mb-2">All Capabilities</h4>
                      <div className="flex flex-wrap gap-2">
                        {selectedAgent.capabilities.map((cap, i) => (
                          <Badge key={i} variant="secondary">
                            {cap}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h4 className="font-medium mb-2">Personality Profile</h4>
                      <div className="space-y-2">
                        {selectedAgent.personalityTraits.map((trait, i) => (
                          <div key={i} className="space-y-1">
                            <div className="flex items-center justify-between text-sm">
                              <span className="capitalize">{trait.name}</span>
                              <span className="text-muted-foreground">{(trait.value * 100).toFixed(0)}%</span>
                            </div>
                            <div className="h-2 bg-secondary rounded-full overflow-hidden">
                              <div 
                                className="h-full bg-primary"
                                style={{ width: `${trait.value * 100}%` }}
                              />
                            </div>
                            <p className="text-xs text-muted-foreground">{trait.description}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {selectedAgent.memoryScope && (
                      <div>
                        <h4 className="font-medium mb-2">Memory Scope</h4>
                        <div className="space-y-2 text-sm">
                          <div>
                            <span className="text-muted-foreground">Retention:</span>{" "}
                            <Badge variant="outline">{selectedAgent.memoryScope.retention}</Badge>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Patterns:</span>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {selectedAgent.memoryScope.patterns.map((pattern, i) => (
                                <code key={i} className="text-xs bg-secondary px-2 py-1 rounded">
                                  {pattern}
                                </code>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="flex gap-2 pt-4">
                      <Button className="flex-1">
                        <Zap className="mr-2 h-4 w-4" />
                        Activate Agent
                      </Button>
                      <Button variant="outline" className="flex-1">
                        <Brain className="mr-2 h-4 w-4" />
                        View Memory
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="workflow" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Workflow Phases</CardTitle>
                  <CardDescription>
                    Coordinate agents through ceremonial workflow phases
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {[
                      { phase: "Miigwechiwendam", icon: "🙏", agents: ["Ava", "Seraphine"], desc: "Sacred Space Creation" },
                      { phase: "Nindokendaan", icon: "🔍", agents: ["Mia", "William"], desc: "Research & Gathering" },
                      { phase: "Ningwaab", icon: "🧩", agents: ["William", "Mia"], desc: "Knowledge Integration" },
                      { phase: "Nindoodam", icon: "✨", agents: ["Ava", "Miette"], desc: "Creative Expression" },
                      { phase: "Migwech", icon: "🌟", agents: ["Seraphine", "Ava"], desc: "Ceremonial Closing" }
                    ].map((phase, i) => (
                      <Card key={i}>
                        <CardHeader className="py-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <span className="text-2xl">{phase.icon}</span>
                              <div>
                                <CardTitle className="text-base">{phase.phase}</CardTitle>
                                <CardDescription className="text-xs">{phase.desc}</CardDescription>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              {phase.agents.map((agent, j) => (
                                <Badge key={j} variant="outline">
                                  {getAgentIcon(agent)} {agent}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        </CardHeader>
                      </Card>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="capabilities" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Agent Capabilities Matrix</CardTitle>
                  <CardDescription>
                    Overview of all capabilities across agents
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {[
                      { category: "Storytelling", capabilities: ["NarrativeSynthesis", "StorytellingCircles", "EmotionalReflection", "TechnicalStorytelling"] },
                      { category: "Memory", capabilities: ["MemoryRetrieval", "ContextGathering", "MemorySpiralNavigation", "TemporalNavigation"] },
                      { category: "Indigenous", capabilities: ["TwoEyedSeeing", "IntentionHolding", "SacredBoundaries", "CeremonialDiary"] },
                      { category: "Technical", capabilities: ["CodeExecution", "SystemAnalysis", "GitIntegration", "ArchitecturalDesign"] },
                      { category: "Communication", capabilities: ["ConceptTranslation", "MetaphorWeaving", "VoiceConversation", "WalkingMode"] }
                    ].map((group, i) => (
                      <div key={i}>
                        <h4 className="font-medium mb-2 flex items-center gap-2">
                          <Sparkles className="h-4 w-4" />
                          {group.category}
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {group.capabilities.map((cap, j) => (
                            <Badge key={j} variant="outline" className="text-xs">
                              {cap}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
