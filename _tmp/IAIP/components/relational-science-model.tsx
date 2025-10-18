"use client"

import { useState, useRef, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Progress } from "@/components/ui/progress"

interface CircleLayer {
  id: string
  name: string
  description: string
  color: string
  radius: number
  items: string[]
  category: "core" | "responsibilities" | "methods" | "outcomes"
}

const circleData: CircleLayer[] = [
  {
    id: "core",
    name: "Core Values",
    description: "Fundamental principles at the heart of Indigenous research",
    color: "#f59e0b", // Amber
    radius: 60,
    category: "core",
    items: ["Integrity", "Reciprocity", "Humility", "Respect", "Responsibility", "Reverence"],
  },
  {
    id: "responsibilities",
    name: "Responsibilities & Commitments",
    description: "Obligations and commitments to community and knowledge",
    color: "#dc2626", // Red
    radius: 120,
    category: "responsibilities",
    items: [
      "Uphold Sovereignty",
      "Trust",
      "Accountability",
      "Data Quality",
      "Access",
      "Sustained Relationships & Support",
    ],
  },
  {
    id: "methods",
    name: "Actionable Methods & Resources",
    description: "Practical approaches and methodological frameworks",
    color: "#7c2d12", // Brown
    radius: 180,
    category: "methods",
    items: [
      "Relevance",
      "Self Determination",
      "Support Local Decision Making",
      "Utility",
      "Capacity",
      "Innovation Through Knowledge Generation",
      "Strengthen Knowledge Translation",
      "Collective Action",
    ],
  },
  {
    id: "outcomes",
    name: "Potential Outcomes",
    description: "Expected results and impacts of relational research",
    color: "#1e40af", // Blue
    radius: 240,
    category: "outcomes",
    items: [
      "Equitable Outcomes",
      "Validity",
      "Cultural Preservation",
      "Community Empowerment",
      "Knowledge Sovereignty",
      "Sustainable Practices",
    ],
  },
]

interface ResearchProject {
  id: string
  title: string
  description: string
  stage: "planning" | "active" | "analysis" | "complete"
  coreValues: string[]
  methods: string[]
  outcomes: string[]
  progress: number
}

const sampleProjects: ResearchProject[] = [
  {
    id: "1",
    title: "Traditional Ecological Knowledge Documentation",
    description: "Collaborative documentation of traditional plant medicine knowledge with community elders",
    stage: "active",
    coreValues: ["Respect", "Reciprocity", "Responsibility"],
    methods: ["Community Engagement", "Oral History", "Participatory Research"],
    outcomes: ["Knowledge Preservation", "Community Empowerment"],
    progress: 65,
  },
  {
    id: "2",
    title: "Language Revitalization Program",
    description: "Digital platform development for Indigenous language learning and preservation",
    stage: "planning",
    coreValues: ["Integrity", "Reverence", "Responsibility"],
    methods: ["Technology Integration", "Community Partnership", "Cultural Protocol"],
    outcomes: ["Cultural Preservation", "Educational Innovation"],
    progress: 25,
  },
]

export function RelationalScienceModel() {
  const [selectedLayer, setSelectedLayer] = useState<CircleLayer | null>(null)
  const [activeTab, setActiveTab] = useState("model")
  const [hoveredItem, setHoveredItem] = useState<string | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Draw the concentric circles model
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext("2d")
    if (!ctx) return

    const centerX = canvas.width / 2
    const centerY = canvas.height / 2

    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Draw concentric circles from outside to inside
    circleData
      .slice()
      .reverse()
      .forEach((layer, index) => {
        // Circle background
        ctx.fillStyle = layer.color + "20" // 20% opacity
        ctx.strokeStyle = layer.color
        ctx.lineWidth = 2

        ctx.beginPath()
        ctx.arc(centerX, centerY, layer.radius, 0, 2 * Math.PI)
        ctx.fill()
        ctx.stroke()

        // Layer label
        ctx.fillStyle = layer.color
        ctx.font = "bold 14px sans-serif"
        ctx.textAlign = "center"
        ctx.fillText(layer.name, centerX, centerY - layer.radius - 10)

        // Items around the circle
        const itemAngle = (2 * Math.PI) / layer.items.length
        layer.items.forEach((item, itemIndex) => {
          const angle = itemIndex * itemAngle - Math.PI / 2
          const x = centerX + (layer.radius - 20) * Math.cos(angle)
          const y = centerY + (layer.radius - 20) * Math.sin(angle)

          // Item background
          ctx.fillStyle = hoveredItem === item ? layer.color : layer.color + "40"
          ctx.beginPath()
          ctx.arc(x, y, 8, 0, 2 * Math.PI)
          ctx.fill()

          // Item text
          ctx.fillStyle = "#374151"
          ctx.font = "10px sans-serif"
          ctx.textAlign = "center"

          // Split long text
          const words = item.split(" ")
          if (words.length > 2) {
            ctx.fillText(words.slice(0, 2).join(" "), x, y - 15)
            ctx.fillText(words.slice(2).join(" "), x, y - 5)
          } else {
            ctx.fillText(item, x, y - 10)
          }
        })
      })

    // Center spiral
    ctx.strokeStyle = "#6366f1"
    ctx.lineWidth = 3
    ctx.beginPath()
    for (let i = 0; i < 100; i++) {
      const angle = i * 0.3
      const radius = i * 0.5
      const x = centerX + radius * Math.cos(angle)
      const y = centerY + radius * Math.sin(angle)

      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }, [hoveredItem])

  return (
    <div className="space-y-8">
      {/* Introduction */}
      <div className="text-center space-y-4">
        <h2 className="text-3xl font-bold text-foreground text-balance">
          Relational Science Model for Indigenous Research
        </h2>
        <p className="text-lg text-muted-foreground max-w-3xl mx-auto text-pretty">
          A comprehensive framework that places core values at the center, surrounded by concentric circles of
          responsibilities, methods, and potential outcomes for Indigenous research methodologies.
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="model">Interactive Model</TabsTrigger>
          <TabsTrigger value="layers">Layer Details</TabsTrigger>
          <TabsTrigger value="projects">Research Projects</TabsTrigger>
          <TabsTrigger value="assessment">Self-Assessment</TabsTrigger>
        </TabsList>

        <TabsContent value="model" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <span className="text-2xl">🌀</span>
                <span>Concentric Circles Model</span>
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Interactive visualization of the relational science framework. Click on layers to explore details.
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid lg:grid-cols-2 gap-8">
                {/* Canvas Visualization */}
                <div className="space-y-4">
                  <canvas
                    ref={canvasRef}
                    width={500}
                    height={500}
                    className="w-full max-w-full h-auto border border-border rounded-lg bg-muted/10"
                  />

                  {/* Legend */}
                  <div className="grid grid-cols-2 gap-2">
                    {circleData.map((layer) => (
                      <div
                        key={layer.id}
                        className="flex items-center space-x-2 p-2 rounded cursor-pointer hover:bg-muted/50"
                        onClick={() => setSelectedLayer(layer)}
                      >
                        <div className="w-4 h-4 rounded-full" style={{ backgroundColor: layer.color }} />
                        <span className="text-sm font-medium">{layer.name}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Layer Details */}
                <div className="space-y-4">
                  {selectedLayer ? (
                    <Card>
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <CardTitle className="flex items-center space-x-2">
                            <div className="w-6 h-6 rounded-full" style={{ backgroundColor: selectedLayer.color }} />
                            <span>{selectedLayer.name}</span>
                          </CardTitle>
                          <Button variant="ghost" size="sm" onClick={() => setSelectedLayer(null)}>
                            ✕
                          </Button>
                        </div>
                        <p className="text-sm text-muted-foreground">{selectedLayer.description}</p>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-3">
                          <h4 className="font-medium text-foreground">Components:</h4>
                          <div className="grid gap-2">
                            {selectedLayer.items.map((item, index) => (
                              <div
                                key={index}
                                className="flex items-center space-x-3 p-2 bg-muted/30 rounded"
                                onMouseEnter={() => setHoveredItem(item)}
                                onMouseLeave={() => setHoveredItem(null)}
                              >
                                <div
                                  className="w-3 h-3 rounded-full"
                                  style={{ backgroundColor: selectedLayer.color }}
                                />
                                <span className="text-sm">{item}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ) : (
                    <Card className="h-full flex items-center justify-center">
                      <div className="text-center space-y-4">
                        <div className="text-4xl">🔬</div>
                        <p className="text-muted-foreground">
                          Select a layer from the model or legend to explore its components
                        </p>
                      </div>
                    </Card>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="layers" className="space-y-6">
          <div className="grid gap-6">
            {circleData.map((layer) => (
              <Card key={layer.id}>
                <CardHeader>
                  <div className="flex items-center space-x-3">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold"
                      style={{ backgroundColor: layer.color }}
                    >
                      {layer.category === "core"
                        ? "💎"
                        : layer.category === "responsibilities"
                          ? "🤝"
                          : layer.category === "methods"
                            ? "🛠️"
                            : "🎯"}
                    </div>
                    <div>
                      <CardTitle>{layer.name}</CardTitle>
                      <p className="text-sm text-muted-foreground">{layer.description}</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {layer.items.map((item, index) => (
                      <Badge
                        key={index}
                        variant="outline"
                        className="justify-start p-2 h-auto"
                        style={{ borderColor: layer.color, color: layer.color }}
                      >
                        {item}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="projects" className="space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-semibold text-foreground">Research Projects</h3>
              <Button>Add New Project</Button>
            </div>

            <div className="grid gap-6">
              {sampleProjects.map((project) => (
                <Card key={project.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle>{project.title}</CardTitle>
                        <p className="text-sm text-muted-foreground mt-1">{project.description}</p>
                      </div>
                      <Badge
                        variant={
                          project.stage === "active"
                            ? "default"
                            : project.stage === "complete"
                              ? "secondary"
                              : project.stage === "analysis"
                                ? "outline"
                                : "secondary"
                        }
                      >
                        {project.stage}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium">Progress</span>
                        <span className="text-sm text-muted-foreground">{project.progress}%</span>
                      </div>
                      <Progress value={project.progress} className="h-2" />
                    </div>

                    <div className="grid md:grid-cols-3 gap-4">
                      <div>
                        <h4 className="text-sm font-medium text-foreground mb-2">Core Values</h4>
                        <div className="space-y-1">
                          {project.coreValues.map((value, i) => (
                            <Badge key={i} variant="outline" className="text-xs">
                              {value}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      <div>
                        <h4 className="text-sm font-medium text-foreground mb-2">Methods</h4>
                        <div className="space-y-1">
                          {project.methods.map((method, i) => (
                            <Badge key={i} variant="secondary" className="text-xs">
                              {method}
                            </Badge>
                          ))}
                        </div>
                      </div>

                      <div>
                        <h4 className="text-sm font-medium text-foreground mb-2">Expected Outcomes</h4>
                        <div className="space-y-1">
                          {project.outcomes.map((outcome, i) => (
                            <Badge key={i} variant="outline" className="text-xs">
                              {outcome}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="assessment" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Relational Science Self-Assessment</CardTitle>
              <p className="text-sm text-muted-foreground">
                Evaluate your research project against the relational science framework
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              {circleData.map((layer) => (
                <div key={layer.id} className="space-y-3">
                  <div className="flex items-center space-x-3">
                    <div className="w-6 h-6 rounded-full" style={{ backgroundColor: layer.color }} />
                    <h4 className="font-medium text-foreground">{layer.name}</h4>
                  </div>

                  <div className="grid gap-2 pl-9">
                    {layer.items.map((item, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-muted/30 rounded">
                        <span className="text-sm">{item}</span>
                        <div className="flex space-x-1">
                          {[1, 2, 3, 4, 5].map((rating) => (
                            <button
                              key={rating}
                              className="w-6 h-6 rounded-full border border-border hover:bg-primary hover:text-primary-foreground transition-colors"
                            >
                              {rating}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

              <div className="pt-4 border-t border-border">
                <Button className="w-full">Generate Assessment Report</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
