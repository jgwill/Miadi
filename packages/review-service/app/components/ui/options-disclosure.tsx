import type { ReactNode } from "react"
import { ChevronDown } from "lucide-react"

export function OptionsDisclosure({ label, icon, children }: {
  label: string
  icon?: ReactNode
  children: ReactNode
}) {
  return (
    <details className="group/options min-w-0 rounded-lg border border-border">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        {icon}
        {label}
        <ChevronDown aria-hidden="true" className="ml-auto size-4 shrink-0 group-open/options:rotate-180" />
      </summary>
      <div className="flex min-w-0 flex-col gap-3 border-t border-border p-3">{children}</div>
    </details>
  )
}
