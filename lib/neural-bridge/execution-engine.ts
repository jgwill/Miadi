import { exec } from "child_process"
import { UniversalCapability } from "./capability-registry"

export async function executeCapability(cap: UniversalCapability, params: Record<string, string> = {}): Promise<any> {
  if (cap.implementation.api) {
    const url = new URL(cap.implementation.api)
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v))
    const res = await fetch(url.toString())
    return await res.json()
  }

  if (cap.implementation.bash) {
    return await new Promise((resolve, reject) => {
      exec(cap.implementation.bash as string, (err, stdout, stderr) => {
        if (err) return reject(stderr)
        resolve(stdout)
      })
    })
  }

  // Placeholder for other implementation types
  if (cap.implementation.tushell) {
    // Future: invoke tushell command
    return `tushell:${cap.implementation.tushell}`
  }

  return null
}
