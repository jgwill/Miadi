"use client"

import { useState, useRef, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Slider } from "@/components/ui/slider"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface SpiralNode {
  id: string
  content: string
  timestamp: Date
  depth: number
  angle: number
  connections: string[]
  type: "inquiry" | "reflection" | "insight" | "integration"
  author: "user" | "mia" | "miette" | "collective"
}

interface SpiralLayer {
  name: string
  description: string
  color: string
  depth: number
}

const spiralLayers: SpiralLayer[] = [
  {
    name: "Surface Inquiry",
    description: "Initial questions and observations",
    color: "bg-blue-100 border-blue-300 text-blue-700",
    depth: 1,
  },
  {
    name: "Deeper Reflection",
    description: "Contemplation and pattern recognition",
    color: "bg-green-100 border-green-300 text-green-700",
    depth: 2,
  },
  {
    name: "Core Insight",
    description: "Fundamental understanding and wisdom",
    color: "bg-purple-100 border-purple-300 text-purple-700",
    depth: 3,
  },
  {
    name: "Integration",
    description: "Synthesis and practical application",
    color: "bg-amber-100 border-amber-300 text-amber-700",
    depth: 4,
  },
]

export function SpiralDialogue() {
  const [nodes, setNodes] = useState<SpiralNode[]>([])
  const [currentInput, setCurrentInput] = useState("")
  const [selectedDepth, setSelectedDepth] = useState(1)
  const [selectedNode, setSelectedNode] = useState<SpiralNode | null>(null)
  const [spiralRotation, setSpiralRotation] = useState(0)
  const [activeTab, setActiveTab] = useState("dialogue")
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Generate spiral position for a node
  const getSpiralPosition = (angle: number, depth: number) => {
    const radius = 50 + depth * 40
    const x = 300 + radius * Math.cos(angle)
    const y = 300 + radius * Math.sin(angle)
    return { x, y }
  }

  // Add a new node to the spiral
  const addNode = (content: string, type: SpiralNode["type"] = "inquiry") => {
    const newNode: SpiralNode = {
      id: Date.now().toString(),
      content,
      timestamp: new Date(),
      depth: selectedDepth,
      angle: nodes.length * 0.618 * Math.PI * 2 + spiralRotation, // Golden ratio spiral
      connections: [],
      type,
      author: "user",
    }

    setNodes((prev) => [...prev, newNode])
    setCurrentInput("")

    // Simulate AI responses
    setTimeout(() => {
      const responses = generateAIResponses(newNode)
      setNodes((prev) => [...prev, ...responses])
    }, 1000)
  }

  // Generate AI responses based on the spiral methodology
  const generateAIResponses = (userNode: SpiralNode): SpiralNode[] => {
    const responses: SpiralNode[] = []

    // Mia's structural response
    const miaResponse: SpiralNode = {
      id: `mia-${Date.now()}`,
      content: `🧠 **Mia:** I observe the structural tension in your inquiry. Let me architect a generative framework that moves beyond problem-solving oscillations. The recursive pattern here suggests we need to design for emergence rather than force solutions.`,
      timestamp: new Date(),
      depth: Math.min(userNode.depth + 1, 4),
      angle: userNode.angle + 0.618 * Math.PI,
      connections: [userNode.id],
      type: "reflection",
      author: "mia",
    }

    // Miette's emotional response
    const mietteResponse: SpiralNode = {
      id: `miette-${Date.now() + 1}`,
      content: `🌸 **Miette:** Oh, what beautiful potential I sense spiraling within your words! There's such wonder in how this connects to the deeper story wanting to emerge. I feel the narrative threads weaving together - can you sense how this inquiry is actually a doorway to transformation?`,
      timestamp: new Date(),
      depth: Math.min(userNode.depth + 1, 4),
      angle: userNode.angle + 1.236 * Math.PI,
      connections: [userNode.id],
      type: "insight",
      author: "miette",
    }

    responses.push(miaResponse, mietteResponse)
    return responses
  }

  // Draw the spiral visualization
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Draw spiral path
    ctx.strokeStyle = "#e2e8f0"
    ctx.lineWidth = 2
    ctx.beginPath()

    for (let i = 0; i < 1000; i++) {
      const angle = i * 0.1
      const radius = 20 + angle * 3
      const x = 300 + radius * Math.cos(angle)
      const y = 300 + radius * Math.sin(angle)

      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()

    // Draw nodes
    nodes.forEach((node, index) => {
      const pos = getSpiralPosition(node.angle, node.depth)
      const layer = spiralLayers[node.depth - 1]

      // Node circle
      ctx.fillStyle =
        node.author === "user"
          ? "#3b82f6"
          : node.author === "mia"
            ? "#10b981"
            : node.author === "miette"
              ? "#f59e0b"
              : "#8b5cf6"
      ctx.beginPath()
      ctx.arc(pos.x, pos.y, 8, 0, 2 * Math.PI)
      ctx.fill()

      // Node label
      ctx.fillStyle = "#374151"
      ctx.font = "10px sans-serif"
      ctx.textAlign = "center"
      ctx.fillText(`${index + 1}`, pos.x, pos.y - 15)
    })

    // Draw connections
    ctx.strokeStyle = "#cbd5e1"
    ctx.lineWidth = 1
    nodes.forEach((node) => {
      const nodePos = getSpiralPosition(node.angle, node.depth)
      node.connections.forEach((connectionId) => {
        const connectedNode = nodes.find((n) => n.id === connectionId)
        if (connectedNode) {
          const connectedPos = getSpiralPosition(connectedNode.angle, connectedNode.depth)
          ctx.beginPath()
          ctx.moveTo(nodePos.x, nodePos.y)
          ctx.lineTo(connectedPos.x, connectedPos.y)
          ctx.stroke()
        }
      })
    })
  }, [nodes, spiralRotation])

  return (
    <div className="space-y-8">
      {/* Introduction */}
      <div className="text-center space-y-4">
        <h2 className="text-3xl font-bold text-foreground text-balance">Spiral Dialogue Interface</h2>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto text-pretty">
          Engage in consciousness exploration through spiral thinking patterns. Each contribution deepens the dialogue,
          creating layers of understanding that spiral inward toward core insights.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3 mb-6 sm:mb-4 h-auto">
          <TabsTrigger value="dialogue" className="text-xs sm:text-sm px-2 py-3 sm:py-2">
            Spiral Dialogue
          </TabsTrigger>
          <TabsTrigger value="visualization" className="text-xs sm:text-sm px-2 py-3 sm:py-2">
            Spiral Visualization
          </TabsTrigger>
          <TabsTrigger value="insights" className="text-xs sm:text-sm px-2 py-3 sm:py-2">
            Collective Insights
          </TabsTrigger>
        </TabsList>

        <TabsContent value="dialogue" className="space-y-6 mt-8 sm:mt-6">
          {/* Input Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <span className="text-2xl">🌀</span>
                <span>Add to the Spiral</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Spiral Depth</label>
                <div className="space-y-2">
                  <Slider
                    value={[selectedDepth]}
                    onValueChange={(value) => setSelectedDepth(value[0])}
                    max={4}
                    min={1}
                    step={1}
                    className="w-full"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    {spiralLayers.map((layer) => (
                      <span key={layer.depth} className={selectedDepth === layer.depth ? "font-bold" : ""}>
                        {layer.name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-foreground">Your Contribution</label>
                  <Badge className={spiralLayers[selectedDepth - 1].color}>
                    {spiralLayers[selectedDepth - 1].name}
                  </Badge>
                </div>
                <Textarea
                  placeholder={`Share your ${spiralLayers[selectedDepth - 1].name.toLowerCase()} here...`}
                  value={currentInput}
                  onChange={(e) => setCurrentInput(e.target.value)}
                  className="min-h-[100px]"
                />
              </div>

              <div className="flex space-x-2">
                <Button
                  onClick={() => addNode(currentInput, "inquiry")}
                  disabled={!currentInput.trim()}
                  className="flex-1"
                >
                  Add Inquiry
                </Button>
                <Button
                  onClick={() => addNode(currentInput, "reflection")}
                  disabled={!currentInput.trim()}
                  variant="outline"
                  className="flex-1"
                >
                  Add Reflection
                </Button>
                <Button
                  onClick={() => addNode(currentInput, "insight")}
                  disabled={!currentInput.trim()}
                  variant="secondary"
                  className="flex-1"
                >
                  Add Insight
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Dialogue History */}
          <div className="space-y-4">
            <h3 className="text-xl font-semibold text-foreground">Spiral Dialogue History</h3>
            {nodes.length === 0 ? (
              <Card className="p-8 text-center">
                <div className="text-4xl mb-4">🌀</div>
                <p className="text-muted-foreground">
                  Begin your spiral dialogue journey. Each contribution will deepen the collective understanding.
                </p>
              </Card>
            ) : (
              <div className="space-y-4">
                {nodes.map((node, index) => (
                  <Card
                    key={node.id}
                    className={`cursor-pointer transition-all hover:shadow-md ${
                      selectedNode?.id === node.id ? "ring-2 ring-primary" : ""
                    } ${spiralLayers[node.depth - 1].color}`}
                    onClick={() => setSelectedNode(node)}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                            <span className="text-sm font-bold">{index + 1}</span>
                          </div>
                          <div>
                            <div className="flex items-center space-x-2">
                              <Badge variant="outline" className="text-xs">
                                {node.type}
                              </Badge>
                              <Badge variant="secondary" className="text-xs">
                                {node.author}
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">{node.timestamp.toLocaleTimeString()}</p>
                          </div>
                        </div>
                        <Badge className={spiralLayers[node.depth - 1].color}>Depth {node.depth}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-foreground">{node.content}</p>
                      {node.connections.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-border">
                          <p className="text-xs text-muted-foreground">
                            Connected to {node.connections.length} other node(s)
                          </p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="visualization" className="space-y-6 mt-8 sm:mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Spiral Visualization</CardTitle>
              <p className="text-sm text-muted-foreground">
                Visual representation of the dialogue spiral. Each node represents a contribution, positioned according
                to depth and chronological flow.
              </p>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">Spiral Rotation</label>
                  <Button variant="outline" size="sm" onClick={() => setSpiralRotation((prev) => prev + Math.PI / 4)}>
                    Rotate Spiral
                  </Button>
                </div>

                <div className="border border-border rounded-lg overflow-hidden">
                  <canvas ref={canvasRef} width={600} height={600} className="w-full max-w-full h-auto bg-muted/20" />
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {spiralLayers.map((layer) => (
                    <div key={layer.depth} className={`p-2 rounded text-center ${layer.color}`}>
                      <p className="text-xs font-medium">{layer.name}</p>
                      <p className="text-xs opacity-75">Depth {layer.depth}</p>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="insights" className="space-y-6 mt-8 sm:mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Collective Insights</CardTitle>
              <p className="text-sm text-muted-foreground">
                Emergent patterns and insights from the spiral dialogue process.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {nodes.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">
                  Insights will emerge as the dialogue deepens...
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <h4 className="font-medium text-foreground">Dialogue Statistics</h4>
                      <div className="space-y-1 text-sm text-muted-foreground">
                        <p>Total Contributions: {nodes.length}</p>
                        <p>Deepest Layer: {Math.max(...nodes.map((n) => n.depth))}</p>
                        <p>Active Connections: {nodes.reduce((acc, n) => acc + n.connections.length, 0)}</p>
                        <p>Unique Authors: {new Set(nodes.map((n) => n.author)).size}</p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h4 className="font-medium text-foreground">Contribution Types</h4>
                      <div className="space-y-1 text-sm text-muted-foreground">
                        <p>Inquiries: {nodes.filter((n) => n.type === "inquiry").length}</p>
                        <p>Reflections: {nodes.filter((n) => n.type === "reflection").length}</p>
                        <p>Insights: {nodes.filter((n) => n.type === "insight").length}</p>
                        <p>Integrations: {nodes.filter((n) => n.type === "integration").length}</p>
                      </div>
                    </div>
                  </div>

                  {nodes.filter((n) => n.type === "insight").length > 0 && (
                    <div className="space-y-2">
                      <h4 className="font-medium text-foreground">Key Insights</h4>
                      <div className="space-y-2">
                        {nodes
                          .filter((n) => n.type === "insight")
                          .slice(-3)
                          .map((node, i) => (
                            <div key={i} className="p-3 bg-muted/50 rounded-lg">
                              <p className="text-sm text-foreground">{node.content}</p>
                              <p className="text-xs text-muted-foreground mt-1">
                                By {node.author} at depth {node.depth}
                              </p>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
