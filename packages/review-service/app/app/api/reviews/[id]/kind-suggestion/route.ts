import { workflowApi } from "@/lib/workflow-api"
export const runtime = "nodejs"
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return workflowApi(request, (await params).id, "kind-suggestion")
}
