import { requireApiAccess } from "@/lib/api-access"
import { NextResponse } from "next/server"
import { getContext, TideError } from "@miadi/tide"

export async function GET(request: Request) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const data = await getContext()
    return NextResponse.json(data)
  } catch (err) {
    const msg =
      err instanceof TideError || err instanceof Error ? err.message : "tide context failed"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
