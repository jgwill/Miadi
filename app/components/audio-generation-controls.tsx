"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { 
  Volume2, 
  Music, 
  PlayCircle, 
  PauseCircle, 
  StopCircle, 
  Download,
  Loader2,
  CheckCircle,
  AlertTriangle,
  Mic
} from "lucide-react"

interface AudioGenerationControlsProps {
  sessionId: string
}

interface AudioRecord {
  audioId: string
  status: 'generating' | 'completed' | 'error'
  audioUrl?: string
  duration?: number
  fileSize?: number
  error?: string
  voiceProfile?: string
  createdAt: string
}

export default function AudioGenerationControls({ sessionId }: AudioGenerationControlsProps) {
  const [narrativeText, setNarrativeText] = useState("")
  const [voiceProfile, setVoiceProfile] = useState("default")
  const [speakingRate, setSpeakingRate] = useState([0.9])
  const [pitch, setPitch] = useState([0.0])
  const [volumeGain, setVolumeGain] = useState([0.0])
  const [isGenerating, setIsGenerating] = useState(false)
  const [currentAudio, setCurrentAudio] = useState<HTMLAudioElement | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [audioRecords, setAudioRecords] = useState<AudioRecord[]>([])
  const [error, setError] = useState<string | null>(null)
  const [generationProgress, setGenerationProgress] = useState(0)

  const voiceProfiles = [
    { value: "default", label: "Default (High-Quality Narrative)" },
    { value: "mia", label: "Mia (Clear Professional)" },
    { value: "miette", label: "Miette (Warm Storytelling)" },
    { value: "resonova", label: "ResoNova (Deep Resonant)" },
    { value: "seraphine", label: "Seraphine (Ethereal Refined)" }
  ]

  // Load existing audio files for this session
  const loadAudioFiles = useCallback(async () => {
    try {
      const response = await fetch(`/api/narrative-performance/audio?sessionId=${sessionId}`)
      if (response.ok) {
        const data = await response.json()
        setAudioRecords(data.audioFiles || [])
      }
    } catch (err) {
      console.error("Error loading audio files:", err)
    }
  }, [sessionId])

  useEffect(() => {
    loadAudioFiles()
    const interval = setInterval(loadAudioFiles, 5000) // Refresh every 5 seconds
    return () => clearInterval(interval)
  }, [loadAudioFiles])

  // Check text length and provide feedback
  const getTextLengthStatus = () => {
    const length = narrativeText.length
    if (length < 10) return { status: "too-short", message: "Text too short (minimum 10 characters)" }
    if (length > 4000) return { status: "too-long", message: "Text too long (maximum 4000 characters for optimal TTS)" }
    if (length > 3000) return { status: "warning", message: "Text is long - consider splitting for better results" }
    return { status: "good", message: `${length} characters - good length for TTS` }
  }

  // Generate audio
  const generateAudio = async () => {
    if (!narrativeText.trim()) {
      setError("Please enter narrative text")
      return
    }

    try {
      setIsGenerating(true)
      setError(null)
      setGenerationProgress(10)

      const response = await fetch("/api/narrative-performance/generate-audio", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sessionId,
          narrativeText,
          voiceProfile,
          customSettings: {
            speakingRate: speakingRate[0],
            pitch: pitch[0],
            volumeGain: volumeGain[0]
          }
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || "Failed to start audio generation")
      }

      const data = await response.json()
      setGenerationProgress(50)

      // Poll for completion
      const audioId = data.audioId
      let attempts = 0
      const maxAttempts = 60 // 5 minutes max
      
      const pollStatus = async () => {
        try {
          const statusResponse = await fetch(`/api/narrative-performance/generate-audio?audioId=${audioId}`)
          if (statusResponse.ok) {
            const statusData = await statusResponse.json()
            
            if (statusData.status === "completed") {
              setGenerationProgress(100)
              setTimeout(() => {
                setIsGenerating(false)
                setGenerationProgress(0)
                loadAudioFiles()
              }, 1000)
              return
            } else if (statusData.status === "error") {
              throw new Error(statusData.error || "Audio generation failed")
            } else {
              // Still generating
              setGenerationProgress(50 + (attempts * 2)) // Gradual progress
              attempts++
              if (attempts < maxAttempts) {
                setTimeout(pollStatus, 5000)
              } else {
                throw new Error("Audio generation timed out")
              }
            }
          }
        } catch (err) {
          setError(err instanceof Error ? err.message : "Error checking generation status")
          setIsGenerating(false)
          setGenerationProgress(0)
        }
      }

      setTimeout(pollStatus, 2000) // Start polling after 2 seconds

    } catch (err) {
      setError(err instanceof Error ? err.message : "Audio generation failed")
      setIsGenerating(false)
      setGenerationProgress(0)
    }
  }

  // Play audio
  const playAudio = (audioUrl: string) => {
    if (currentAudio) {
      currentAudio.pause()
      currentAudio.currentTime = 0
    }

    const audio = new Audio(audioUrl)
    audio.onloadstart = () => setIsPlaying(true)
    audio.onended = () => setIsPlaying(false)
    audio.onerror = () => {
      setIsPlaying(false)
      setError("Failed to play audio")
    }
    
    setCurrentAudio(audio)
    audio.play().catch(err => {
      setError("Failed to play audio: " + err.message)
      setIsPlaying(false)
    })
  }

  // Stop audio
  const stopAudio = () => {
    if (currentAudio) {
      currentAudio.pause()
      currentAudio.currentTime = 0
      setIsPlaying(false)
    }
  }

  // Delete audio
  const deleteAudio = async (audioId: string) => {
    try {
      const response = await fetch(`/api/narrative-performance/audio?audioId=${audioId}`, {
        method: "DELETE"
      })
      
      if (response.ok) {
        loadAudioFiles()
      } else {
        const errorData = await response.json()
        setError(errorData.error || "Failed to delete audio")
      }
    } catch (err) {
      setError("Failed to delete audio")
    }
  }

  const textStatus = getTextLengthStatus()

  return (
    <div className="space-y-6">
      {/* Audio Generation */}
      <Card className="bg-gray-900 border-gray-800">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white">
            <Mic className="w-5 h-5" />
            Audio Generation
          </CardTitle>
          <CardDescription className="text-gray-400">
            Convert narrative text to audio using advanced text-to-speech
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Narrative Text Input */}
          <div className="space-y-2">
            <Label htmlFor="narrative-text" className="text-gray-300">
              Narrative Text
            </Label>
            <Textarea
              id="narrative-text"
              placeholder="Enter your narrative text here..."
              value={narrativeText}
              onChange={(e) => setNarrativeText(e.target.value)}
              className="bg-gray-800 border-gray-700 text-white min-h-[120px]"
              disabled={isGenerating}
            />
            <div className="flex items-center justify-between">
              <Badge 
                variant={textStatus.status === "good" ? "default" : 
                        textStatus.status === "warning" ? "secondary" : "destructive"}
                className="text-xs"
              >
                {textStatus.message}
              </Badge>
              <span className="text-xs text-gray-400">
                {narrativeText.length}/4000 characters
              </span>
            </div>
          </div>

          {/* Voice Profile Selection */}
          <div className="space-y-2">
            <Label className="text-gray-300">Voice Profile</Label>
            <Select value={voiceProfile} onValueChange={setVoiceProfile} disabled={isGenerating}>
              <SelectTrigger className="bg-gray-800 border-gray-700 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-gray-800 border-gray-700">
                {voiceProfiles.map((profile) => (
                  <SelectItem key={profile.value} value={profile.value} className="text-white">
                    {profile.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Voice Settings */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-gray-300">Speaking Rate</Label>
              <Slider
                value={speakingRate}
                onValueChange={setSpeakingRate}
                min={0.25}
                max={4.0}
                step={0.1}
                disabled={isGenerating}
                className="py-4"
              />
              <div className="text-xs text-gray-400 text-center">{speakingRate[0].toFixed(1)}x</div>
            </div>

            <div className="space-y-2">
              <Label className="text-gray-300">Pitch</Label>
              <Slider
                value={pitch}
                onValueChange={setPitch}
                min={-20.0}
                max={20.0}
                step={0.5}
                disabled={isGenerating}
                className="py-4"
              />
              <div className="text-xs text-gray-400 text-center">{pitch[0] > 0 ? '+' : ''}{pitch[0].toFixed(1)} st</div>
            </div>

            <div className="space-y-2">
              <Label className="text-gray-300">Volume Gain</Label>
              <Slider
                value={volumeGain}
                onValueChange={setVolumeGain}
                min={-96.0}
                max={16.0}
                step={1.0}
                disabled={isGenerating}
                className="py-4"
              />
              <div className="text-xs text-gray-400 text-center">{volumeGain[0] > 0 ? '+' : ''}{volumeGain[0].toFixed(0)} dB</div>
            </div>
          </div>

          {/* Generation Progress */}
          {isGenerating && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-sm text-gray-300">Generating audio...</span>
              </div>
              <Progress value={generationProgress} className="w-full" />
            </div>
          )}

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
            disabled={isGenerating || narrativeText.length < 10}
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
        </CardContent>
      </Card>

      {/* Generated Audio Files */}
      {audioRecords.length > 0 && (
        <Card className="bg-gray-900 border-gray-800">
          <CardHeader>
            <CardTitle className="text-white">Generated Audio Files</CardTitle>
            <CardDescription className="text-gray-400">
              {audioRecords.length} audio file{audioRecords.length !== 1 ? 's' : ''} for this session
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {audioRecords.map((record) => (
                <div
                  key={record.audioId}
                  className="flex items-center justify-between p-3 bg-gray-800 rounded-lg border border-gray-700"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      {record.status === "completed" && <CheckCircle className="w-4 h-4 text-green-400" />}
                      {record.status === "generating" && <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />}
                      {record.status === "error" && <AlertTriangle className="w-4 h-4 text-red-400" />}
                    </div>
                    <div>
                      <div className="text-sm font-medium text-white">
                        {record.voiceProfile} voice
                      </div>
                      <div className="text-xs text-gray-400">
                        {record.status === "completed" && record.duration && `${record.duration}s`}
                        {record.status === "completed" && record.fileSize && ` • ${Math.round(record.fileSize / 1024)}KB`}
                        {record.status === "error" && record.error}
                        {record.status === "generating" && "Processing..."}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {record.status === "completed" && record.audioUrl && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => playAudio(record.audioUrl!)}
                          className="border-gray-600 hover:bg-gray-700"
                        >
                          <PlayCircle className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => window.open(record.audioUrl, '_blank')}
                          className="border-gray-600 hover:bg-gray-700"
                        >
                          <Download className="w-4 h-4" />
                        </Button>
                      </>
                    )}
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => deleteAudio(record.audioId)}
                      className="bg-red-600 hover:bg-red-700"
                    >
                      ×
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {/* Audio Player Controls */}
            {isPlaying && (
              <div className="mt-4 p-3 bg-gray-800 rounded-lg border border-gray-700">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-300">Audio Playing</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={stopAudio}
                    className="border-gray-600 hover:bg-gray-700"
                  >
                    <StopCircle className="w-4 h-4 mr-2" />
                    Stop
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
