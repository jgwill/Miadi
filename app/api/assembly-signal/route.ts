import { NextRequest, NextResponse } from "next/server"
import {
  ASSEMBLY_SIGNAL_ACCEPTANCE_TARGETS,
  ASSEMBLY_SIGNAL_PERSONAS,
  getAssemblySignalManifestPath,
  markAllAssemblySignalsHandled,
  markAssemblySignalHandled,
  publishAssemblySignal,
  readAssemblySignalManifest,
  type AssemblySignalKind,
} from "@/lib/assembly-signal-store"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET() {
  const manifest = await readAssemblySignalManifest()

  return NextResponse.json({
    ...manifest,
    acceptanceTargets: ASSEMBLY_SIGNAL_ACCEPTANCE_TARGETS,
    personas: ASSEMBLY_SIGNAL_PERSONAS,
    manifestPath: getAssemblySignalManifestPath(),
    unhandledCount: manifest.signals.filter((signal) => !signal.handled).length,
  })
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const result = await publishAssemblySignal({
      text: body.text,
      persona: body.persona,
      kind: body.kind as AssemblySignalKind | undefined,
      source: body.source || "api",
      workingDirectory: body.workingDirectory,
    })

    return NextResponse.json(
      {
        success: true,
        signal: result.signal,
        manifest: result.manifest,
      },
      { status: 201 }
    )
  } catch (error) {
    return NextResponse.json(
      { success: false, error: getErrorMessage(error) },
      { status: 400 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    const action = body.action || (body.all ? "mark-all" : "mark-one")

    if (action === "mark-all") {
      const result = await markAllAssemblySignalsHandled()
      return NextResponse.json({ success: true, ...result })
    }

    if (!body.id || typeof body.id !== "string") {
      return NextResponse.json(
        { success: false, error: "Signal id is required" },
        { status: 400 }
      )
    }

    const result = await markAssemblySignalHandled(body.id)
    return NextResponse.json({ success: true, id: body.id, ...result })
  } catch (error) {
    return NextResponse.json(
      { success: false, error: getErrorMessage(error) },
      { status: 400 }
    )
  }
}

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Assembly signal request failed"
}
