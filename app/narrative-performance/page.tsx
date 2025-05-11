"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { PerformanceMode } from "@/app/api/narrative-performance/route"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import NarrativePerformanceControls from "@/app/components/narrative-performance-controls"

export default function NarrativePerformancePage() {
  const [narrativeKey, setNarrativeKey] = useState("")
  const [performanceMode, setPerformanceMode] = useState<PerformanceMode>(PerformanceMode.EMOTIONAL_STORYTELLING)
  const [token, setToken] = useState("")
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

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

      if (!token.trim()) {
        setError("Please enter your authentication token")
        return
      }

      // Store token in localStorage for future requests
      localStorage.setItem("token", token)

      // Create performance session
      const response = await fetch("/api/narrative-performance", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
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

      // Initialize the performance
      await fetch(`/api/narrative-performance/initialize`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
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
    <main className="flex min-h-screen flex-col items-center p-4">
      <div className="w-full max-w-4xl">
        <h1 className="text-2xl font-bold mb-6 text-center dark:text-white">Narrative Performance</h1>

        {!sessionId ? (
          <Card>
            <CardHeader>
              <CardTitle>Create New Performance</CardTitle>
              <CardDescription>
                Transform written narratives into immersive audio performances with customizable emotional modulation.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="narrative-key">Narrative Key</Label>
                <Input
                  id="narrative-key"
                  placeholder="Enter Redis key for the narrative (e.g., redstones:narrative:123)"
                  value={narrativeKey}
                  onChange={(e) => setNarrativeKey(e.target.value)}
                />
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Enter the Redis key where your narrative is stored. The narrative should follow the AVEN Invocation
                  Template structure.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Performance Mode</Label>
                <RadioGroup
                  value={performanceMode}
                  onValueChange={(value) => setPerformanceMode(value as PerformanceMode)}
                  className="grid grid-cols-1 gap-4 pt-2"
                >
                  <div className="flex items-start space-x-3">
                    <RadioGroupItem value={PerformanceMode.SOFT_RITUAL} id="soft-ritual" />
                    <div className="grid gap-1.5">
                      <Label htmlFor="soft-ritual" className="font-medium">
                        Very Soft Ritual Mode
                      </Label>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        Meditative, whispered delivery with extended pauses. Ideal for personal meditation and deep
                        listening.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-3">
                    <RadioGroupItem value={PerformanceMode.EMOTIONAL_STORYTELLING} id="emotional-storytelling" />
                    <div className="grid gap-1.5">
                      <Label htmlFor="emotional-storytelling" className="font-medium">
                        Emotional Storytelling Mode
                      </Label>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        Dramatic, varied tones with dynamic emotional range. Perfect for immersive narrative
                        experiences.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start space-x-3">
                    <RadioGroupItem value={PerformanceMode.TECHNICAL_EPIC} id="technical-epic" />
                    <div className="grid gap-1.5">
                      <Label htmlFor="technical-epic" className="font-medium">
                        Technical Epic Mode
                      </Label>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        Steady, solemn, grand delivery like a legend or epic. Suitable for formal presentations and
                        documentation.
                      </p>
                    </div>
                  </div>
                </RadioGroup>
              </div>

              <div className="space-y-2">
                <Label htmlFor="token">Authentication Token</Label>
                <Input
                  id="token"
                  type="password"
                  placeholder="Enter your writer token"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                />
              </div>
            </CardContent>
            <CardFooter>
              <Button onClick={createPerformanceSession} disabled={loading} className="w-full">
                {loading ? "Creating..." : "Create Performance"}
              </Button>
            </CardFooter>
          </Card>
        ) : (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Performance Session</CardTitle>
                <CardDescription>Session ID: {sessionId}</CardDescription>
              </CardHeader>
              <CardContent>
                <NarrativePerformanceControls sessionId={sessionId} onStatusChange={handleStatusChange} />
              </CardContent>
              <CardFooter className="flex justify-between">
                <Button variant="outline" onClick={() => setSessionId(null)}>
                  Create New Performance
                </Button>
                <Button
                  onClick={() => {
                    navigator.clipboard.writeText(sessionId)
                  }}
                >
                  Copy Session ID
                </Button>
              </CardFooter>
            </Card>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 rounded-md">
            {error}
          </div>
        )}
      </div>
    </main>
  )
}
