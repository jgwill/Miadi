"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { AVENSection } from "@/app/api/narrative-performance/route"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { AlertCircle, Volume2, Music, Wind, Play, SkipForward } from "lucide-react"
import SimpleAudioGenerator from "./simple-audio-generator"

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

      const response = await fetch(`/api/memory/gather?pattern=${encodeURIComponent(narrativeKey)}`)
      if (response.ok) {
        const data = await response.json()
        if (data.results && data.results.length > 0) {
          const content = data.results[0].value
          let text = ""
          
          if (typeof content === 'string') {
            text = content
          } else if (typeof content === 'object' && content.text) {
            text = content.text
          } else if (typeof content === 'object' && content.content) {
            text = content.content
          } else if (typeof content === 'object') {
            text = JSON.stringify(content, null, 2)
          }
          
          setNarrativeText(text)
        }
      }
    } catch (err) {
      console.error("Error fetching narrative content:", err)
    }
  }, [])

  // Fetch session status
  const fetchSessionStatus = useCallback(async () => {
    try {
      setIsLoading(true)
      const response = await fetch(`/api/narrative-performance?sessionId=${sessionId}`)

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.message || `Error: ${response.statusText}`)
      }

      const data = await response.json()

      // Update local state with session data
      if (data.session) {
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

        // Fetch narrative content if we have a narrative key
        if (data.session.narrativeKey) {
          await fetchNarrativeContent(data.session.narrativeKey)
        }

        // Notify parent component
        if (onStatusChange) {
          onStatusChange(data.session.status)
        }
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
  }, [sessionId, onStatusChange])

  // Initialize performance
  useEffect(() => {
    const initializePerformance = async () => {
      try {
        setIsLoading(true)
        const response = await fetch("/api/narrative-performance/initialize", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            sessionId,
          }),
        })

        if (!response.ok) {
          const errorData = await response.json()
          throw new Error(errorData.message || `Error: ${response.statusText}`)
        }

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
      const response = await fetch("/api/narrative-performance/transition", {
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

      const response = await fetch("/api/narrative-performance/update-status", {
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
      const response = await fetch("/api/narrative-performance/update-settings", {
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
    </div>
  )
}
