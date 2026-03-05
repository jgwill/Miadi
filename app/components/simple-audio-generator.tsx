"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Volume2, Download, Loader2, Play, AlertTriangle } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"

interface SimpleAudioGeneratorProps {
  narrativeText: string
}

export default function SimpleAudioGenerator({ narrativeText }: SimpleAudioGeneratorProps) {
  const [isGenerating, setIsGenerating] = useState(false)
  const [voiceProfile, setVoiceProfile] = useState("default")
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const voiceOptions = [
    { value: "default", label: "Default Voice" },
    { value: "mia", label: "Mia (Professional)" },
    { value: "miette", label: "Miette (Storytelling)" },
    { value: "resonova", label: "ResoNova (Deep)" },
    { value: "seraphine", label: "Seraphine (Ethereal)" }
  ]

  const generateAudio = async () => {
    if (!narrativeText || narrativeText.length < 10) {
      setError("Need narrative text to generate audio")
      return
    }

    try {
      setIsGenerating(true)
      setError(null)
      setAudioUrl(null)

      // Generate temporary session ID for standalone audio generation
      const tempSessionId = `temp_audio_${Date.now()}`

      // Use the full audio generation API
      const response = await fetch("/api/narrative-performance/generate-audio", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sessionId: tempSessionId,
          narrativeText: narrativeText,
          voiceProfile: voiceProfile,
          customSettings: {
            speakingRate: 0.9,
            pitch: 0.0,
            volumeGain: 0.0
          }
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Audio generation failed")
      }

      const data = await response.json()
      
      if (data.status === 'generating') {
        // Poll for completion
        await pollAudioStatus(data.audioId)
      } else {
        throw new Error("Unexpected response from audio generation")
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : "Audio generation failed")
    } finally {
      setIsGenerating(false)
    }
  }

  const pollAudioStatus = async (audioId: string) => {
    const maxAttempts = 30 // Max 60 seconds (30 * 2s intervals)
    let attempts = 0

    const checkStatus = async (): Promise<void> => {
      try {
        const response = await fetch(`/api/narrative-performance/generate-audio?audioId=${audioId}`)
        
        if (!response.ok) {
          throw new Error("Failed to check audio status")
        }

        const status = await response.json()
        
        if (status.status === 'completed' && status.audioUrl) {
          setAudioUrl(status.audioUrl)
          return
        } else if (status.status === 'error') {
          throw new Error(status.error || "Audio generation failed")
        } else if (status.status === 'generating') {
          attempts++
          if (attempts >= maxAttempts) {
            throw new Error("Audio generation timeout - please try again")
          }
          
          // Wait 2 seconds before checking again
          setTimeout(() => checkStatus(), 2000)
        }
      } catch (err) {
        throw err
      }
    }

    await checkStatus()
  }

  const playAudio = () => {
    if (audioUrl) {
      const audio = new Audio(audioUrl)
      audio.play().catch(err => {
        setError("Failed to play audio: " + err.message)
      })
    }
  }

  if (!narrativeText || narrativeText.length < 10) {
    return (
      <Card className="bg-gray-900 border-gray-800">
        <CardContent className="pt-6">
          <p className="text-gray-400 text-sm text-center">
            Load narrative content to enable audio generation
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="bg-gray-900 border-gray-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-white">
          <Volume2 className="w-5 h-5" />
          Generate Audio
        </CardTitle>
        <CardDescription className="text-gray-400">
          Convert narrative to speech using AI voices
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Voice Selection */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">Voice</label>
          <Select value={voiceProfile} onValueChange={setVoiceProfile} disabled={isGenerating}>
            <SelectTrigger className="bg-gray-800 border-gray-700 text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-gray-800 border-gray-700">
              {voiceOptions.map((option) => (
                <SelectItem key={option.value} value={option.value} className="text-white">
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Text Info */}
        <div className="text-xs text-gray-400">
          {narrativeText.length} characters
          {narrativeText.length > 4000 && (
            <span className="text-yellow-400 ml-2">
              (Will be truncated to 4000 chars)
            </span>
          )}
        </div>

        {/* Error Display */}
        {error && (
          <Alert className="border-red-500 bg-red-500/10">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription className="text-red-400">
              {error}
            </AlertDescription>
          </Alert>
        )}

        {/* Generate Button */}
        <Button
          onClick={generateAudio}
          disabled={isGenerating}
          className="w-full bg-purple-600 hover:bg-purple-700"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Generating Audio...
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 mr-2" />
              Generate Audio
            </>
          )}
        </Button>

        {/* Audio Player */}
        {audioUrl && (
          <div className="pt-4 border-t border-gray-700">
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                onClick={playAudio}
                className="bg-green-600 hover:bg-green-700"
              >
                <Play className="w-4 h-4 mr-2" />
                Play
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => window.open(audioUrl, '_blank')}
                className="border-gray-600 hover:bg-gray-700"
              >
                <Download className="w-4 h-4 mr-2" />
                Download
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
