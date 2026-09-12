"use client"

import type { ValidationResult } from "@miadi/ncp-story-studio/schema"

const SEVERITY_STYLE: Record<string, string> = {
  error: "bg-red-500/10 text-red-700 dark:text-red-400",
  warning: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
}

export function ValidationPanel({
  validation,
  readNotes,
}: {
  validation: ValidationResult
  readNotes: string[]
}) {
  const grouped = new Map<string, typeof validation.issues>()
  for (const issue of validation.issues) {
    const list = grouped.get(issue.code) ?? []
    list.push(issue)
    grouped.set(issue.code, list)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-4 font-mono text-xs">
        <span className={`rounded px-2 py-1 ${validation.valid ? SEVERITY_STYLE.warning.replace("amber", "emerald") : SEVERITY_STYLE.error}`}>
          {validation.valid ? "valid" : `${validation.errors.length} errors`}
        </span>
        <span className="rounded bg-muted px-2 py-1 text-muted-foreground">
          {validation.warnings.length} notes
        </span>
        {Object.entries(validation.counts).map(([key, value]) => (
          <span key={key} className="text-muted-foreground">
            {key} <span className="text-foreground">{value}</span>
          </span>
        ))}
      </div>

      {validation.extensions_used.length > 0 ? (
        <section>
          <h3 className="mb-2 text-sm font-semibold">Declared extensions in use</h3>
          <ul className="flex flex-wrap gap-2 font-mono text-xs">
            {validation.extensions_used.map((id) => (
              <li key={id} className="rounded bg-muted px-2 py-1 text-muted-foreground">
                {id}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <h3 className="mb-2 text-sm font-semibold">Checks that reported something</h3>
        {grouped.size === 0 ? (
          <p className="text-sm text-muted-foreground">Every check passed with nothing to report.</p>
        ) : (
          <ul className="space-y-4">
            {[...grouped.entries()].map(([code, issues]) => (
              <li key={code}>
                <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  {code} · {issues.length}
                </p>
                <ul className="mt-1 space-y-1">
                  {issues.slice(0, 12).map((issue, index) => (
                    <li
                      key={`${issue.path}-${index}`}
                      className={`rounded px-2 py-1 text-sm ${SEVERITY_STYLE[issue.severity] ?? ""}`}
                    >
                      <code className="font-mono text-xs">{issue.path}</code>
                      <span className="ml-2">{issue.message}</span>
                    </li>
                  ))}
                  {issues.length > 12 ? (
                    <li className="px-2 text-xs text-muted-foreground">
                      and {issues.length - 12} more of the same kind
                    </li>
                  ) : null}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>

      {readNotes.length > 0 ? (
        <section>
          <h3 className="mb-2 text-sm font-semibold">What reading this document adapted</h3>
          <ul className="space-y-1 font-mono text-xs text-muted-foreground">
            {readNotes.slice(0, 40).map((note, index) => (
              <li key={index}>{note}</li>
            ))}
            {readNotes.length > 40 ? <li>and {readNotes.length - 40} more</li> : null}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
