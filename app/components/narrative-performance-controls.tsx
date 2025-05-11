"use client"

import { useState, useEffect } from "react"
import { AVENSection, type PerformanceMode } from "@/app/api/narrative-performance/route"
import { Slider } from "@/components/ui/slider"
import { Button } from "@/components/ui/button"
import { Play, Pause, SkipForward, Volume2, Music, Wind } from "lucide-react"

interface PerformanceControlsProps {
  sessionId: string
  onStatusChange?: (status: string) => void
}

interface PerformanceSession {
  sessionId: string
  narrativeKey: string
  mode: PerformanceMode
  currentSection: AVENSection
  currentSegmentId: string | null
  progress: number
  customSettings: {
    voiceIntensity: number
    musicalPresence: number
    breathingCadence: number
  }
  narrativeStructure?: any
  audioUrl?: string
  status: "initializing" | "ready" | "playing" | "paused" | "completed" | "error"
  error?: string
  createdAt: string
  updatedAt: string
}

export default function NarrativePerformanceControls({ sessionId, onStatusChange }: PerformanceControlsProps) {
  const [session, setSession] = useState<PerformanceSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null)

  // Custom settings state
  const [voiceIntensity, setVoiceIntensity] = useState(50)
  const [musicalPresence, setMusicalPresence] = useState(50)
  const [breathingCadence, setBreathingCadence] = useState(50)

  // Fetch session data
  const fetchSession = async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch(`/api/narrative-performance?sessionId=${sessionId}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
        },
      })

      if (!response.ok) {
        throw new Error(`Error fetching session: ${response.statusText}`)
      }

      const data = await response.json()
      setSession(data)

      // Update local state with session settings
      setVoiceIntensity(data.customSettings.voiceIntensity)
      setMusicalPresence(data.customSettings.musicalPresence)
      setBreathingCadence(data.customSettings.breathingCadence)

      // Initialize audio if URL is available
      if (data.audioUrl && !audio) {
        const audioElement = new Audio(data.audioUrl)
        setAudio(audioElement)
      }

      // Notify parent of status change
      if (onStatusChange) {
        onStatusChange(data.status)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setLoading(false)
    }
  }

  // Initialize component
  useEffect(() => {
    fetchSession()

    // Set up polling for updates
    const intervalId = setInterval(fetchSession, 5000)

    // Clean up
    return () => {
      clearInterval(intervalId)
      if (audio) {
        audio.pause()
      }
    }
  }, [sessionId])

  // Handle play/pause
  const togglePlayPause = async () => {
    if (!session || !audio) return

    if (session.status === "playing") {
      audio.pause()
      await updateSessionStatus("paused")
    } else {
      await audio.play()
      await updateSessionStatus("playing")
    }
  }

  // Update session status
  const updateSessionStatus = async (status: "playing" | "paused" | "completed") => {
    try {
      const response = await fetch(`/api/narrative-performance/update-status`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
        },
        body: JSON.stringify({
          sessionId,
          status,
        }),
      })

      if (!response.ok) {
        throw new Error(`Error updating status: ${response.statusText}`)
      }

      // Refresh session data
      fetchSession()
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    }
  }

  // Update custom settings
  const updateCustomSettings = async () => {
    try {
      const response = await fetch(`/api/narrative-performance/update-settings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
        },
        body: JSON.stringify({
          sessionId,
          customSettings: {
            voiceIntensity,
            musicalPresence,
            breathingCadence,
          },
        }),
      })

      if (!response.ok) {
        throw new Error(`Error updating settings: ${response.statusText}`)
      }

      // Refresh session data
      fetchSession()
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    }
  }

  // Skip to next section
  const skipToNextSection = async () => {
    if (!session) return

    let nextSection: AVENSection

    switch (session.currentSection) {
      case AVENSection.BREATH:
        nextSection = AVENSection.VOICE
        break
      case AVENSection.VOICE:
        nextSection = AVENSection.VISUAL_PRESENCE
        break
      default:
        return // Already at the last section
    }

    try {
      const response = await fetch(`/api/narrative-performance/transition`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
        },
        body: JSON.stringify({
          sessionId,
          section: nextSection,
        }),
      })

      if (!response.ok) {
        throw new Error(`Error transitioning to section: ${response.statusText}`)
      }

      // Refresh session data
      fetchSession()
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    }
  }

  if (loading && !session) {
    return <div className="p-4 text-center">Loading performance controls...</div>
  }

  if (error) {
    return <div className="p-4 text-center text-red-500">Error: {error}</div>
  }

  if (!session) {
    return <div className="p-4 text-center">No performance session found</div>
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium dark:text-white">Narrative Performance</h3>
        <div className="text-sm text-gray-500 dark:text-gray-400">
          {session.status === "initializing"
            ? "Initializing..."
            : session.status === "ready"
              ? "Ready to play"
              : session.status === "playing"
                ? "Playing"
                : session.status === "paused"
                  ? "Paused"
                  : session.status === "completed"
                    ? "Completed"
                    : "Error"}
        </div>
      </div>

      {/* Section indicator */}
      <div className="grid grid-cols-3 gap-1 mb-2">
        <div
          className={`text-center text-xs py-1 rounded ${
            session.currentSection === AVENSection.BREATH
              ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
              : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400"
          }`}
        >
          Breath
        </div>
        <div
          className={`text-center text-xs py-1 rounded ${
            session.currentSection === AVENSection.VOICE
              ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
              : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400"
          }`}
        >
          Voice
        </div>
        <div
          className={`text-center text-xs py-1 rounded ${
            session.currentSection === AVENSection.VISUAL_PRESENCE
              ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
              : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-400"
          }`}
        >
          Visual Presence
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
        <div
          className="bg-blue-600 dark:bg-blue-500 h-2.5 rounded-full"
          style={{ width: `${session.progress}%` }}
        ></div>
      </div>

      {/* Playback controls */}
      <div className="flex items-center justify-center space-x-4">
        <Button
          variant="outline"
          size="icon"
          onClick={togglePlayPause}
          disabled={!session.audioUrl || session.status === "initializing" || session.status === "error"}
        >
          {session.status === "playing" ? <Pause size={18} /> : <Play size={18} />}
        </Button>
        <Button
          variant="outline"
          size="icon"
          onClick={skipToNextSection}
          disabled={
            session.currentSection === AVENSection.VISUAL_PRESENCE ||
            session.status === "initializing" ||
            session.status === "error"
          }
        >
          <SkipForward size={18} />
        </Button>
      </div>

      {/* Custom settings */}
      <div className="space-y-4 pt-2">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm flex items-center dark:text-gray-300">
              <Volume2 size={16} className="mr-1" /> Voice Intensity
            </label>
            <span className="text-xs text-gray-500 dark:text-gray-400">{voiceIntensity}%</span>
          </div>
          <Slider
            value={[voiceIntensity]}
            min={0}
            max={100}
            step={1}
            onValueChange={(value) => setVoiceIntensity(value[0])}
            onValueCommit={updateCustomSettings}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm flex items-center dark:text-gray-300">
              <Music size={16} className="mr-1" /> Musical Presence
            </label>
            <span className="text-xs text-gray-500 dark:text-gray-400">{musicalPresence}%</span>
          </div>
          <Slider
            value={[musicalPresence]}
            min={0}
            max={100}
            step={1}
            onValueChange={(value) => setMusicalPresence(value[0])}
            onValueCommit={updateCustomSettings}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-sm flex items-center dark:text-gray-300">
              <Wind size={16} className="mr-1" /> Breathing Cadence
            </label>
            <span className="text-xs text-gray-500 dark:text-gray-400">{breathingCadence}%</span>
          </div>
          <Slider
            value={[breathingCadence]}
            min={0}
            max={100}
            step={1}
            onValueChange={(value) => setBreathingCadence(value[0])}
            onValueCommit={updateCustomSettings}
          />
        </div>
      </div>

      {/* Error message */}
      {session.error && (
        <div className="mt-2 p-2 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 text-sm rounded">
          {session.error}
        </div>
      )}
    </div>
  )
}
