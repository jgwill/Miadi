"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { authenticatedFetch } from "@/lib/client-auth"

export default function TestNarrativePage() {
  const [sessionId, setSessionId] = useState("")
  const [narrativeContent, setNarrativeContent] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const createTestSession = async () => {
    try {
      setLoading(true)
      setError("")
      
      const response = await authenticatedFetch("/api/narrative-performance", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          narrativeContent: "This is a test narrative story. It contains multiple sentences to verify that the content loading works properly. The story should be displayed in the performance interface.",
          mode: "emotional_storytelling"
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || response.statusText)
      }

      const data = await response.json()
      setSessionId(data.session.sessionId)
      
      // Test fetching the narrative content
      await fetchNarrativeContent(data.session.narrativeKey)
      
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create session")
    } finally {
      setLoading(false)
    }
  }

  const fetchNarrativeContent = async (narrativeKey: string) => {
    try {
      console.log('🔍 Fetching narrative content from key:', narrativeKey)
      
      const response = await authenticatedFetch(`/api/memory/?key=${encodeURIComponent(narrativeKey)}`)
      if (response.ok) {
        const data = await response.json()
        console.log('📄 Memory fetch result:', data)
        
        if (data.value) {
          let text = ""
          
          if (typeof data.value === 'string') {
            text = data.value
          } else if (typeof data.value === 'object') {
            if (data.value.content) {
              text = data.value.content
            } else if (data.value.story) {
              text = data.value.story
            } else if (data.value.text) {
              text = data.value.text
            } else {
              text = JSON.stringify(data.value, null, 2)
            }
          }
          
          if (text && text.length > 10) {
            console.log('✅ Narrative content loaded, length:', text.length)
            setNarrativeContent(text)
            return
          }
        }
      }
      
      console.warn('⚠️ No narrative content found')
      setNarrativeContent("")
      
    } catch (err) {
      console.error("Error fetching narrative content:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch content")
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <h1 className="text-3xl font-bold">Narrative Content Test</h1>
        
        <Card className="bg-gray-900 border-gray-800">
          <CardHeader>
            <CardTitle>Test Session Creation</CardTitle>
            <CardDescription>Create a test session and verify content loading</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button 
              onClick={createTestSession}
              disabled={loading}
              className="bg-purple-600 hover:bg-purple-700"
            >
              {loading ? "Creating..." : "Create Test Session"}
            </Button>
            
            {sessionId && (
              <div className="p-4 bg-gray-800 rounded">
                <p className="text-sm text-gray-400">Session ID:</p>
                <p className="font-mono text-sm">{sessionId}</p>
              </div>
            )}
            
            {error && (
              <div className="p-4 bg-red-900/20 border border-red-800 rounded">
                <p className="text-red-400">Error: {error}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {narrativeContent && (
          <Card className="bg-gray-900 border-gray-800">
            <CardHeader>
              <CardTitle>Narrative Content</CardTitle>
              <CardDescription>{narrativeContent.length} characters</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="bg-gray-800 p-4 rounded border border-gray-700">
                <div className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">
                  {narrativeContent}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
