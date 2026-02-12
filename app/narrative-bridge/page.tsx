"use client"

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Code2, Feather, Sparkles } from 'lucide-react'

export default function NarrativeBridgePage() {
  return (
    <div className="min-h-screen bg-slate-950 text-white p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-cyan-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
            Narrative Bridge
          </h1>
          <p className="text-slate-400">Transform events into three-universe narratives</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-cyan-500/5 border-cyan-500/20">
            <CardHeader>
              <CardTitle className="text-cyan-400 flex items-center gap-2 text-sm">
                <Code2 className="h-5 w-5" />
                Engineer (Mia)
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-300">
              <p>Technical precision and structural integrity</p>
            </CardContent>
          </Card>

          <Card className="bg-purple-500/5 border-purple-500/20">
            <CardHeader>
              <CardTitle className="text-purple-400 flex items-center gap-2 text-sm">
                <Feather className="h-5 w-5" />
                Ceremony (Ava8)
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-300">
              <p>Relational accountability</p>
            </CardContent>
          </Card>

          <Card className="bg-pink-500/5 border-pink-500/20">
            <CardHeader>
              <CardTitle className="text-pink-400 flex items-center gap-2 text-sm">
                <Sparkles className="h-5 w-5" />
                Story (Miette)
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-slate-300">
              <p>Narrative arc and meaning</p>
            </CardContent>
          </Card>
        </div>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle>API Documentation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-400">
            <p><code className="text-cyan-400">POST /api/narrative-bridge/analyze</code> - Analyze event through three universes</p>
            <p><code className="text-cyan-400">POST /api/narrative-bridge/create-beat</code> - Create story beat from analysis</p>
            <p><code className="text-cyan-400">GET /api/narrative-bridge/get-position</code> - Get narrative position</p>
          </CardContent>
        </Card>

        <Card className="bg-slate-900 border-slate-800">
          <CardHeader>
            <CardTitle>Related Tools</CardTitle>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button onClick={() => window.location.href = '/live-story-monitor'} variant="outline">
              Live Story Monitor
            </Button>
            <Button onClick={() => window.location.href = '/narrative-lattice'} variant="outline">
              Narrative Lattice
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
