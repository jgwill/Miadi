import type { Metadata } from 'next'

import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  buildConsultationPeekModel,
  type ConsultationStepStatus,
} from '@/lib/consultation-peek'
import { CONSULTATION_PEEK_FIXTURES } from '@/lib/consultation-peek-fixture'
import { pageTitle } from '@/lib/page-title'

export const metadata: Metadata = {
  title: pageTitle('Consult Peek'),
}

const models = CONSULTATION_PEEK_FIXTURES.map(buildConsultationPeekModel)

function statusClasses(status: ConsultationStepStatus): string {
  switch (status) {
    case 'done':
      return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
    case 'current':
      return 'border-cyan-500/40 bg-cyan-500/10 text-cyan-100'
    case 'upcoming':
      return 'border-slate-700 bg-slate-900/60 text-slate-300'
    default:
      return 'border-slate-700 bg-slate-900/60 text-slate-300'
  }
}

export default function ConsultationPeekPage() {
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-8 text-slate-100 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <section className="space-y-3">
          <Badge variant="outline" className="border-cyan-500/40 bg-cyan-500/10 text-cyan-100">
            consultation-peek
          </Badge>
          <div className="space-y-2">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Consultation lifecycle peek
            </h1>
            <p className="max-w-3xl text-sm text-slate-300 sm:text-base">
              A local-first visible surface for the current Miadi-agent coordination wave. Each card
              shows the lane, current state, next transition, trace link, and the exact artifacts
              carrying the work forward. This route is read-model only: it does not own authority,
              mutate inbox state, or perform semantic or execution transitions.
            </p>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          {models.map((model) => (
            <Card key={model.traceId} className="border-slate-800 bg-slate-900/80 text-slate-100">
              <CardHeader>
                <CardDescription className="text-slate-400">{model.lane}</CardDescription>
                <CardTitle className="text-xl">{model.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-300">
                <div className="flex flex-wrap gap-2">
                  <Badge className="bg-cyan-600 text-white hover:bg-cyan-600">{model.state}</Badge>
                  <Badge variant="outline" className="border-slate-700 text-slate-200">
                    {model.progressLabel}
                  </Badge>
                </div>
                <p>{model.summary}</p>
                <dl className="space-y-2">
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-slate-500">Session key</dt>
                    <dd className="break-all font-mono text-xs text-slate-200">{model.sessionKey}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-slate-500">Trace id</dt>
                    <dd className="break-all font-mono text-xs text-slate-200">{model.traceId}</dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-wide text-slate-500">Next transition</dt>
                    <dd className="text-slate-100">{model.nextState ?? 'Closed'}</dd>
                  </div>
                </dl>
              </CardContent>
            </Card>
          ))}
        </section>

        <section className="grid gap-6 xl:grid-cols-3">
          {models.map((model) => (
            <Card key={`${model.traceId}-details`} className="border-slate-800 bg-slate-900/80 text-slate-100">
              <CardHeader>
                <CardDescription className="text-slate-400">Timeline</CardDescription>
                <CardTitle className="text-xl">{model.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                <ol className="space-y-2">
                  {model.flow.map((step, index) => (
                    <li
                      key={step.state}
                      className={`rounded-lg border px-3 py-2 ${statusClasses(step.status)}`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-medium">{index + 1}. {step.state}</span>
                        <span className="text-xs uppercase tracking-wide">{step.status}</span>
                      </div>
                    </li>
                  ))}
                </ol>

                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-slate-100">Issue anchors</h3>
                  <div className="flex flex-wrap gap-2">
                    {model.issueAnchors.map((anchor) => (
                      <Badge key={anchor} variant="secondary" className="bg-slate-800 text-slate-200">
                        {anchor}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-slate-100">
                    Linked artifacts ({model.artifactCount})
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-300">
                    {model.linkedArtifacts.map((artifact) => (
                      <li key={artifact} className="break-all rounded-md border border-slate-800 bg-slate-950/60 p-2 font-mono">
                        {artifact}
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ))}
        </section>
      </div>
    </main>
  )
}
