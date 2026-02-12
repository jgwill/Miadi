"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Sparkles, BookOpen, Wand2, Save, Download, Eye } from "lucide-react"

type CeremonialPhase = 
  | 'miigwechiwendam' // Sacred Space
  | 'nindokendaan'    // Research
  | 'ningwaab'        // Integration
  | 'nindoodam'       // Expression
  | 'migwech';        // Closing

interface StorySession {
  sessionId?: string
  phase: CeremonialPhase
  intention?: string
  topic?: string
  outline?: string
  story?: string
  reflection?: string
}

const PHASE_INFO: Record<CeremonialPhase, { name: string; icon: string; color: string }> = {
  miigwechiwendam: { name: "Sacred Space", icon: "🙏", color: "bg-purple-500" },
  nindokendaan: { name: "Research", icon: "🔍", color: "bg-blue-500" },
  ningwaab: { name: "Integration", icon: "🧩", color: "bg-green-500" },
  nindoodam: { name: "Expression", icon: "✨", color: "bg-yellow-500" },
  migwech: { name: "Closing", icon: "🌟", color: "bg-pink-500" },
}

export function StorytellingInterface() {
  const [session, setSession] = useState<StorySession>({
    phase: 'miigwechiwendam'
  })
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<'create' | 'view'>('create')

  const [formData, setFormData] = useState({
    topic: '',
    intention: '',
    style: 'narrative' as 'narrative' | 'technical' | 'reflective' | 'ceremonial',
    length: 'medium' as 'short' | 'medium' | 'long',
  })

  const handleBeginSession = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/storytelling?action=begin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intention: formData.intention,
          participant: 'user',
          agent: 'ava'
        })
      })
      const data = await response.json()
      if (data.success) {
        setSession({
          ...session,
          sessionId: data.sessionId,
          phase: 'nindokendaan',
          intention: formData.intention
        })
      }
    } catch (error) {
      console.error('Failed to begin session:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleGenerateOutline = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/storytelling?action=outline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: formData.topic,
          intention: formData.intention,
          style: formData.style
        })
      })
      const data = await response.json()
      if (data.success) {
        setSession({
          ...session,
          phase: 'ningwaab',
          topic: formData.topic,
          outline: data.outline
        })
      }
    } catch (error) {
      console.error('Failed to generate outline:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleGenerateStory = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/storytelling', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: formData.topic,
          intention: formData.intention,
          style: formData.style,
          length: formData.length
        })
      })
      const data = await response.json()
      if (data.success) {
        setSession({
          ...session,
          phase: 'nindoodam',
          story: data.story,
          sessionId: data.sessionId
        })
      }
    } catch (error) {
      console.error('Failed to generate story:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleCloseSession = async () => {
    if (!session.sessionId || !session.reflection) return
    
    setLoading(true)
    try {
      const response = await fetch('/api/storytelling?action=close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: session.sessionId,
          reflection: session.reflection
        })
      })
      const data = await response.json()
      if (data.success) {
        setSession({
          ...session,
          phase: 'migwech'
        })
      }
    } catch (error) {
      console.error('Failed to close session:', error)
    } finally {
      setLoading(false)
    }
  }

  const currentPhaseInfo = PHASE_INFO[session.phase]

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-3xl font-bold flex items-center gap-2">
                <BookOpen className="h-8 w-8" />
                Storytelling Practice
              </CardTitle>
              <CardDescription className="mt-2">
                AI-assisted narrative generation with ceremonial alignment
              </CardDescription>
            </div>
            <Badge className={`${currentPhaseInfo.color} text-white px-4 py-2 text-lg`}>
              {currentPhaseInfo.icon} {currentPhaseInfo.name}
            </Badge>
          </div>
        </CardHeader>

        <CardContent>
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="create">Create Story</TabsTrigger>
              <TabsTrigger value="view">View & Export</TabsTrigger>
            </TabsList>

            <TabsContent value="create" className="space-y-6">
              {/* Phase 1: Sacred Space */}
              {session.phase === 'miigwechiwendam' && (
                <div className="space-y-4">
                  <h3 className="text-xl font-semibold">🙏 Miigwechiwendam - Sacred Space Creation</h3>
                  <p className="text-muted-foreground">
                    Begin by setting your intention for this storytelling practice.
                  </p>
                  
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Intention</label>
                    <Textarea
                      placeholder="What do you wish to explore or document through this story?"
                      value={formData.intention}
                      onChange={(e) => setFormData({...formData, intention: e.target.value})}
                      rows={3}
                    />
                  </div>

                  <Button 
                    onClick={handleBeginSession}
                    disabled={loading || !formData.intention}
                    className="w-full"
                  >
                    <Wand2 className="mr-2 h-4 w-4" />
                    {loading ? 'Opening Sacred Space...' : 'Begin Ceremony'}
                  </Button>
                </div>
              )}

              {/* Phase 2: Research/Outline */}
              {(session.phase === 'nindokendaan' || session.phase === 'ningwaab') && (
                <div className="space-y-4">
                  <h3 className="text-xl font-semibold">
                    {session.phase === 'nindokendaan' ? '🔍 Nindokendaan - Research Gathering' : '🧩 Ningwaab - Integration'}
                  </h3>
                  
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Story Topic</label>
                    <Input
                      placeholder="e.g., authentication-flow, team-collaboration"
                      value={formData.topic}
                      onChange={(e) => setFormData({...formData, topic: e.target.value})}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Style</label>
                      <Select value={formData.style} onValueChange={(v: any) => setFormData({...formData, style: v})}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="narrative">Narrative</SelectItem>
                          <SelectItem value="technical">Technical</SelectItem>
                          <SelectItem value="reflective">Reflective</SelectItem>
                          <SelectItem value="ceremonial">Ceremonial</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium">Length</label>
                      <Select value={formData.length} onValueChange={(v: any) => setFormData({...formData, length: v})}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="short">Short</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="long">Long</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {session.outline && (
                    <div className="p-4 bg-muted rounded-lg">
                      <h4 className="font-medium mb-2">Story Outline</h4>
                      <pre className="whitespace-pre-wrap text-sm">{session.outline}</pre>
                    </div>
                  )}

                  <div className="flex gap-2">
                    {!session.outline && (
                      <Button 
                        onClick={handleGenerateOutline}
                        disabled={loading || !formData.topic}
                        className="flex-1"
                      >
                        <Sparkles className="mr-2 h-4 w-4" />
                        {loading ? 'Generating Outline...' : 'Generate Outline'}
                      </Button>
                    )}
                    {session.outline && (
                      <Button 
                        onClick={handleGenerateStory}
                        disabled={loading}
                        className="flex-1"
                      >
                        <Wand2 className="mr-2 h-4 w-4" />
                        {loading ? 'Generating Story...' : 'Generate Full Story'}
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {/* Phase 4: Expression (Story Display) */}
              {session.phase === 'nindoodam' && session.story && (
                <div className="space-y-4">
                  <h3 className="text-xl font-semibold">✨ Nindoodam - Creative Expression</h3>
                  
                  <div className="p-6 bg-muted rounded-lg">
                    <div className="prose prose-invert max-w-none">
                      {session.story}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Reflection</label>
                    <Textarea
                      placeholder="Reflect on the generated story. What insights emerged?"
                      value={session.reflection || ''}
                      onChange={(e) => setSession({...session, reflection: e.target.value})}
                      rows={4}
                    />
                  </div>

                  <Button 
                    onClick={handleCloseSession}
                    disabled={loading || !session.reflection}
                    className="w-full"
                  >
                    <Save className="mr-2 h-4 w-4" />
                    {loading ? 'Closing Ceremony...' : 'Complete & Close Ceremony'}
                  </Button>
                </div>
              )}

              {/* Phase 5: Closing */}
              {session.phase === 'migwech' && (
                <div className="space-y-4 text-center py-8">
                  <h3 className="text-2xl font-semibold">🌟 Migwech - Ceremony Complete</h3>
                  <p className="text-muted-foreground">
                    Your story has been created and saved. The reflection has been captured.
                  </p>
                  <Button 
                    onClick={() => {
                      setSession({ phase: 'miigwechiwendam' })
                      setFormData({ topic: '', intention: '', style: 'narrative', length: 'medium' })
                    }}
                    variant="outline"
                  >
                    Begin New Story
                  </Button>
                </div>
              )}
            </TabsContent>

            <TabsContent value="view" className="space-y-4">
              {session.story ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-semibold">Generated Story</h3>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm">
                        <Eye className="mr-2 h-4 w-4" />
                        Preview
                      </Button>
                      <Button variant="outline" size="sm">
                        <Download className="mr-2 h-4 w-4" />
                        Export
                      </Button>
                    </div>
                  </div>

                  <Card>
                    <CardHeader>
                      <CardTitle>{formData.topic}</CardTitle>
                      <CardDescription>
                        Style: {formData.style} | Length: {formData.length}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="prose prose-invert max-w-none">
                        {session.story}
                      </div>
                    </CardContent>
                  </Card>

                  {session.reflection && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Reflection</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-muted-foreground">{session.reflection}</p>
                      </CardContent>
                    </Card>
                  )}
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <BookOpen className="h-16 w-16 mx-auto mb-4 opacity-50" />
                  <p>No story generated yet. Create your first story in the Create tab.</p>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
