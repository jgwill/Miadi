"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { AVENSection } from "@/app/api/narrative-performance/route"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertCircle, Volume2, Music, Wind, Play, SkipForward } from "lucide-react"
import SimpleAudioGenerator from "./simple-audio-generator"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { authenticatedFetch } from "@/lib/client-auth"

interface NarrativePerformanceControlsProps {
  sessionId: string
  onStatusChange?: (status: string) => void
}

export default function NarrativePerformanceControls({ sessionId, onStatusChange }: NarrativePerformanceControlsProps) {
  const [currentSection, setCurrentSection] = useState<AVENSection>(AVENSection.BREATH)
  const [isPlaying, setIsPlaying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string>("initializing")
  const [voiceIntensity, setVoiceIntensity] = useState(50)
  const [musicalPresence, setMusicalPresence] = useState(50)
  const [breathingCadence, setBreathingCadence] = useState(50)
  const [isLoading, setIsLoading] = useState(true)
  const [narrativeText, setNarrativeText] = useState<string>("")

  // Fetch narrative content from memory key
  const fetchNarrativeContent = useCallback(async (narrativeKey: string) => {
    try {
      if (!narrativeKey) return

      console.log('🔍 Fetching narrative content from key:', narrativeKey)

      // Try direct key fetch first
      const response = await authenticatedFetch(`/api/memory/?key=${encodeURIComponent(narrativeKey)}`)
      console.log('📡 Memory API response status:', response.status)
      console.log('📡 Memory API response headers:', Object.fromEntries(response.headers.entries()))
      
      if (!response.ok) {
        console.error('❌ Memory API error:', response.status, response.statusText)
        throw new Error(`Memory API error: ${response.status} ${response.statusText}`)
      }

      const responseText = await response.text()
      console.log('📄 Memory API response text (first 200 chars):', responseText.substring(0, 200))
      
      // Check if response is HTML instead of JSON
      if (responseText.trim().startsWith('<!DOCTYPE') || responseText.trim().startsWith('<html')) {
        console.error('❌ Memory API returned HTML instead of JSON')
        throw new Error('Memory API returned HTML instead of JSON - possible routing issue')
      }

      let data
      try {
        data = JSON.parse(responseText)
      } catch (parseError) {
        console.error('❌ Failed to parse JSON response:', parseError)
        throw new Error(`Failed to parse JSON response: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`)
      }
      
      console.log('📄 Direct key fetch result:', data)
      
      if (data.value) {
        let text = ""
        
        // Handle different content formats
        if (typeof data.value === 'string') {
          text = data.value
        } else if (typeof data.value === 'object') {
          // Handle structured content - check for the specific structure used by narrative performance
          if (data.value.content) {
            text = data.value.content
          } else if (data.value.story) {
            text = data.value.story
          } else if (data.value.text) {
            text = data.value.text
          } else if (data.value.narrativeContent) {
            text = data.value.narrativeContent
          } else {
            // Fallback to JSON string for complex objects
            text = JSON.stringify(data.value, null, 2)
          }
        }
        
        if (text && text.length > 10) {
          console.log('✅ Narrative content loaded, length:', text.length)
          setNarrativeText(text)
          return
        }
      }

      // If direct fetch failed, try pattern-based search
      console.log('🔍 Trying pattern-based search for:', narrativeKey)
      const patternResponse = await authenticatedFetch(`/api/memory/gather?pattern=${encodeURIComponent(narrativeKey)}`)
      
      if (!patternResponse.ok) {
        console.error('❌ Pattern search error:', patternResponse.status, patternResponse.statusText)
        throw new Error(`Pattern search error: ${patternResponse.status} ${patternResponse.statusText}`)
      }

      const patternText = await patternResponse.text()
      
      // Check if pattern response is HTML
      if (patternText.trim().startsWith('<!DOCTYPE') || patternText.trim().startsWith('<html')) {
        console.error('❌ Pattern search returned HTML instead of JSON')
        throw new Error('Pattern search returned HTML instead of JSON - possible routing issue')
      }

      let patternData
      try {
        patternData = JSON.parse(patternText)
      } catch (parseError) {
        console.error('❌ Failed to parse pattern JSON response:', parseError)
        throw new Error(`Failed to parse pattern JSON response: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`)
      }
      
      console.log('📄 Pattern search result:', patternData)
      
      if (patternData.results && patternData.results.length > 0) {
        const content = patternData.results[0].value
        let text = ""
        
        if (typeof content === 'string') {
          text = content
        } else if (typeof content === 'object') {
          // Handle structured content - check for the specific structure used by narrative performance
          if (content.content) {
            text = content.content
          } else if (content.story) {
            text = content.story
          } else if (content.text) {
            text = content.text
          } else if (content.narrativeContent) {
            text = content.narrativeContent
          } else {
            text = JSON.stringify(content, null, 2)
          }
        }
        
        if (text && text.length > 10) {
          console.log('✅ Narrative content loaded via pattern search, length:', text.length)
          setNarrativeText(text)
          return
        }
      }

      console.warn('⚠️ No narrative content found for key:', narrativeKey)
      setNarrativeText("")
      
    } catch (err) {
      console.error("Error fetching narrative content:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch narrative content")
      setNarrativeText("")
    }
  }, [])

  // Fetch session status
  const fetchSessionStatus = useCallback(async () => {
    try {
      setIsLoading(true)
      console.log('🔍 Fetching session status for:', sessionId)
      const response = await authenticatedFetch(`/api/narrative-performance?sessionId=${sessionId}`)

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || `Error: ${response.statusText}`)
      }

      const data = await response.json()
      console.log('📄 Session data received:', data)

      // Update local state with session data
      if (data.session) {
        console.log('🎭 Session found:', {
          sessionId: data.session.sessionId,
          status: data.session.status,
          narrativeKey: data.session.narrativeKey,
          mode: data.session.mode
        })
        
        setStatus(data.session.status)
        setCurrentSection(data.session.currentSection || AVENSection.BREATH)
        setVoiceIntensity(data.session.customSettings?.voiceIntensity || 50)
        setMusicalPresence(data.session.customSettings?.musicalPresence || 50)
        setBreathingCadence(data.session.customSettings?.breathingCadence || 50)
        setIsPlaying(data.session.status === "playing")

        if (data.session.error) {
          setError(data.session.error)
        } else {
          setError(null)
        }

        // Try to get narrative content from session metadata first
        if (data.session.narrativeContent) {
          console.log('✅ Found narrative content directly in session')
          setNarrativeText(data.session.narrativeContent)
        } else if (data.session.metadata && data.session.metadata.narrativeContent) {
          console.log('✅ Found narrative content in session metadata')
          setNarrativeText(data.session.metadata.narrativeContent)
        } else if (data.session.narrativeKey) {
          console.log('📖 Fetching narrative content for key:', data.session.narrativeKey)
          await fetchNarrativeContent(data.session.narrativeKey)
        } else {
          console.warn('⚠️ No narrative key found in session')
          setNarrativeText("")
        }

        // Notify parent component
        if (onStatusChange) {
          onStatusChange(data.session.status)
        }
      } else {
        console.error('❌ No session data in response')
        setError("No session data received")
      }
    } catch (err) {
      console.error("Error fetching session status:", err)
      setError(err instanceof Error ? err.message : "Failed to fetch session status")
      setStatus("error")

      // Notify parent component
      if (onStatusChange) {
        onStatusChange("error")
      }
    } finally {
      setIsLoading(false)
    }
  }, [sessionId, onStatusChange, fetchNarrativeContent])

  // Initialize performance
  useEffect(() => {
    const initializePerformance = async () => {
      try {
        setIsLoading(true)
        console.log('🚀 Initializing performance for session:', sessionId)
        
        const response = await authenticatedFetch("/api/narrative-performance/initialize", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            sessionId,
          }),
        })

        console.log('📡 Initialize response status:', response.status)

        if (!response.ok) {
          const errorData = await response.json()
          console.error('❌ Initialize failed:', errorData)
          throw new Error(errorData.message || `Error: ${response.statusText}`)
        }

        const initData = await response.json()
        console.log('✅ Initialize successful:', initData)

        await fetchSessionStatus()
      } catch (err) {
        console.error("Error initializing performance:", err)
        setError(err instanceof Error ? err.message : "Failed to initialize performance")
        setStatus("error")

        // Notify parent component
        if (onStatusChange) {
          onStatusChange("error")
        }
      } finally {
        setIsLoading(false)
      }
    }

    initializePerformance()

    // Set up polling for status updates
    const intervalId = setInterval(fetchSessionStatus, 5000)

    return () => clearInterval(intervalId)
  }, [sessionId, fetchSessionStatus, onStatusChange])

  // Handle section transition
  const handleSectionTransition = async (section: AVENSection) => {
    try {
      setIsLoading(true)
      const response = await authenticatedFetch("/api/narrative-performance/transition", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sessionId,
          section,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || `Error: ${response.statusText}`)
      }

      setCurrentSection(section)
      await fetchSessionStatus()
    } catch (err) {
      console.error(`Error transitioning to section ${section}:`, err)
      setError(err instanceof Error ? err.message : `Failed to transition to section ${section}`)
    } finally {
      setIsLoading(false)
    }
  }

  // Handle play/pause
  const handlePlayPause = async () => {
    try {
      setIsLoading(true)
      const newStatus = isPlaying ? "paused" : "playing"

      const response = await authenticatedFetch("/api/narrative-performance/update-status", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sessionId,
          status: newStatus,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || `Error: ${response.statusText}`)
      }

      setIsPlaying(!isPlaying)
      setStatus(newStatus)

      // Notify parent component
      if (onStatusChange) {
        onStatusChange(newStatus)
      }
    } catch (err) {
      console.error("Error updating playback status:", err)
      setError(err instanceof Error ? err.message : "Failed to update playback status")
    } finally {
      setIsLoading(false)
    }
  }

  // Handle settings update
  const updateSettings = async (setting: "voiceIntensity" | "musicalPresence" | "breathingCadence", value: number) => {
    try {
      // Update local state immediately for responsive UI
      if (setting === "voiceIntensity") setVoiceIntensity(value)
      if (setting === "musicalPresence") setMusicalPresence(value)
      if (setting === "breathingCadence") setBreathingCadence(value)

      // Debounce the API call to avoid too many requests
      const response = await authenticatedFetch("/api/narrative-performance/update-settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sessionId,
          customSettings: {
            [setting]: value,
          },
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || `Error: ${response.statusText}`)
      }
    } catch (err) {
      console.error(`Error updating ${setting}:`, err)
      setError(err instanceof Error ? err.message : `Failed to update ${setting}`)
    }
  }

  // Get status text
  const getStatusText = () => {
    switch (status) {
      case "initializing":
        return "Initializing..."
      case "ready":
        return "Ready to play"
      case "playing":
        return "Playing"
      case "paused":
        return "Paused"
      case "completed":
        return "Completed"
      case "error":
        return "Error"
      default:
        return "Unknown status"
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-gray-800 rounded-lg p-4">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-medium text-white">Narrative Performance</h3>
          <span className="text-sm text-gray-400">{getStatusText()}</span>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-4">
          <Button
            variant={currentSection === AVENSection.BREATH ? "default" : "outline"}
            onClick={() => handleSectionTransition(AVENSection.BREATH)}
            disabled={isLoading || status === "error"}
            className={currentSection === AVENSection.BREATH ? "bg-blue-600" : "bg-gray-700"}
          >
            Breath
          </Button>
          <Button
            variant={currentSection === AVENSection.VOICE ? "default" : "outline"}
            onClick={() => handleSectionTransition(AVENSection.VOICE)}
            disabled={isLoading || status === "error"}
            className={currentSection === AVENSection.VOICE ? "bg-blue-600" : "bg-gray-700"}
          >
            Voice
          </Button>
          <Button
            variant={currentSection === AVENSection.VISUAL_PRESENCE ? "default" : "outline"}
            onClick={() => handleSectionTransition(AVENSection.VISUAL_PRESENCE)}
            disabled={isLoading || status === "error"}
            className={currentSection === AVENSection.VISUAL_PRESENCE ? "bg-blue-600" : "bg-gray-700"}
          >
            Visual Presence
          </Button>
        </div>

        <div className="h-2 bg-gray-700 rounded mb-4">
          <div
            className="h-full bg-blue-600 rounded"
            style={{ width: `${(Object.values(AVENSection).indexOf(currentSection) + 1) * 33.33}%` }}
          ></div>
        </div>

        <div className="flex justify-center space-x-4 mb-6">
          <Button
            variant="outline"
            size="icon"
            onClick={handlePlayPause}
            disabled={isLoading || status === "error" || status === "initializing"}
            className="bg-gray-700 hover:bg-gray-600"
          >
            {isPlaying ? <span className="h-4 w-4">⏸</span> : <Play className="h-4 w-4" />}
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={() => {
              const sections = Object.values(AVENSection)
              const currentIndex = sections.indexOf(currentSection)
              const nextIndex = (currentIndex + 1) % sections.length
              handleSectionTransition(sections[nextIndex])
            }}
            disabled={isLoading || status === "error" || status === "initializing"}
            className="bg-gray-700 hover:bg-gray-600"
          >
            <SkipForward className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-6">
          <div className="space-y-2">
            <div className="flex justify-between">
              <label className="text-sm font-medium text-gray-400 flex items-center">
                <Volume2 className="h-4 w-4 mr-2" /> Voice Intensity
              </label>
              <span className="text-sm text-gray-400">{voiceIntensity}%</span>
            </div>
            <Slider
              value={[voiceIntensity]}
              min={0}
              max={100}
              step={1}
              onValueChange={(value) => updateSettings("voiceIntensity", value[0])}
              disabled={isLoading || status === "error"}
              className="cursor-pointer"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between">
              <label className="text-sm font-medium text-gray-400 flex items-center">
                <Music className="h-4 w-4 mr-2" /> Musical Presence
              </label>
              <span className="text-sm text-gray-400">{musicalPresence}%</span>
            </div>
            <Slider
              value={[musicalPresence]}
              min={0}
              max={100}
              step={1}
              onValueChange={(value) => updateSettings("musicalPresence", value[0])}
              disabled={isLoading || status === "error"}
              className="cursor-pointer"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between">
              <label className="text-sm font-medium text-gray-400 flex items-center">
                <Wind className="h-4 w-4 mr-2" /> Breathing Cadence
              </label>
              <span className="text-sm text-gray-400">{breathingCadence}%</span>
            </div>
            <Slider
              value={[breathingCadence]}
              min={0}
              max={100}
              step={1}
              onValueChange={(value) => updateSettings("breathingCadence", value[0])}
              disabled={isLoading || status === "error"}
              className="cursor-pointer"
            />
          </div>
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="bg-red-900/20 border-red-800 text-red-400">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Simple Audio Generator */}
      <div className="mt-6">
        <SimpleAudioGenerator narrativeText={narrativeText} />
      </div>

      {/* Story Content Display */}
      {narrativeText && narrativeText.length > 10 && (
        <div className="mt-6">
          <Card className="bg-gray-900 border-gray-800">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white">
                <span className="text-lg">📖</span>
                Generated Story
              </CardTitle>
              <CardDescription className="text-gray-400">
                {narrativeText.length} characters • {Math.ceil(narrativeText.length / 200)} minute read
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="bg-gray-800 p-4 rounded border border-gray-700 max-h-96 overflow-y-auto">
                <div className="text-gray-300 text-sm leading-relaxed whitespace-pre-wrap">
                  {narrativeText}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Debug Information */}
      {process.env.NODE_ENV === 'development' && (
        <div className="mt-6 p-4 bg-gray-800 rounded border border-gray-700">
          <h4 className="text-sm font-medium text-gray-300 mb-2">Debug Info</h4>
          <div className="text-xs text-gray-400 space-y-1">
            <div>Session ID: {sessionId}</div>
            <div>Status: {status}</div>
            <div>Narrative Text Length: {narrativeText.length}</div>
            <div>Error: {error || 'None'}</div>
            {narrativeText.length > 0 && (
              <div className="mt-2">
                <div className="text-gray-300 mb-1">Narrative Preview:</div>
                <div className="bg-gray-900 p-2 rounded text-xs max-h-32 overflow-y-auto">
                  {narrativeText.substring(0, 500)}...
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
