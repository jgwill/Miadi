"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { authenticatedFetch } from "@/lib/client-auth"

export default function TestStoryGenerationPage() {
  const [selectedKeys, setSelectedKeys] = useState<string[]>([
    "redstones:vcu.1",
    "redstones:vcu.2"
  ])
  const [perspective, setPerspective] = useState<string>("miette")
  const [length, setLength] = useState<string>("medium")
  const [generatedStory, setGeneratedStory] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const generateStory = async () => {
    try {
      setLoading(true)
      setError("")
      setGeneratedStory("")

      console.log('🎬 Testing story generation with keys:', selectedKeys)

      const response = await authenticatedFetch("/api/workflow/story-generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          keys: selectedKeys,
          perspective,
          length
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || response.statusText)
      }

      const data = await response.json()
      console.log('✅ Story generation response:', data)
      
      setGeneratedStory(data.story)
      
    } catch (err) {
      console.error('❌ Story generation error:', err)
      setError(err instanceof Error ? err.message : "Failed to generate story")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <h1 className="text-3xl font-bold">Story Generation Test</h1>
        
        <Card className="bg-gray-900 border-gray-800">
          <CardHeader>
            <CardTitle>Test Configuration</CardTitle>
            <CardDescription>Test story generation with specific memory keys</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-300">Selected Keys</label>
              <Textarea
                value={selectedKeys.join('\n')}
                onChange={(e) => setSelectedKeys(e.target.value.split('\n').filter(k => k.trim()))}
                placeholder="Enter memory keys, one per line"
                className="bg-gray-800 border-gray-700 text-white"
                rows={4}
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300">Perspective</label>
                <Select value={perspective} onValueChange={setPerspective}>
                  <SelectTrigger className="bg-gray-800 border-gray-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-gray-800 border-gray-700">
                    <SelectItem value="mia">Mia (Technical)</SelectItem>
                    <SelectItem value="miette">Miette (Empathetic)</SelectItem>
                    <SelectItem value="resonova">ResoNova (Narrative)</SelectItem>
                    <SelectItem value="seraphine">Seraphine (Ritualistic)</SelectItem>
                    <SelectItem value="unified">Unified (All perspectives)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-300">Length</label>
                <Select value={length} onValueChange={setLength}>
                  <SelectTrigger className="bg-gray-800 border-gray-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-gray-800 border-gray-700">
                    <SelectItem value="short">Short</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="long">Long</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <Button 
              onClick={generateStory}
              disabled={loading}
              className="w-full bg-purple-600 hover:bg-purple-700"
            >
              {loading ? "Generating Story..." : "Generate Story"}
            </Button>
            
            {error && (
              <div className="p-4 bg-red-900/20 border border-red-800 rounded">
                <p className="text-red-400">Error: {error}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {generatedStory && (
          <Card className="bg-gray-900 border-gray-800">
            <CardHeader>
              <CardTitle>Generated Story</CardTitle>
              <CardDescription>
                {generatedStory.length} characters • {perspective} perspective • {length} length
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="bg-gray-800 p-4 rounded border border-gray-700">
                <div className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">
                  {generatedStory}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
