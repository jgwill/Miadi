import { AccessDoor } from "@/components/community/access-door"
// Imported where the door renders: a sheet only the withheld page imports is preloaded and never used.
import "./workbench/workbench.css"
// The reading of one decomposition (/pde/<uuid>) is drawn from @miadi/pde-ui (rispecs/pde/04).
import "@miadi/pde-ui/styles.css"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Agents") }

export const dynamic = "force-dynamic"

// Decompositions carry the operator's prompts word for word, host paths and
// session ids: admins only (jgwill/Miadi#712).
export default function PdeLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccessDoor need="admin" what="The prompt decompositions are for the people who run this host.">
      <div className="min-h-screen bg-background">
        <div className="container mx-auto py-8 px-4 max-w-7xl">
          <div className="mb-8">
            <h1 className="text-3xl font-bold">Prompt Decomposition Engine</h1>
            <p className="text-muted-foreground mt-2">
              Four Directions decomposition dashboard
            </p>
          </div>
          {children}
        </div>
      </div>
    </AccessDoor>
  )
}
