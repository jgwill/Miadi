"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BookMarked, Plus, Download, MapPin, Activity, Calendar, TrendingUp } from "lucide-react"

type CeremonialPhase = 
  | 'miigwechiwendam'
  | 'nindokendaan'
  | 'ningwaab'
  | 'nindoodam'
  | 'migwech'

type EntryType = 
  | 'intention'
  | 'observation'
  | 'hypothesis'
  | 'data'
  | 'synthesis'
  | 'action'
  | 'reflection'
  | 'learning'

interface DiaryEntry {
  id: string
  timestamp: string
  participant: string
  agent?: string
  phase: CeremonialPhase
  entryType: EntryType
  content: string
  metadata: {
    location?: {
      lat: number
      lon: number
      name?: string
    }
    activity?: string
    weather?: string
    emotionalTone?: string
    tags?: string[]
  }
}

interface DiaryStats {
  totalEntries: number
  byPhase: Record<CeremonialPhase, number>
  byEntryType: Record<EntryType, number>
  dateRange: {
    earliest: string
    latest: string
  }
}

const PHASE_INFO: Record<CeremonialPhase, { name: string; icon: string; color: string }> = {
  miigwechiwendam: { name: "Sacred Space", icon: "🙏", color: "purple" },
  nindokendaan: { name: "Research", icon: "🔍", color: "blue" },
  ningwaab: { name: "Integration", icon: "🧩", color: "green" },
  nindoodam: { name: "Expression", icon: "✨", color: "yellow" },
  migwech: { name: "Closing", icon: "🌟", color: "pink" },
}

export function CeremonialDiaryViewer() {
  const [entries, setEntries] = useState<DiaryEntry[]>([])
  const [stats, setStats] = useState<DiaryStats | null>(null)
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<'entries' | 'create' | 'stats'>('entries')
  
  const [newEntry, setNewEntry] = useState({
    content: '',
    phase: 'miigwechiwendam' as CeremonialPhase,
    entryType: 'observation' as EntryType,
    tags: '',
  })

  useEffect(() => {
    loadEntries()
    loadStats()
  }, [])

  const loadEntries = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/ceremonial-diary?participant=user&limit=50')
      const data = await response.json()
      if (data.success) {
        setEntries(data.entries)
      }
    } catch (error) {
      console.error('Failed to load entries:', error)
    } finally {
      setLoading(false)
    }
  }

  const loadStats = async () => {
    try {
      const response = await fetch('/api/ceremonial-diary?participant=user&stats=true')
      const data = await response.json()
      if (data.success) {
        setStats(data.stats)
      }
    } catch (error) {
      console.error('Failed to load stats:', error)
    }
  }

  const handleCreateEntry = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/ceremonial-diary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: newEntry.content,
          participant: 'user',
          phase: newEntry.phase,
          entryType: newEntry.entryType,
          agent: 'ava',
          metadata: {
            tags: newEntry.tags ? newEntry.tags.split(',').map(t => t.trim()) : []
          }
        })
      })
      const data = await response.json()
      if (data.success) {
        setNewEntry({
          content: '',
          phase: 'miigwechiwendam',
          entryType: 'observation',
          tags: ''
        })
        loadEntries()
        loadStats()
        setActiveTab('entries')
      }
    } catch (error) {
      console.error('Failed to create entry:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleExport = async () => {
    try {
      const response = await fetch('/api/ceremonial-diary?participant=user&export=markdown')
      const markdown = await response.text()
      
      const blob = new Blob([markdown], { type: 'text/markdown' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `diary-export-${Date.now()}.md`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Failed to export:', error)
    }
  }

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-3xl font-bold flex items-center gap-2">
                <BookMarked className="h-8 w-8" />
                Ceremonial Diary
              </CardTitle>
              <CardDescription className="mt-2">
                Your journey through the five ceremonial phases
              </CardDescription>
            </div>
            <Button onClick={handleExport} variant="outline">
              <Download className="mr-2 h-4 w-4" />
              Export
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="entries">Entries</TabsTrigger>
              <TabsTrigger value="create">New Entry</TabsTrigger>
              <TabsTrigger value="stats">Statistics</TabsTrigger>
            </TabsList>

            <TabsContent value="entries" className="space-y-4">
              {loading && <div className="text-center py-8">Loading entries...</div>}
              
              {!loading && entries.length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  <BookMarked className="h-16 w-16 mx-auto mb-4 opacity-50" />
                  <p>No diary entries yet. Create your first entry!</p>
                </div>
              )}

              {!loading && entries.map((entry) => {
                const phaseInfo = PHASE_INFO[entry.phase]
                return (
                  <Card key={entry.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <Badge variant="outline" className={`bg-${phaseInfo.color}-500/10`}>
                              {phaseInfo.icon} {phaseInfo.name}
                            </Badge>
                            <Badge variant="secondary">{entry.entryType}</Badge>
                            {entry.agent && <Badge variant="outline">🌸 {entry.agent}</Badge>}
                          </div>
                          <CardDescription className="flex items-center gap-4 text-xs">
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {new Date(entry.timestamp).toLocaleString()}
                            </span>
                            {entry.metadata.location && (
                              <span className="flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {entry.metadata.location.name || 'Location recorded'}
                              </span>
                            )}
                            {entry.metadata.activity && (
                              <span className="flex items-center gap-1">
                                <Activity className="h-3 w-3" />
                                {entry.metadata.activity}
                              </span>
                            )}
                          </CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="whitespace-pre-wrap text-sm">{entry.content}</p>
                      {entry.metadata.tags && entry.metadata.tags.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-4">
                          {entry.metadata.tags.map((tag, i) => (
                            <Badge key={i} variant="outline" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </TabsContent>

            <TabsContent value="create" className="space-y-4">
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Ceremonial Phase</label>
                  <div className="grid grid-cols-5 gap-2">
                    {Object.entries(PHASE_INFO).map(([phase, info]) => (
                      <Button
                        key={phase}
                        variant={newEntry.phase === phase ? "default" : "outline"}
                        onClick={() => setNewEntry({...newEntry, phase: phase as CeremonialPhase})}
                        className="flex flex-col h-auto py-3"
                      >
                        <span className="text-2xl mb-1">{info.icon}</span>
                        <span className="text-xs">{info.name}</span>
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Entry Type</label>
                  <div className="grid grid-cols-4 gap-2">
                    {['intention', 'observation', 'synthesis', 'reflection'].map((type) => (
                      <Button
                        key={type}
                        variant={newEntry.entryType === type ? "default" : "outline"}
                        onClick={() => setNewEntry({...newEntry, entryType: type as EntryType})}
                        size="sm"
                      >
                        {type}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Content</label>
                  <Textarea
                    placeholder="Write your diary entry..."
                    value={newEntry.content}
                    onChange={(e) => setNewEntry({...newEntry, content: e.target.value})}
                    rows={8}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Tags (comma-separated)</label>
                  <Input
                    placeholder="e.g., authentication, security, reflection"
                    value={newEntry.tags}
                    onChange={(e) => setNewEntry({...newEntry, tags: e.target.value})}
                  />
                </div>

                <Button 
                  onClick={handleCreateEntry}
                  disabled={loading || !newEntry.content}
                  className="w-full"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  {loading ? 'Creating Entry...' : 'Create Entry'}
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="stats" className="space-y-4">
              {stats && (
                <div className="space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <TrendingUp className="h-5 w-5" />
                        Overview
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div>
                          <div className="text-2xl font-bold">{stats.totalEntries}</div>
                          <div className="text-sm text-muted-foreground">Total Entries</div>
                        </div>
                        <div>
                          <div className="text-2xl font-bold">
                            {new Date(stats.dateRange.earliest).toLocaleDateString()}
                          </div>
                          <div className="text-sm text-muted-foreground">First Entry</div>
                        </div>
                        <div>
                          <div className="text-2xl font-bold">
                            {new Date(stats.dateRange.latest).toLocaleDateString()}
                          </div>
                          <div className="text-sm text-muted-foreground">Latest Entry</div>
                        </div>
                        <div>
                          <div className="text-2xl font-bold">
                            {Math.ceil((new Date(stats.dateRange.latest).getTime() - new Date(stats.dateRange.earliest).getTime()) / (1000 * 60 * 60 * 24))}
                          </div>
                          <div className="text-sm text-muted-foreground">Days Active</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Entries by Ceremonial Phase</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {Object.entries(stats.byPhase).map(([phase, count]) => {
                          const phaseInfo = PHASE_INFO[phase as CeremonialPhase]
                          const percentage = (count / stats.totalEntries) * 100
                          return (
                            <div key={phase} className="space-y-1">
                              <div className="flex items-center justify-between text-sm">
                                <span className="flex items-center gap-2">
                                  <span>{phaseInfo.icon}</span>
                                  <span>{phaseInfo.name}</span>
                                </span>
                                <span className="font-medium">{count}</span>
                              </div>
                              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                                <div 
                                  className={`h-full bg-${phaseInfo.color}-500`}
                                  style={{ width: `${percentage}%` }}
                                />
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Entries by Type</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {Object.entries(stats.byEntryType).map(([type, count]) => (
                          <div key={type} className="text-center p-4 bg-secondary rounded-lg">
                            <div className="text-2xl font-bold">{count}</div>
                            <div className="text-sm text-muted-foreground capitalize">{type}</div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {!stats && (
                <div className="text-center py-12 text-muted-foreground">
                  <TrendingUp className="h-16 w-16 mx-auto mb-4 opacity-50" />
                  <p>No statistics available yet. Create some entries first!</p>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
