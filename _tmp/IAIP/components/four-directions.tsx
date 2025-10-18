"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TouchFeedback, SwipeGesture, LongPress } from "@/components/touch-interactions"

interface Direction {
  name: string
  indigenous: string
  location: string
  focus: string
  description: string
  color: string
  bgColor: string
  activities: string[]
  teachings: string[]
  practices: string[]
  position: { top?: string; bottom?: string; left?: string; right?: string }
}

const directions: Direction[] = [
  {
    name: "North",
    indigenous: "Siihasin",
    location: "Dibé Nitsáá (Mt. Hesperus)",
    focus: "ASSURANCE/REFLECTION",
    description:
      "The direction of wisdom, reflection, and evaluation. Here we practice autoethnography, storytelling, and assess our journey's results with accountability.",
    color: "text-slate-700",
    bgColor: "bg-slate-100 border-slate-300",
    activities: ["Ground Surveys", "Archival Work", "Accountability", "One's Journey", "Genealogical Knowledge"],
    teachings: [
      "Wisdom comes through reflection and experience",
      "Stories carry the medicine of our ancestors",
      "Accountability strengthens the community",
      "Each person's journey contributes to the whole",
    ],
    practices: [
      "Daily reflection and journaling",
      "Storytelling circles and oral history",
      "Community accountability processes",
      "Genealogical research and connection",
    ],
    position: { top: "0", left: "50%", transform: "translateX(-50%)" },
  },
  {
    name: "East",
    indigenous: "Nitsáhákees",
    location: "Sis Naajini (Mt. Blanca)",
    focus: "THINKING",
    description:
      "The direction of new beginnings, thinking, and spiritual connection. Here we develop our sense of place and understanding through prayer and intention.",
    color: "text-blue-700",
    bgColor: "bg-blue-100 border-blue-300",
    activities: ["Prayer", "Intentions", "Ontology", "Epistemology"],
    teachings: [
      "Every day is a new beginning",
      "Thinking must be grounded in spirit",
      "Place shapes understanding",
      "Intention guides action",
    ],
    practices: [
      "Morning prayers and meditation",
      "Setting daily intentions",
      "Place-based learning",
      "Philosophical inquiry",
    ],
    position: { top: "50%", right: "0", transform: "translateY(-50%)" },
  },
  {
    name: "South",
    indigenous: "Nahat'á",
    location: "Tsoodzil (Mt. Taylor)",
    focus: "PLANNING",
    description:
      "The direction of growth, planning, and organization. Here we develop our minds, create methodologies, and build relationships through ceremony.",
    color: "text-cyan-700",
    bgColor: "bg-cyan-100 border-cyan-300",
    activities: ["Ceremony", "Ideology/Values", "Relationships"],
    teachings: [
      "Growth requires careful planning",
      "Ceremony connects us to purpose",
      "Values guide our decisions",
      "Relationships are the foundation",
    ],
    practices: [
      "Ceremonial planning and preparation",
      "Values clarification exercises",
      "Relationship building activities",
      "Methodological development",
    ],
    position: { bottom: "0", left: "50%", transform: "translateX(-50%)" },
  },
  {
    name: "West",
    indigenous: "Iina",
    location: "Dook'o'oosłííd (San Francisco Peaks)",
    focus: "LIVING",
    description:
      "The direction of action, living, and connection to place. Here we engage in the doing, practice reciprocity, and find relevance in our methods.",
    color: "text-yellow-700",
    bgColor: "bg-yellow-100 border-yellow-300",
    activities: ["Reciprocity", "Relevance", "Methods", "Connection to Place"],
    teachings: [
      "Knowledge must be lived and practiced",
      "Reciprocity maintains balance",
      "Methods must be relevant to community",
      "Place teaches us how to be",
    ],
    practices: [
      "Community service and giving back",
      "Land-based learning activities",
      "Practical skill development",
      "Cultural practice maintenance",
    ],
    position: { top: "50%", left: "0", transform: "translateY(-50%)" },
  },
]

const centerConcepts = [
  { name: "K'é", description: "Kinship and relationship system" },
  { name: "SNBH", description: "Sa'ah Naagháí Bik'eh Hózhóón - Living in harmony" },
  { name: "Hózhó", description: "Beauty, balance, and harmony" },
]

export function FourDirections() {
  const [selectedDirection, setSelectedDirection] = useState<Direction | null>(null)
  const [activeTab, setActiveTab] = useState("overview")

  const handleDirectionSwipe = (direction: "left" | "right") => {
    if (!selectedDirection) return

    const currentIndex = directions.findIndex((d) => d.name === selectedDirection.name)
    let newIndex

    if (direction === "left") {
      newIndex = currentIndex > 0 ? currentIndex - 1 : directions.length - 1
    } else {
      newIndex = currentIndex < directions.length - 1 ? currentIndex + 1 : 0
    }

    setSelectedDirection(directions[newIndex])
  }

  return (
    <div className="space-y-8 lg:space-y-12">
      {/* Introduction */}
      <div className="text-center space-y-4">
        <h2 className="text-2xl lg:text-4xl font-bold text-foreground text-balance">
          Four Directions Knowledge Framework
        </h2>
        <p className="text-lg lg:text-xl text-muted-foreground max-w-3xl mx-auto text-pretty">
          Navigate through the sacred directions, each offering unique perspectives and methodologies for Indigenous
          knowledge systems. This framework guides research, learning, and spiritual practice.
        </p>
      </div>

      {/* Interactive Circular Layout */}
      <div className="relative w-full max-w-5xl mx-auto">
        {/* Mobile: Stack directions vertically with touch interactions */}
        <div className="block lg:hidden space-y-4">
          {directions.map((direction, index) => (
            <TouchFeedback key={index}>
              <LongPress
                onLongPress={() => {
                  setSelectedDirection(direction)
                  setActiveTab("teachings") // Jump to teachings on long press
                }}
              >
                <Card
                  className={`cursor-pointer transition-all hover:shadow-lg hover:scale-[1.02] ${
                    selectedDirection?.name === direction.name ? "ring-2 ring-primary shadow-lg scale-[1.02]" : ""
                  } ${direction.bgColor}`}
                  onClick={() => setSelectedDirection(direction)}
                >
                  <CardHeader className="text-center pb-3">
                    <div className="flex items-center justify-center space-x-2 mb-2">
                      <div
                        className={`w-6 h-6 rounded-full ${direction.color.replace("text-", "bg-").replace("-700", "-500")}`}
                      />
                      <CardTitle className={`text-lg ${direction.color}`}>{direction.name}</CardTitle>
                    </div>
                    <Badge variant="outline" className="text-xs mx-auto">
                      {direction.indigenous}
                    </Badge>
                    <p className="text-xs text-muted-foreground mt-1">{direction.location}</p>
                  </CardHeader>
                  <CardContent className="text-center">
                    <p className={`font-semibold text-sm mb-2 ${direction.color}`}>{direction.focus}</p>
                    <p className="text-xs text-muted-foreground">{direction.description}</p>
                  </CardContent>
                </Card>
              </LongPress>
            </TouchFeedback>
          ))}
        </div>

        {/* Desktop: Circular layout with touch interactions */}
        <div className="hidden lg:block relative w-full h-[600px] bg-muted/20 rounded-full border-2 border-muted">
          {/* Direction Cards positioned around the circle */}
          {directions.map((direction, index) => (
            <div key={index} className="absolute" style={direction.position}>
              <TouchFeedback>
                <LongPress
                  onLongPress={() => {
                    setSelectedDirection(direction)
                    setActiveTab("practices") // Jump to practices on long press
                  }}
                >
                  <Card
                    className={`w-56 cursor-pointer transition-all hover:shadow-lg hover:scale-105 ${
                      selectedDirection?.name === direction.name ? "ring-2 ring-primary shadow-lg scale-105" : ""
                    } ${direction.bgColor}`}
                    onClick={() => setSelectedDirection(direction)}
                  >
                    <CardHeader className="text-center pb-3">
                      <div className="flex items-center justify-center space-x-2 mb-2">
                        <div
                          className={`w-6 h-6 rounded-full ${direction.color.replace("text-", "bg-").replace("-700", "-500")}`}
                        />
                        <CardTitle className={`text-lg ${direction.color}`}>{direction.name}</CardTitle>
                      </div>
                      <Badge variant="outline" className="text-xs mx-auto">
                        {direction.indigenous}
                      </Badge>
                      <p className="text-xs text-muted-foreground mt-1">{direction.location}</p>
                    </CardHeader>
                    <CardContent className="text-center">
                      <p className={`font-semibold text-sm mb-2 ${direction.color}`}>{direction.focus}</p>
                      <p className="text-xs text-muted-foreground line-clamp-3">{direction.description}</p>
                    </CardContent>
                  </Card>
                </LongPress>
              </TouchFeedback>
            </div>
          ))}

          {/* Center Circle with Core Concepts */}
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
            <Card className="w-48 h-48 rounded-full bg-primary/5 border-2 border-primary/20 flex items-center justify-center">
              <div className="text-center space-y-2">
                <span className="text-4xl block">🌀</span>
                {centerConcepts.map((concept, i) => (
                  <div key={i} className="space-y-1">
                    <p className="text-sm font-bold text-primary">{concept.name}</p>
                    {i < centerConcepts.length - 1 && <div className="w-8 h-px bg-primary/30 mx-auto" />}
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Connecting Lines */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            <defs>
              <pattern id="spiral" patternUnits="userSpaceOnUse" width="20" height="20">
                <circle cx="10" cy="10" r="1" fill="currentColor" className="text-primary/20" />
              </pattern>
            </defs>
            <circle
              cx="50%"
              cy="50%"
              r="120"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="5,5"
              className="text-primary/30"
            />
            <circle
              cx="50%"
              cy="50%"
              r="180"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="3,7"
              className="text-muted-foreground/20"
            />
          </svg>
        </div>
      </div>

      {/* Direction Details Panel with Swipe Navigation */}
      {selectedDirection && (
        <SwipeGesture
          onSwipeLeft={() => handleDirectionSwipe("left")}
          onSwipeRight={() => handleDirectionSwipe("right")}
        >
          <Card className="max-w-4xl mx-auto">
            <CardHeader className={`${selectedDirection.bgColor}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3 lg:space-x-4">
                  <div
                    className={`w-10 h-10 lg:w-12 lg:h-12 rounded-full ${selectedDirection.color.replace("text-", "bg-").replace("-700", "-500")} flex items-center justify-center`}
                  >
                    <span className="text-white font-bold text-lg lg:text-xl">{selectedDirection.name.charAt(0)}</span>
                  </div>
                  <div>
                    <CardTitle className={`text-lg lg:text-2xl ${selectedDirection.color}`}>
                      {selectedDirection.name} - {selectedDirection.indigenous}
                    </CardTitle>
                    <p className="text-sm lg:text-base text-muted-foreground">{selectedDirection.location}</p>
                    <Badge variant="secondary" className="mt-1">
                      {selectedDirection.focus}
                    </Badge>
                  </div>
                </div>
                <TouchFeedback>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedDirection(null)}>
                    ✕
                  </Button>
                </TouchFeedback>
              </div>
              <div className="text-center mt-2">
                <p className="text-xs text-muted-foreground">
                  Swipe left/right to navigate directions • Long press cards for quick access
                </p>
              </div>
            </CardHeader>

            <CardContent className="p-4 lg:p-6">
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="grid w-full grid-cols-2 lg:grid-cols-4 mb-4 sm:mb-6">
                  <TabsTrigger value="overview" className="text-xs lg:text-sm px-2 py-2.5">
                    Overview
                  </TabsTrigger>
                  <TabsTrigger value="teachings" className="text-xs lg:text-sm px-2 py-2.5">
                    Teachings
                  </TabsTrigger>
                  <TabsTrigger value="practices" className="text-xs lg:text-sm px-2 py-2.5">
                    Practices
                  </TabsTrigger>
                  <TabsTrigger value="activities" className="text-xs lg:text-sm px-2 py-2.5">
                    Activities
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="space-y-4 mt-6 sm:mt-4">
                  <div>
                    <h4 className="font-semibold text-foreground mb-2">Description</h4>
                    <p className="text-muted-foreground">{selectedDirection.description}</p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-foreground mb-2">Focus Area</h4>
                    <Badge variant="outline" className="text-sm">
                      {selectedDirection.focus}
                    </Badge>
                  </div>
                </TabsContent>

                <TabsContent value="teachings" className="space-y-4 mt-6 sm:mt-4">
                  <h4 className="font-semibold text-foreground mb-3">Core Teachings</h4>
                  <div className="grid gap-3">
                    {selectedDirection.teachings.map((teaching, i) => (
                      <div key={i} className="flex items-start space-x-3 p-3 bg-muted/50 rounded-lg">
                        <div
                          className={`w-2 h-2 rounded-full mt-2 ${selectedDirection.color.replace("text-", "bg-").replace("-700", "-500")}`}
                        />
                        <p className="text-foreground">{teaching}</p>
                      </div>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="practices" className="space-y-4 mt-6 sm:mt-4">
                  <h4 className="font-semibold text-foreground mb-3">Recommended Practices</h4>
                  <div className="grid gap-3">
                    {selectedDirection.practices.map((practice, i) => (
                      <div key={i} className="flex items-start space-x-3 p-3 border border-border rounded-lg">
                        <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center mt-0.5">
                          <span className="text-xs font-bold text-primary">{i + 1}</span>
                        </div>
                        <p className="text-foreground">{practice}</p>
                      </div>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="activities" className="space-y-4 mt-6 sm:mt-4">
                  <h4 className="font-semibold text-foreground mb-3">Key Activities</h4>
                  <div className="flex flex-wrap gap-2">
                    {selectedDirection.activities.map((activity, i) => (
                      <Badge key={i} variant="secondary" className="text-sm px-3 py-1">
                        {activity}
                      </Badge>
                    ))}
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </SwipeGesture>
      )}

      {/* Summary Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {directions.map((direction, index) => (
          <TouchFeedback key={index}>
            <Card
              className={`hover:shadow-lg transition-all cursor-pointer ${direction.bgColor}`}
              onClick={() => setSelectedDirection(direction)}
            >
              <CardHeader className="text-center">
                <div
                  className={`w-6 h-6 lg:w-8 lg:h-8 rounded-full ${direction.color.replace("text-", "bg-").replace("-700", "-500")} mx-auto mb-2`}
                />
                <CardTitle className={`text-base lg:text-lg ${direction.color}`}>{direction.name}</CardTitle>
                <Badge variant="outline" className="text-xs">
                  {direction.indigenous}
                </Badge>
              </CardHeader>
              <CardContent className="text-center">
                <p className={`font-medium text-sm mb-2 ${direction.color}`}>{direction.focus}</p>
                <div className="flex flex-wrap gap-1 justify-center">
                  {direction.activities.slice(0, 2).map((activity, i) => (
                    <Badge key={i} variant="outline" className="text-xs">
                      {activity}
                    </Badge>
                  ))}
                  {direction.activities.length > 2 && (
                    <Badge variant="outline" className="text-xs">
                      +{direction.activities.length - 2}
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          </TouchFeedback>
        ))}
      </div>
    </div>
  )
}
