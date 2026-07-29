import { requireMiadiAuth } from "@/lib/api-gate"
import { NextRequest, NextResponse } from "next/server"
import { getTerminals } from "@miadi/tide"

export const dynamic = "force-dynamic"

export async function GET(req: NextRequest) {
  const denied = requireMiadiAuth(req);
  if (denied) return denied;
  const domain = req.nextUrl.searchParams.get("domain")?.trim() || undefined

  try {
    const data = await getTerminals({ domain })
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : "tide operator terminals failed"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
