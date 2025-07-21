"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { PerformanceMode } from "@/app/api/narrative-performance/route"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import NarrativePerformanceControls from "@/app/components/narrative-performance-controls"
import AudioGenerationControls from "@/app/components/audio-generation-controls"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { AlertCircle } from "lucide-react"

export default function NarrativePerformancePage() {
  const [narrativeKey, setNarrativeKey] = useState("")
  const [performanceMode, setPerformanceMode] = useState<PerformanceMode>(PerformanceMode.EMOTIONAL_STORYTELLING)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  // Check for session ID in URL on initial load
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search)
    const sid = urlParams.get("sessionId")
    if (sid) {
      setSessionId(sid)
    }
  }, [])

  // Create a new performance session
  const createPerformanceSession = async () => {
    try {
      setLoading(true)
      setError(null)

      // Validate inputs
      if (!narrativeKey.trim()) {
        setError("Please enter a narrative key")
        return
      }

      // Create performance session
      const response = await fetch("/api/narrative-performance", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          narrativeKey,
          mode: performanceMode,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || `Error: ${response.statusText}`)
      }

      const data = await response.json()
      setSessionId(data.session.sessionId)

      // Update URL with session ID for sharing
      const url = new URL(window.location.href)
      url.searchParams.set("sessionId", data.session.sessionId)
      window.history.pushState({}, "", url)

      // Initialize the performance
      await fetch(`/api/narrative-performance/initialize`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sessionId: data.session.sessionId,
        }),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setLoading(false)
    }
  }

  // Handle performance status change
  const handleStatusChange = (status: string) => {
    // You can add additional logic here if needed
    console.log(`Performance status changed to: ${status}`)
  }

  return (
    <main className="flex min-h-screen flex-col items-center p-4 bg-gray-950 text-white">
      <div className="w-full max-w-4xl">
        <h1 className="text-2xl font-bold mb-6 text-center">Narrative Performance</h1>

        {!sessionId ? (
          <Card className="bg-gray-900 border-gray-800 text-white">
            <CardHeader>
              <CardTitle>Create New Performance</CardTitle>
              <CardDescription className="text-gray-400">
                Transform written narratives into immersive audio performances with customizable emotional modulation.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="narrative-key" className="text-gray-300">
                  Narrative Key
                </Label>
                <Input
                  id="narrative-key"
                  placeholder="Enter Redis key for the narrative (e.g., redstones:narrative:123)"
                  value={narrativeKey}
                  onChange={(e) => setNarrativeKey(e.target.value)}
                  className="bg-gray-800 border-gray-700 text-white"
                />
                <p className="text-xs text-gray-400">
                  Enter the Redis key where your narrative is stored. The narrative should follow the AVEN Invocation
                  Template structure.
                </p>
              </div>

              <div className="space-y-2">
                <Label className="text-gray-300">Performance Mode</Label>
                <RadioGroup
                  value={performanceMode}
                  onValueChange={(value) => setPerformanceMode(value as PerformanceMode)}
                  className="grid grid-cols-1 gap-4 pt-2"
                >
                  <div className="flex items-start space-x-3">
                    <RadioGroupItem value={PerformanceMode.SOFT_RITUAL} id="soft-ritual" />
                    <div className="grid gap-1.5">
                      <Label htmlFor="soft-ritual" className="font-medium text-gray-300">
                        Very Soft Ritual Mode
                      </Label>
                      <p className="text-sm text-gray-400">
                        Meditative, whispered delivery with extended pauses. Ideal for personal meditation and deep
                        listening.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-3">
                    <RadioGroupItem value={PerformanceMode.EMOTIONAL_STORYTELLING} id="emotional-storytelling" />
                    <div className="grid gap-1.5">
                      <Label htmlFor="emotional-storytelling" className="font-medium text-gray-300">
                        Emotional Storytelling Mode
                      </Label>
                      <p className="text-sm text-gray-400">
                        Dramatic, varied tones with dynamic emotional range. Perfect for immersive narrative
                        experiences.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-3">
                    <RadioGroupItem value={PerformanceMode.TECHNICAL_EPIC} id="technical-epic" />
                    <div className="grid gap-1.5">
                      <Label htmlFor="technical-epic" className="font-medium text-gray-300">
                        Technical Epic Mode
                      </Label>
                      <p className="text-sm text-gray-400">
                        Steady, solemn, grand delivery like a legend or epic. Suitable for formal presentations and
                        documentation.
                      </p>
                    </div>
                  </div>
                </RadioGroup>
              </div>
            </CardContent>
            <CardFooter>
              <Button
                onClick={createPerformanceSession}
                disabled={loading}
                className="w-full bg-purple-600 hover:bg-purple-700"
              >
                {loading ? "Creating..." : "Create Performance"}
              </Button>
            </CardFooter>
          </Card>
        ) : (
          <div className="space-y-6">
            <Card className="bg-gray-900 border-gray-800 text-white">
              <CardHeader>
                <CardTitle>Performance Session</CardTitle>
                <CardDescription className="text-gray-400">Session ID: {sessionId}</CardDescription>
              </CardHeader>
              <CardContent>
                <NarrativePerformanceControls sessionId={sessionId} onStatusChange={handleStatusChange} />
              </CardContent>
            </Card>

            {/* Audio Generation Controls */}
            <AudioGenerationControls sessionId={sessionId} />

            {/* Session Management */}
            <Card className="bg-gray-900 border-gray-800 text-white">
              <CardFooter className="flex justify-between">
                <Button
                  variant="outline"
                  onClick={() => {
                    setSessionId(null)
                    // Remove sessionId from URL
                    const url = new URL(window.location.href)
                    url.searchParams.delete("sessionId")
                    window.history.pushState({}, "", url)
                  }}
                  className="bg-transparent border-gray-700 text-gray-300 hover:bg-gray-800"
                >
                  Create New Performance
                </Button>
                <Button
                  onClick={() => {
                    navigator.clipboard.writeText(sessionId)
                    // Show a temporary notification
                    const notification = document.createElement("div")
                    notification.textContent = "Session ID copied to clipboard!"
                    notification.className =
                      "fixed bottom-4 right-4 bg-green-600 text-white px-4 py-2 rounded shadow-lg"
                    document.body.appendChild(notification)
                    setTimeout(() => notification.remove(), 3000)
                  }}
                  className="bg-purple-600 hover:bg-purple-700"
                >
                  Copy Session ID
                </Button>
              </CardFooter>
            </Card>
          </div>
        )}

        {error && (
          <Alert variant="destructive" className="mt-4 bg-red-900/20 border-red-800 text-red-400">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </div>
    </main>
  )
}
