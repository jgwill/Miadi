import { requireApiAccess } from "@/lib/api-access"
import { NextRequest } from "next/server"
import path from "node:path"
import { loadViewFile } from "@/app/v/file-loader"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: NextRequest) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  const requestedPath = request.nextUrl.searchParams.get("p") ?? request.nextUrl.searchParams.get("path") ?? undefined
  const file = await loadViewFile(requestedPath)

  if (file.kind === "empty") {
    return new Response("Missing file path. Use ?p=/absolute/path/to/file.html or /v/<absolute/path>?raw=1.\n", {
      status: 400,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    })
  }

  if (file.kind === "error") {
    return new Response(`${file.message}\n`, {
      status: file.status,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    })
  }

  return new Response(file.content, {
    headers: {
      "Content-Disposition": `inline; filename="${path.basename(file.filePath).replace(/"/g, "")}"`,
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
