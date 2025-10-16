"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { PerformanceMode } from "@/app/api/narrative-performance/route"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import NarrativePerformanceControls from "@/app/components/narrative-performance-controls"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { AlertCircle, Search, Plus, PlayCircle, Wand2, Brain, Headphones, Layers } from "lucide-react"
import { authenticatedFetch } from "@/lib/client-auth"

// Studio interfaces for different content types
interface MemoryKey {
  key: string
  value: any
  ttl?: number
  type: 'redstone' | 'memory' | 'lattice' | 'workflow'
  summary?: string
  timestamp?: string
}

interface WorkflowSummary {
  eventType: string
  repository: string
  summary: string
  priority: 'high' | 'medium' | 'low'
  userFriendly: string
  timestamp: string
}

export default function NarrativeStudioPage() {
  // Core state
  const [activeTab, setActiveTab] = useState("discover")
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  // Content discovery state
  const [searchTerm, setSearchTerm] = useState("")
  const [availableKeys, setAvailableKeys] = useState<MemoryKey[]>([])
  const [selectedKeys, setSelectedKeys] = useState<string[]>([])
  const [workflowSummaries, setWorkflowSummaries] = useState<WorkflowSummary[]>([])
  const [searchOffset, setSearchOffset] = useState(0)
  const [searchLimit] = useState(20)
  const [hasMoreResults, setHasMoreResults] = useState(false)
  const [totalResults, setTotalResults] = useState(0)
  
  // Studio configuration
  const [performanceMode, setPerformanceMode] = useState<PerformanceMode>(PerformanceMode.EMOTIONAL_STORYTELLING)
  const [narrativePerspective, setNarrativePerspective] = useState("unified")
  const [narrativeLength, setNarrativeLength] = useState("medium")
  const [customPrompt, setCustomPrompt] = useState("")
  const [generatedStory, setGeneratedStory] = useState<string>("")
  const [storyKey, setStoryKey] = useState<string>("")
  
  const router = useRouter()

  // Initialize studio - load recent content and workflow data
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search)
    const sid = urlParams.get("sessionId")
    if (sid) {
      setSessionId(sid)
    }
    
    // Load recent workflow summaries for inspiration
    loadWorkflowSummaries()
    
    // Pre-populate with recent redstones if search is empty
    if (!searchTerm) {
      setSearchTerm("redstones")
      searchContent("redstones")
    }
  }, [])
  
  // Search content across the memory system
  const searchContent = async (term: string, offset: number = 0, append: boolean = false) => {
    if (!term.trim()) return
    
    try {
      setLoading(true)
      setError(null)
      
      // Build proper Redis patterns based on the search term
      let patterns: string[] = []
      
      // If it's a specific pattern, use it directly
      if (term.includes(':') || term.includes('*') || term.includes('{')) {
        patterns = [term]
      } else {
        // Build multiple patterns for comprehensive search
        patterns = [
          `*${term}*`,                    // General wildcard search
          `redstones:*${term}*`,          // Redstones with term
          `lattice:*${term}*`,            // Lattices with term  
          `lattices:*${term}*`,           // Lattices with term (plural)
          `Workspace.*${term}*`,          // Workspace keys with term
          `Workspace.*.${term}:*`,        // Workspace with term as type
          `*${term}:*`,                   // Term as prefix
          `Mia:*${term}*`,               // Mia agent keys
          `Miette:*${term}*`,            // Miette agent keys
          `ResoNova:*${term}*`,          // ResoNova agent keys
          `Seraphine:*${term}*`,         // Seraphine agent keys
        ]
      }
      
      let allKeys: string[] = []
      let searchErrors: string[] = []
      
      // Search with each pattern
      for (const pattern of patterns) {
        try {
          const response = await authenticatedFetch(`/api/scan?pattern=${encodeURIComponent(pattern)}&limit=1000`)
          if (response.ok) {
            const data = await response.json()
            if (data.keys && data.keys.length > 0) {
              allKeys.push(...data.keys)
            }
          } else {
            // Log but don't fail for individual pattern errors
            const errorData = await response.json()
            searchErrors.push(`Pattern ${pattern}: ${errorData.message || response.statusText}`)
          }
        } catch (patternError) {
          searchErrors.push(`Pattern ${pattern}: ${patternError instanceof Error ? patternError.message : 'Unknown error'}`)
        }
      }
      
      // Remove duplicates and sort
      const uniqueKeys = [...new Set(allKeys)].sort()
      
      // Handle pagination
      const startIndex = append ? 0 : offset
      const endIndex = startIndex + searchLimit
      const keysToProcess = uniqueKeys.slice(startIndex, endIndex)
      const hasMore = uniqueKeys.length > endIndex
      
      setHasMoreResults(hasMore)
      setTotalResults(uniqueKeys.length)
      
      if (keysToProcess.length === 0) {
        if (!append) setAvailableKeys([])
        let errorMsg = `No results found for "${term}".`
        if (searchErrors.length > 0) {
          errorMsg += ` Some patterns failed: ${searchErrors.slice(0, 2).join(', ')}`
        }
        errorMsg += ` Try terms like "redstones", "workflow", "github", or specific patterns like "redstones:*".`
        setError(errorMsg)
        return
      }
      
      // Fetch memory values for found keys
      const keys: MemoryKey[] = await Promise.all(
        keysToProcess.map(async (key: string) => {
          try {
            const valueResponse = await authenticatedFetch(`/api/memory/?key=${encodeURIComponent(key)}`)
            if (valueResponse.ok) {
              const valueData = await valueResponse.json()
              return {
                key,
                value: valueData.value,
                ttl: valueData.ttl,
                type: key.includes('redstones') ? 'redstone' as const : 
                      key.includes('lattice') ? 'lattice' as const : 
                      key.includes('Workspace.') ? 'workflow' as const : 'memory' as const,
                summary: generateKeySummary(key, valueData.value),
                timestamp: extractTimestamp(key)
              }
            } else {
              // Key exists but can't read value
              return {
                key,
                value: null,
                type: key.includes('redstones') ? 'redstone' as const : 
                      key.includes('lattice') ? 'lattice' as const : 
                      key.includes('Workspace.') ? 'workflow' as const : 'memory' as const,
                summary: `${key} (cannot read value)`,
                timestamp: extractTimestamp(key)
              }
            }
          } catch {
            return {
              key,
              value: null,
              type: 'memory' as const,
              summary: `${key} (error reading)`,
              timestamp: extractTimestamp(key)
            }
          }
        })
      )
      
      // Filter out null/empty results and sort by key
      const validKeys = keys.filter(k => k.summary !== `${k.key} (error reading)`)
                           .sort((a, b) => {
                             // Sort by type first, then by key
                             if (a.type !== b.type) {
                               const typeOrder = { redstone: 0, lattice: 1, workflow: 2, memory: 3 }
                               return typeOrder[a.type] - typeOrder[b.type]
                             }
                             return a.key.localeCompare(b.key)
                           })
      
      setAvailableKeys(append ? [...availableKeys, ...validKeys] : validKeys)
      setSearchOffset(append ? offset + searchLimit : endIndex)
      
      // Show warning if some searches failed but we got results
      if (searchErrors.length > 0 && validKeys.length > 0) {
        console.warn('Some search patterns failed:', searchErrors)
      }
      
    } catch (err) {
      setError(`Search failed: ${err instanceof Error ? err.message : 'Unknown error'}. Please try again with a different search term.`)
      console.error('Search error:', err)
    } finally {
      setLoading(false)
    }
  }
  
  // Load more search results
  const loadMoreResults = () => {
    if (searchTerm && !loading && hasMoreResults) {
      searchContent(searchTerm, searchOffset, true)
    }
  }
  
  // Load recent workflow summaries
  const loadWorkflowSummaries = async () => {
    try {
      const response = await authenticatedFetch('/api/workflow/payload-summary?limit=10')
      if (response.ok) {
        const data = await response.json()
        setWorkflowSummaries(data.summaries || [])
      }
    } catch (err) {
      console.error('Failed to load workflow summaries:', err)
    }
  }
  
  // Generate a summary for a memory key
  const generateKeySummary = (key: string, value: any): string => {
    if (typeof value === 'string') {
      return value.length > 100 ? value.substring(0, 100) + '...' : value
    }
    if (typeof value === 'object' && value) {
      if (value.title) return value.title
      if (value.summary) return value.summary
      if (value.content) return value.content.substring(0, 100) + '...'
    }
    return `${key.split(':').pop() || key} (${typeof value})`
  }
  
  // Extract timestamp from key if available
  const extractTimestamp = (key: string): string | undefined => {
    const parts = key.split(':')
    const lastPart = parts[parts.length - 1]
    if (/^\d{12,}$/.test(lastPart)) {
      return new Date(parseInt(lastPart)).toLocaleString()
    }
    return undefined
  }

  // Generate intelligent narrative from selected content
  const generateNarrative = async () => {
    if (selectedKeys.length === 0 && !customPrompt.trim()) {
      setError("Please select content or enter a custom prompt")
      return
    }
    
    try {
      setLoading(true)
      setError(null)
      
      console.log('🎤 Starting narrative generation:', {
        selectedKeys,
        perspective: narrativePerspective,
        length: narrativeLength,
        customPrompt: customPrompt.trim(),
        searchTerm
      })
      
      // Use workflow engine to generate story
      const storyPayload = {
        keys: selectedKeys,
        perspective: narrativePerspective,
        length: narrativeLength,
        customPrompt: customPrompt.trim() || undefined,
        topic: searchTerm || undefined
      }
      
      console.log('📡 Sending story generation request:', storyPayload)
      console.log('🔍 Selected keys for story generation:', selectedKeys)
      console.log('🎭 Story generation perspective:', narrativePerspective)
      console.log('📏 Story generation length:', narrativeLength)
      
      const response = await authenticatedFetch('/api/workflow/story-generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(storyPayload)
      })
      
      console.log('📝 Story generation response status:', response.status)
      
      if (!response.ok) {
        const errorData = await response.json()
        console.error('❌ Story generation failed:', errorData)
        throw new Error(`Story generation failed: ${errorData.message || response.statusText}`)
      }
      
      const storyData = await response.json()
      console.log('✅ Story generated successfully, length:', storyData.story?.length)
      
      // Store the generated story for display
      setGeneratedStory(storyData.story)
      setStoryKey(storyData.storyKey)
      
      // Create performance session with generated content
      const performancePayload = {
        narrativeContent: storyData.story,
        mode: performanceMode,
        metadata: {
          keys: selectedKeys,
          perspective: narrativePerspective,
          length: narrativeLength,
          generatedAt: new Date().toISOString(),
          storyKey: storyData.storyKey
        }
      }
      
      console.log('🎭 Creating performance session:', performancePayload)
      
      const performanceResponse = await authenticatedFetch("/api/narrative-performance", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(performancePayload),
      })
      
      console.log('🎭 Performance session response status:', performanceResponse.status)
      
      if (!performanceResponse.ok) {
        const perfErrorData = await performanceResponse.json()
        console.error('❌ Performance session creation failed:', perfErrorData)
        throw new Error(`Performance session failed: ${perfErrorData.message || performanceResponse.statusText}`)
      }
      
      const perfData = await performanceResponse.json()
      const sessionId = perfData.session.sessionId
      
      console.log('✅ Performance session created:', {
        sessionId,
        narrativeKey: perfData.session.narrativeKey,
        mode: perfData.session.mode
      })
      
      setSessionId(sessionId)
      
      // Update URL and switch to performance tab
      const url = new URL(window.location.href)
      url.searchParams.set("sessionId", sessionId)
      window.history.pushState({}, "", url)
      setActiveTab("perform")
      
      console.log('🔄 Switched to performance tab, sessionId:', sessionId)
      
      // Verify session exists by trying to retrieve it
      console.log('🔍 Verifying session exists...')
      const verifyResponse = await authenticatedFetch(`/api/narrative-performance?sessionId=${encodeURIComponent(sessionId)}`)
      
      if (verifyResponse.ok) {
        const verifyData = await verifyResponse.json()
        console.log('✅ Session verification successful:', verifyData.session?.sessionId)
      } else {
        const verifyError = await verifyResponse.json()
        console.error('❌ Session verification failed:', verifyError)
        throw new Error(`Session verification failed: ${verifyError.message}`)
      }
      
    } catch (err) {
      console.error('❌ Full narrative generation error:', err)
      setError(err instanceof Error ? err.message : "Failed to generate narrative")
    } finally {
      setLoading(false)
    }
  }
  
  // Create performance directly from manual key input
  const createDirectPerformance = async (narrativeKey: string) => {
    try {
      setLoading(true)
      setError(null)
      
      const response = await authenticatedFetch("/api/narrative-performance", {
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
      
      const url = new URL(window.location.href)
      url.searchParams.set("sessionId", data.session.sessionId)
      window.history.pushState({}, "", url)
      setActiveTab("perform")
      
      await authenticatedFetch(`/api/narrative-performance/initialize`, {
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
      <div className="w-full max-w-6xl">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-center mb-2 bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">
            Narrative Studio
          </h1>
          <p className="text-center text-gray-400">
            Transform your content into immersive audio experiences • Discover → Compose → Perform
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4 bg-gray-900 border border-gray-800">
            <TabsTrigger value="discover" className="flex items-center gap-2">
              <Search className="h-4 w-4" />
              Discover
            </TabsTrigger>
            <TabsTrigger value="compose" className="flex items-center gap-2">
              <Wand2 className="h-4 w-4" />
              Compose
            </TabsTrigger>
            <TabsTrigger value="perform" className="flex items-center gap-2" disabled={!sessionId}>
              <Headphones className="h-4 w-4" />
              Perform
            </TabsTrigger>
            <TabsTrigger value="legacy" className="flex items-center gap-2">
              <Layers className="h-4 w-4" />
              Legacy
            </TabsTrigger>
          </TabsList>

          {/* Discover Tab - Browse and select content */}
          <TabsContent value="discover" className="space-y-4">
            <Card className="bg-gray-900 border-gray-800">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-white">
                  <Search className="h-5 w-5" />
                  Content Discovery
                </CardTitle>
                <CardDescription className="text-gray-400">
                  Search through your memory keys, redstones, and workflow summaries
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2">
                  <Input
                    placeholder="Search content (e.g., 'redstones:*', 'github', 'Workspace.*')..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && searchContent(searchTerm)}
                    className="bg-gray-800 border-gray-700 text-white"
                  />
                  <Button 
                    onClick={() => searchContent(searchTerm)}
                    disabled={loading}
                    className="bg-purple-600 hover:bg-purple-700"
                  >
                    Search
                  </Button>
                </div>
                
                {/* Quick search suggestions */}
                <div className="flex gap-2 flex-wrap">
                  {[
                    { term: 'redstones:*', label: 'redstones' },
                    { term: 'Workspace.*', label: 'workspace' },
                    { term: 'github', label: 'github' },
                    { term: 'sms', label: 'sms' },
                    { term: 'lattice:*', label: 'lattices' },
                    { term: 'Mia:*', label: 'mia' },
                    { term: 'Miette:*', label: 'miette' }
                  ].map(({ term, label }) => (
                    <Button
                      key={term}
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        console.log(`🔍 Pattern button clicked: ${term}`)
                        setSearchTerm(term)
                        setAvailableKeys([]) // Clear previous results
                        setError(null)
                        await searchContent(term)
                      }}
                      className="bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700"
                      title={`Search pattern: ${term}`}
                      disabled={loading}
                    >
                      {loading && searchTerm === term ? 'Searching...' : label}
                    </Button>
                  ))}
                </div>
                
                {/* Search status and results info */}
                {searchTerm && (
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-gray-400">
                      {loading ? 'Searching...' : 
                       availableKeys.length > 0 ? 
                         `Found ${availableKeys.length} results${hasMoreResults ? '+' : ''} for "${searchTerm}"` :
                         'No results found'}
                    </span>
                    {selectedKeys.length > 0 && (
                      <Badge variant="default" className="bg-purple-600">
                        {selectedKeys.length} selected
                      </Badge>
                    )}
                  </div>
                )}
                
                {/* Content results */}
                {availableKeys.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <Label className="text-gray-300">Available Content ({availableKeys.length}{hasMoreResults ? '+' : ''})</Label>
                      <div className="flex gap-2 items-center">
                        <Badge variant="secondary" className="bg-gray-800 text-gray-300">
                          {selectedKeys.length} selected
                        </Badge>
                        <div className="flex gap-2">
                          {availableKeys.length > 0 && selectedKeys.length < availableKeys.length && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setSelectedKeys(availableKeys.map(k => k.key))}
                              className="text-xs bg-gray-800 border-gray-700 hover:bg-gray-700"
                            >
                              Select All ({availableKeys.length})
                            </Button>
                          )}
                          {selectedKeys.length > 0 && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setSelectedKeys([])}
                              className="text-xs bg-gray-800 border-gray-700 hover:bg-gray-700"
                            >
                              Clear All
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="max-h-64 overflow-y-auto space-y-2 border border-gray-700 rounded p-2">
                      {availableKeys.map((item) => (
                        <div
                          key={item.key}
                          className={`p-3 rounded cursor-pointer transition-colors ${
                            selectedKeys.includes(item.key)
                              ? 'bg-purple-900/30 border border-purple-600'
                              : 'bg-gray-800 hover:bg-gray-700 border border-gray-700'
                          }`}
                          onClick={() => {
                            setSelectedKeys(prev => 
                              prev.includes(item.key)
                                ? prev.filter(k => k !== item.key)
                                : [...prev, item.key]
                            )
                          }}
                        >
                          <div className="flex justify-between items-start">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className="text-xs">
                                  {item.type}
                                </Badge>
                                <span className="text-xs text-gray-400">
                                  {item.timestamp}
                                </span>
                              </div>
                              <p className="text-sm font-mono text-gray-300 mt-1">
                                {item.key}
                              </p>
                              <p className="text-sm text-gray-400 mt-1">
                                {item.summary}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    
                    {/* Load more button */}
                    {hasMoreResults && (
                      <div className="flex justify-center pt-2">
                        <Button
                          variant="outline"
                          onClick={loadMoreResults}
                          disabled={loading}
                          className="bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700"
                        >
                          {loading ? 'Loading...' : 'Load More Results'}
                        </Button>
                      </div>
                    )}
                  </div>
                )}
                
                {/* Continue to Compose button */}
                {selectedKeys.length > 0 && (
                  <div className="flex justify-end pt-2">
                    <Button
                      onClick={() => setActiveTab("compose")}
                      className="bg-gradient-to-r from-green-600 to-blue-600 hover:from-green-700 hover:to-blue-700"
                    >
                      Next: Compose Story ({selectedKeys.length} items) →
                    </Button>
                  </div>
                )}
                
                {/* Recent workflow summaries */}
                {workflowSummaries.length > 0 && (
                  <div className="space-y-2">
                    <Label className="text-gray-300">Recent Workflow Events</Label>
                    <div className="max-h-32 overflow-y-auto space-y-1">
                      {workflowSummaries.slice(0, 5).map((summary, idx) => (
                        <div key={idx} className="p-2 bg-gray-800 rounded text-sm">
                          <div className="flex items-center gap-2">
                            <Badge 
                              variant={summary.priority === 'high' ? 'destructive' : 
                                      summary.priority === 'medium' ? 'default' : 'secondary'}
                              className="text-xs"
                            >
                              {summary.priority}
                            </Badge>
                            <span className="text-gray-400">{summary.repository}</span>
                          </div>
                          <p className="text-gray-300 mt-1">{summary.userFriendly}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Compose Tab - Generate narrative and configure performance */}
          <TabsContent value="compose" className="space-y-4">
            {/* Selected Content Summary */}
            {selectedKeys.length > 0 && (
              <Card className="bg-gray-900 border-gray-800">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-white">
                    <Plus className="h-5 w-5" />
                    Selected Content ({selectedKeys.length} items)
                  </CardTitle>
                  <CardDescription className="text-gray-400">
                    Content that will be used for narrative generation
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="max-h-32 overflow-y-auto space-y-1">
                    {selectedKeys.map((key) => {
                      const item = availableKeys.find(k => k.key === key)
                      return (
                        <div key={key} className="flex items-center justify-between p-2 bg-gray-800 rounded text-sm">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-xs">
                                {item?.type || 'memory'}
                              </Badge>
                              <span className="text-gray-300 font-mono text-xs truncate max-w-md">
                                {key}
                              </span>
                            </div>
                            {item?.summary && (
                              <p className="text-gray-400 text-xs mt-1 truncate">
                                {item.summary}
                              </p>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedKeys(prev => prev.filter(k => k !== key))}
                            className="text-red-400 hover:text-red-300 hover:bg-red-900/20"
                          >
                            ×
                          </Button>
                        </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            )}
            
            {/* No content selected message */}
            {selectedKeys.length === 0 && (
              <Card className="bg-gray-900 border-gray-800">
                <CardContent className="pt-6 text-center">
                  <p className="text-gray-400 mb-4">No content selected for narrative generation</p>
                  <Button
                    onClick={() => setActiveTab("discover")}
                    className="bg-purple-600 hover:bg-purple-700"
                  >
                    Go to Discover Tab to Select Content
                  </Button>
                </CardContent>
              </Card>
            )}
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Narrative Generation */}
              <Card className="bg-gray-900 border-gray-800">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-white">
                    <Brain className="h-5 w-5" />
                    AI Narrative Generation
                  </CardTitle>
                  <CardDescription className="text-gray-400">
                    Generate intelligent narratives from your selected content
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-gray-300">Narrative Perspective</Label>
                    <Select value={narrativePerspective} onValueChange={setNarrativePerspective}>
                      <SelectTrigger className="bg-gray-800 border-gray-700 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-gray-800 border-gray-700">
                        <SelectItem value="mia">Mia (Technical & Recursive)</SelectItem>
                        <SelectItem value="miette">Miette (Empathetic & Nurturing)</SelectItem>
                        <SelectItem value="resonova">ResoNova (Narrative & Harmonic)</SelectItem>
                        <SelectItem value="seraphine">Seraphine (Ritualistic & Mystical)</SelectItem>
                        <SelectItem value="unified">Unified (All Perspectives)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="space-y-2">
                    <Label className="text-gray-300">Length</Label>
                    <Select value={narrativeLength} onValueChange={setNarrativeLength}>
                      <SelectTrigger className="bg-gray-800 border-gray-700 text-white">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-gray-800 border-gray-700">
                        <SelectItem value="short">Short (2-3 minutes)</SelectItem>
                        <SelectItem value="medium">Medium (5-8 minutes)</SelectItem>
                        <SelectItem value="long">Long (10-15 minutes)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="space-y-2">
                    <Label className="text-gray-300">Custom Prompt (Optional)</Label>
                    <Textarea
                      placeholder="Add custom instructions for the narrative generation..."
                      value={customPrompt}
                      onChange={(e) => setCustomPrompt(e.target.value)}
                      className="bg-gray-800 border-gray-700 text-white min-h-20"
                    />
                  </div>
                  
                  <div className="text-sm text-gray-400">
                    Selected content: {selectedKeys.length} items
                  </div>
                </CardContent>
              </Card>
              
              {/* Performance Configuration */}
              <Card className="bg-gray-900 border-gray-800">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-white">
                    <PlayCircle className="h-5 w-5" />
                    Performance Configuration
                  </CardTitle>
                  <CardDescription className="text-gray-400">
                    Configure how your narrative will be performed
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-gray-300">Performance Mode</Label>
                    <RadioGroup
                      value={performanceMode}
                      onValueChange={(value) => setPerformanceMode(value as PerformanceMode)}
                      className="space-y-3"
                    >
                      <div className="flex items-start space-x-3">
                        <RadioGroupItem value={PerformanceMode.SOFT_RITUAL} id="soft-ritual" className="mt-1" />
                        <div className="space-y-1">
                          <Label htmlFor="soft-ritual" className="font-medium text-gray-300">
                            Soft Ritual
                          </Label>
                          <p className="text-xs text-gray-400">
                            Meditative, whispered delivery with extended pauses
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex items-start space-x-3">
                        <RadioGroupItem value={PerformanceMode.EMOTIONAL_STORYTELLING} id="emotional-storytelling" className="mt-1" />
                        <div className="space-y-1">
                          <Label htmlFor="emotional-storytelling" className="font-medium text-gray-300">
                            Emotional Storytelling
                          </Label>
                          <p className="text-xs text-gray-400">
                            Dynamic emotional range with dramatic delivery
                          </p>
                        </div>
                      </div>
                      
                      <div className="flex items-start space-x-3">
                        <RadioGroupItem value={PerformanceMode.TECHNICAL_EPIC} id="technical-epic" className="mt-1" />
                        <div className="space-y-1">
                          <Label htmlFor="technical-epic" className="font-medium text-gray-300">
                            Technical Epic
                          </Label>
                          <p className="text-xs text-gray-400">
                            Steady, solemn, grand delivery like a legend
                          </p>
                        </div>
                      </div>
                    </RadioGroup>
                  </div>
                </CardContent>
              </Card>
            </div>
            
            {/* Generate Button */}
            <Card className="bg-gray-900 border-gray-800">
              <CardContent className="pt-6">
                {(selectedKeys.length === 0 && !customPrompt.trim()) && (
                  <div className="mb-4 p-3 bg-yellow-900/20 border border-yellow-800 rounded text-sm">
                    <p className="text-yellow-400">
                      💡 <strong>Need content to generate:</strong> Either select items from the Discover tab or add a custom prompt below.
                    </p>
                  </div>
                )}
                
                <div className="space-y-3">
                  {selectedKeys.length > 0 && (
                    <div className="text-sm text-gray-400">
                      ✅ Ready to generate narrative from {selectedKeys.length} selected item{selectedKeys.length !== 1 ? 's' : ''}
                      {customPrompt.trim() && ' + custom prompt'}
                    </div>
                  )}
                  
                  <Button
                    onClick={generateNarrative}
                    disabled={loading || (selectedKeys.length === 0 && !customPrompt.trim())}
                    className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 h-12 text-lg disabled:opacity-50"
                  >
                    {loading ? (
                      "Generating Narrative..."
                    ) : (selectedKeys.length === 0 && !customPrompt.trim()) ? (
                      "Select Content or Add Prompt to Generate"
                    ) : (
                      <>
                        <Wand2 className="h-5 w-5 mr-2" />
                        Generate & Create Performance ({selectedKeys.length > 0 ? `${selectedKeys.length} items` : 'custom prompt'})
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Generated Story Display */}
            {generatedStory && (
              <Card className="bg-gray-900 border-gray-800">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-white">
                    <span className="text-lg">📖</span>
                    Generated Story
                  </CardTitle>
                  <CardDescription className="text-gray-400">
                    {generatedStory.length} characters • {Math.ceil(generatedStory.length / 200)} minute read
                    {storyKey && ` • Key: ${storyKey}`}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="bg-gray-800 p-4 rounded border border-gray-700 max-h-96 overflow-y-auto">
                    <div className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">
                      {generatedStory}
                    </div>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button
                      onClick={() => setActiveTab("perform")}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      🎭 Go to Performance
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        navigator.clipboard.writeText(generatedStory)
                        const notification = document.createElement("div")
                        notification.textContent = "Story copied to clipboard!"
                        notification.className = "fixed bottom-4 right-4 bg-green-600 text-white px-4 py-2 rounded shadow-lg z-50"
                        document.body.appendChild(notification)
                        setTimeout(() => notification.remove(), 3000)
                      }}
                      className="border-gray-600 hover:bg-gray-700"
                    >
                      📋 Copy Story
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Perform Tab - Active performance session */}
          <TabsContent value="perform" className="space-y-4">
            {sessionId ? (
              <div className="space-y-6">
                <Card className="bg-gray-900 border-gray-800 text-white">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Headphones className="h-5 w-5" />
                      Performance Session
                    </CardTitle>
                    <CardDescription className="text-gray-400">
                      Session ID: {sessionId}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <NarrativePerformanceControls sessionId={sessionId} onStatusChange={handleStatusChange} />
                  </CardContent>
                </Card>

                {/* Session Management */}
                <Card className="bg-gray-900 border-gray-800 text-white">
                  <CardFooter className="flex justify-between">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSessionId(null)
                        const url = new URL(window.location.href)
                        url.searchParams.delete("sessionId")
                        window.history.pushState({}, "", url)
                        setActiveTab("discover")
                      }}
                      className="bg-transparent border-gray-700 text-gray-300 hover:bg-gray-800"
                    >
                      Create New Performance
                    </Button>
                    <Button
                      onClick={() => {
                        navigator.clipboard.writeText(sessionId)
                        const notification = document.createElement("div")
                        notification.textContent = "Session ID copied to clipboard!"
                        notification.className =
                          "fixed bottom-4 right-4 bg-green-600 text-white px-4 py-2 rounded shadow-lg z-50"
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
            ) : (
              <Card className="bg-gray-900 border-gray-800">
                <CardContent className="pt-6 text-center">
                  <p className="text-gray-400 mb-4">No active performance session</p>
                  <Button
                    onClick={() => setActiveTab("compose")}
                    className="bg-purple-600 hover:bg-purple-700"
                  >
                    Create Performance
                  </Button>
                </CardContent>
              </Card>
            )}
          </TabsContent>
          
          {/* Legacy Tab - Manual key input for backwards compatibility */}
          <TabsContent value="legacy" className="space-y-4">
            <Card className="bg-gray-900 border-gray-800 text-white">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Layers className="h-5 w-5" />
                  Legacy Mode - Manual Key Input
                </CardTitle>
                <CardDescription className="text-gray-400">
                  Direct narrative key input for existing workflows
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="legacy-key" className="text-gray-300">
                    Narrative Key
                  </Label>
                  <Input
                    id="legacy-key"
                    placeholder="Enter Redis key (e.g., redstones:narrative:123)"
                    className="bg-gray-800 border-gray-700 text-white"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const target = e.target as HTMLInputElement
                        if (target.value.trim()) {
                          createDirectPerformance(target.value.trim())
                        }
                      }
                    }}
                  />
                  <p className="text-xs text-gray-400">
                    Enter the Redis key where your narrative is stored
                  </p>
                </div>
                
                <Button
                  onClick={() => {
                    const input = document.getElementById('legacy-key') as HTMLInputElement
                    if (input && input.value.trim()) {
                      createDirectPerformance(input.value.trim())
                    }
                  }}
                  disabled={loading}
                  className="w-full bg-purple-600 hover:bg-purple-700"
                >
                  {loading ? "Creating..." : "Create Performance"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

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
