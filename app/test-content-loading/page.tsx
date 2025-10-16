"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { authenticatedFetch } from "@/lib/client-auth"

export default function TestContentLoadingPage() {
  const [selectedKeys, setSelectedKeys] = useState<string[]>([
    "redstones:vcu.1",
    "redstones:vcu.2"
  ])
  const [loadedContent, setLoadedContent] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const loadContent = async () => {
    try {
      setLoading(true)
      setError("")
      setLoadedContent([])

      console.log('🔍 Testing content loading with keys:', selectedKeys)

      // Test direct memory API calls
      const contentPromises = selectedKeys.map(async (key) => {
        const response = await authenticatedFetch(`/api/memory?key=${encodeURIComponent(key)}`)
        if (!response.ok) {
          throw new Error(`Failed to load key ${key}: ${response.statusText}`)
        }
        const data = await response.json()
        return { key, data }
      })

      const results = await Promise.all(contentPromises)
      console.log('✅ Content loaded:', results)
      setLoadedContent(results)
      
    } catch (err) {
      console.error('❌ Content loading error:', err)
      setError(err instanceof Error ? err.message : "Failed to load content")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <h1 className="text-3xl font-bold">Content Loading Test</h1>
        
        <Card className="bg-gray-900 border-gray-800">
          <CardHeader>
            <CardTitle>Test Configuration</CardTitle>
            <CardDescription>Test content loading from specific memory keys</CardDescription>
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
            
            <Button 
              onClick={loadContent}
              disabled={loading}
              className="w-full bg-purple-600 hover:bg-purple-700"
            >
              {loading ? "Loading Content..." : "Load Content"}
            </Button>
            
            {error && (
              <div className="p-4 bg-red-900/20 border border-red-800 rounded">
                <p className="text-red-400">Error: {error}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {loadedContent.length > 0 && (
          <Card className="bg-gray-900 border-gray-800">
            <CardHeader>
              <CardTitle>Loaded Content</CardTitle>
              <CardDescription>
                {loadedContent.length} items loaded
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {loadedContent.map((item, index) => (
                <div key={index} className="bg-gray-800 p-4 rounded border border-gray-700">
                  <h3 className="font-semibold text-purple-400 mb-2">Key: {item.key}</h3>
                  <div className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap max-h-60 overflow-y-auto">
                    {typeof item.data.value === 'string' 
                      ? item.data.value 
                      : JSON.stringify(item.data.value, null, 2)
                    }
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
} 