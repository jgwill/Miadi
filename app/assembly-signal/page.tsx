"use client"

import { FormEvent, useEffect, useMemo, useState } from "react"
import {
  Check,
  CheckCheck,
  Loader2,
  MessageSquarePlus,
  RefreshCw,
  Send,
  Volume2,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type {
  AssemblySignal,
  AssemblySignalAcceptanceTarget,
  AssemblySignalKind,
  AssemblySignalPersona,
} from "@/lib/assembly-signal-store"

interface AssemblySignalResponse {
  updatedAt: string
  signals: AssemblySignal[]
  personas: AssemblySignalPersona[]
  acceptanceTargets: AssemblySignalAcceptanceTarget[]
  unhandledCount: number
}

const kinds: AssemblySignalKind[] = [
  "status",
  "handoff",
  "decision",
  "risk",
  "request",
  "note",
]

export default function AssemblySignalPage() {
  const [signals, setSignals] = useState<AssemblySignal[]>([])
  const [personas, setPersonas] = useState<AssemblySignalPersona[]>([])
  const [acceptanceTargets, setAcceptanceTargets] = useState<
    AssemblySignalAcceptanceTarget[]
  >([])
  const [updatedAt, setUpdatedAt] = useState("")
  const [persona, setPersona] = useState("mia")
  const [kind, setKind] = useState<AssemblySignalKind>("note")
  const [source, setSource] = useState("portal")
  const [text, setText] = useState("")
  const [status, setStatus] = useState("Loading assembly signals")
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const personaMap = useMemo(() => {
    return new Map(personas.map((item) => [item.id, item]))
  }, [personas])

  const unhandled = signals.filter((signal) => !signal.handled)

  useEffect(() => {
    void loadSignals()

    const intervalId = window.setInterval(() => {
      void loadSignals(true)
    }, 4000)

    return () => window.clearInterval(intervalId)
  }, [])

  async function loadSignals(quiet = false) {
    if (!quiet) {
      setIsLoading(true)
    }

    try {
      const response = await fetch("/api/assembly-signal", { cache: "no-store" })
      const data = (await response.json()) as AssemblySignalResponse

      setSignals([...data.signals].reverse())
      setPersonas(data.personas)
      setAcceptanceTargets(data.acceptanceTargets || [])
      setUpdatedAt(data.updatedAt)
      setStatus(`${data.unhandledCount} unhandled signal${data.unhandledCount === 1 ? "" : "s"}`)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to load signals")
    } finally {
      setIsLoading(false)
    }
  }

  async function publishSignal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = text.trim()

    if (!trimmed) {
      setStatus("Signal text is required")
      return
    }

    setIsSubmitting(true)

    try {
      const response = await fetch("/api/assembly-signal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed, persona, kind, source }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || "Publish failed")
      }

      setText("")
      setStatus("Signal published")
      await loadSignals(true)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Publish failed")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function markHandled(id: string) {
    await fetch("/api/assembly-signal", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark-one", id }),
    })
    await loadSignals(true)
  }

  async function markAllHandled() {
    await fetch("/api/assembly-signal", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark-all" }),
    })
    await loadSignals(true)
  }

  function speakUnhandled() {
    if (!("speechSynthesis" in window)) {
      setStatus("Speech synthesis is unavailable in this browser")
      return
    }

    window.speechSynthesis.cancel()
    unhandled
      .slice()
      .reverse()
      .forEach((signal) => {
        const speaker = personaMap.get(signal.persona)?.name || signal.persona
        const utterance = new SpeechSynthesisUtterance(
          `${speaker}. ${signal.kind}. ${signal.text}`
        )
        window.speechSynthesis.speak(utterance)
      })
  }

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50">
      <section className="border-b bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-5 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
              <MessageSquarePlus className="h-4 w-4" />
              Assembly Signal Portal
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-normal md:text-3xl">
              Shared signals for distributed Miadi work
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={unhandled.length ? "default" : "secondary"}>
              {unhandled.length} unhandled
            </Badge>
            <Badge variant="outline">{signals.length} total</Badge>
            <Button
              type="button"
              variant="outline"
              size="icon"
              title="Refresh"
              onClick={() => loadSignals()}
            >
              {isLoading ? <Loader2 className="animate-spin" /> : <RefreshCw />}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              title="Speak unhandled"
              onClick={speakUnhandled}
              disabled={!unhandled.length}
            >
              <Volume2 />
            </Button>
            <Button
              type="button"
              variant="outline"
              title="Mark all handled"
              onClick={markAllHandled}
              disabled={!unhandled.length}
            >
              <CheckCheck />
              Mark all
            </Button>
          </div>
        </div>
      </section>

      <div className="mx-auto grid w-full max-w-6xl gap-4 px-4 py-4 lg:grid-cols-[360px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Publish Signal</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={publishSignal}>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="persona">Persona</Label>
                  <select
                    id="persona"
                    value={persona}
                    onChange={(event) => setPersona(event.target.value)}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {personas.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="kind">Kind</Label>
                  <select
                    id="kind"
                    value={kind}
                    onChange={(event) => setKind(event.target.value as AssemblySignalKind)}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {kinds.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="source">Source</Label>
                <Input
                  id="source"
                  value={source}
                  onChange={(event) => setSource(event.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="text">Signal</Label>
                <Textarea
                  id="text"
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="Leave a handoff, status, risk, request, or decision."
                />
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? <Loader2 className="animate-spin" /> : <Send />}
                Publish
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Acceptance Baseline</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {acceptanceTargets.map((target) => (
                <div
                  key={target.id}
                  className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800"
                >
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium">{target.name}</span>
                    <Badge variant="destructive">{target.status}</Badge>
                  </div>
                  <p className="text-xs leading-5 text-zinc-600 dark:text-zinc-400">
                    {target.nextAcceptableStep}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <section className="space-y-3">
          <div className="flex flex-col gap-1 text-sm text-zinc-500 dark:text-zinc-400 md:flex-row md:items-center md:justify-between">
            <span>{status}</span>
            <span>{updatedAt ? `Updated ${formatDate(updatedAt)}` : ""}</span>
          </div>

          {signals.length === 0 ? (
            <div className="rounded-lg border border-dashed bg-white p-8 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              No assembly signals yet.
            </div>
          ) : (
            <div className="space-y-3">
              {signals.map((signal) => (
                <SignalCard
                  key={signal.id}
                  signal={signal}
                  persona={personaMap.get(signal.persona)}
                  onMarkHandled={markHandled}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  )
}

function SignalCard({
  signal,
  persona,
  onMarkHandled,
}: {
  signal: AssemblySignal
  persona?: AssemblySignalPersona
  onMarkHandled: (id: string) => void
}) {
  return (
    <Card className={signal.handled ? "opacity-65" : ""}>
      <CardContent className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-zinc-900 text-sm font-semibold text-white dark:bg-zinc-100 dark:text-zinc-950">
                {persona?.symbol || signal.persona.slice(0, 1).toUpperCase()}
              </span>
              <span className="font-medium">
                {persona?.name || signal.persona}
              </span>
              <Badge variant="outline">{signal.kind}</Badge>
              {signal.source ? <Badge variant="secondary">{signal.source}</Badge> : null}
              {signal.handled ? (
                <Badge variant="secondary">
                  <Check className="mr-1 h-3 w-3" />
                  handled
                </Badge>
              ) : null}
            </div>
            <p className="whitespace-pre-wrap break-words text-sm leading-6 text-zinc-800 dark:text-zinc-200">
              {signal.text}
            </p>
            <div className="flex flex-wrap gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <span>{formatDate(signal.timestamp)}</span>
              {signal.workingDirectory ? <span>{signal.workingDirectory}</span> : null}
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onMarkHandled(signal.id)}
            disabled={signal.handled}
          >
            <Check />
            Handled
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function formatDate(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date)
}
