import { NextResponse } from "next/server"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)

export async function GET() {
  try {
    const { stdout } = await execAsync("/home/jgi/anaconda3/bin/tide context --format json", { timeout: 10000 })
    const data = JSON.parse(stdout)
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : "tide context failed"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
