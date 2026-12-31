import { PlanPage } from "@/components/plans/plan-page"

/** /plans/<planning session>: one plan, Miette's reading of it, and the person's answer. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <PlanPage id={decodeURIComponent(id)} />
}
