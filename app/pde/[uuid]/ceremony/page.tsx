"use client"

import { useState } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import ReactMarkdown from "react-markdown"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

interface ConsumeResponse {
  success: boolean
  root_pde_id?: string
  session_id?: string
  artifacts_count?: number
  redis_key?: string
  mino_gist_url?: string | null
  perspectives?: {
    engineer: string
    ceremony: string
    story: string
  }
  error?: string
}

export default function CeremonyPage() {
  const params = useParams<{ uuid: string }>()
  const uuid = params.uuid

  const [data, setData] = useState<ConsumeResponse | null>(null)
  const [started, setStarted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Consuming writes a ceremony record, so it waits for the person to ask:
  // opening the page used to write one (jgwill/Miadi#712).
  async function consume() {
    if (!uuid) return
    setStarted(true)
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/pde/consume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pde_id: uuid }),
      })
      const json: ConsumeResponse = await res.json()
      if (!json.success) throw new Error(json.error || `HTTP ${res.status}`)
      setData(json)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to consume tree")
    } finally {
      setLoading(false)
    }
  }

  if (!started) {
    return (
      <div className="space-y-4 max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle>Ceremony Perspectives</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Consuming the tree harvests its artifacts, composes three perspectives and records them.
            </p>
            <div className="flex items-center gap-3">
              <Button onClick={consume}>Consume the tree</Button>
              <Link href={`/pde/${uuid}`} className="text-sm underline">
                ← Back to PDE detail
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <p className="text-muted-foreground">Reading PDE tree, harvesting artifacts, composing perspectives…</p>
      </div>
    )
  }

  if (error || !data?.success) {
    return (
      <div className="space-y-4 max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle>Could not consume PDE tree</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">{error || data?.error}</p>
            <Link href={`/pde/${uuid}`} className="text-sm underline">
              ← Back to PDE detail
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link href={`/pde/${uuid}`} className="underline">
            ← PDE
          </Link>
          <span>/</span>
          <span>ceremony</span>
        </div>
        <h1 className="text-2xl font-bold">Ceremony Perspectives</h1>
        <p className="text-sm text-muted-foreground">
          Tree consumed, artifacts harvested, three lenses composed.
        </p>
      </div>

      {/* Header stats */}
      <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">
          Root: <code className="ml-1 text-xs">{data.root_pde_id?.slice(0, 8)}…</code>
        </Badge>
        <Badge variant="secondary">
          Session: <code className="ml-1 text-xs">{data.session_id?.slice(0, 8)}…</code>
        </Badge>
        <Badge variant="secondary">{data.artifacts_count ?? 0} artifacts</Badge>
        {data.mino_gist_url ? (
          <Badge variant="secondary">
            <a href={data.mino_gist_url} target="_blank" rel="noreferrer" className="underline">
              gist
            </a>
          </Badge>
        ) : null}
      </div>

      {/* Honesty banner */}
      <Card className="border-amber-500/40 bg-amber-50/40 dark:bg-amber-950/10">
        <CardContent className="pt-4 text-sm text-muted-foreground">
          <strong className="text-foreground">Engineer</strong> view is grounded in real artifacts and metadata.{" "}
          <strong className="text-foreground">Ceremony</strong> and <strong className="text-foreground">Story</strong>{" "}
          views are experimental — pretty templating that hints at what richer narrative composition could feel like.
        </CardContent>
      </Card>

      <Tabs defaultValue="engineer" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="engineer">🔧 Engineer</TabsTrigger>
          <TabsTrigger value="ceremony">🌿 Ceremony</TabsTrigger>
          <TabsTrigger value="story">📖 Story</TabsTrigger>
        </TabsList>

        <TabsContent value="engineer" className="mt-4">
          <Card>
            <CardContent className="prose prose-sm dark:prose-invert max-w-none pt-6">
              <ReactMarkdown>{data.perspectives?.engineer ?? ""}</ReactMarkdown>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ceremony" className="mt-4">
          <Card>
            <CardContent className="prose prose-sm dark:prose-invert max-w-none pt-6">
              <ReactMarkdown>{data.perspectives?.ceremony ?? ""}</ReactMarkdown>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="story" className="mt-4">
          <Card>
            <CardContent className="prose prose-sm dark:prose-invert max-w-none pt-6">
              <ReactMarkdown>{data.perspectives?.story ?? ""}</ReactMarkdown>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {data.redis_key ? (
        <p className="text-xs text-muted-foreground">
          Persisted to Redis key: <code>{data.redis_key}</code>
        </p>
      ) : null}

      <div className="flex gap-2">
        <Button asChild variant="outline">
          <Link href={`/pde/${uuid}`}>← Back to PDE</Link>
        </Button>
      </div>
    </div>
  )
}
