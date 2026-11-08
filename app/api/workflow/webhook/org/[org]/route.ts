// GitHub organisation webhook: GitHub calls this for every event of one org and of every repo in it.
// Each org signs with its own secret, GITHUB_ORG_WEBHOOK_SECRET_<ORG>. Deliveries are kept once each
// under /srv/miadi/org-events/<org>/; what they trigger is designed in the ep074 talking circle.
// jgwill/Miadi#689

import { NextResponse } from "next/server"
import { validateGitHubWebhook } from "@/lib/github-signature"
import {
  isDeliveryId,
  isOrgLogin,
  orgSecretName,
  readOrgDeliveryHeaders,
  recordOrgDelivery,
  summarizeOrgDeliveries,
} from "@/lib/github-org-webhook"
import { trace } from "@/lib/tracer"

type RouteContext = { params: Promise<{ org: string }> }

function refuse(status: number, error: string, message: string) {
  return NextResponse.json({ error, message }, { status })
}

function orgSecret(org: string): string | undefined {
  return isOrgLogin(org) ? process.env[orgSecretName(org)] || undefined : undefined
}

export async function POST(request: Request, context: RouteContext) {
  const { org } = await context.params
  const secret = orgSecret(org)
  if (!secret) return refuse(404, "Not Found", "No webhook is configured for this organisation")

  const headers = readOrgDeliveryHeaders(request)
  trace("org_webhook.received", { org, event: headers.event, delivery: headers.delivery, target: headers.targetType })

  if (!(await validateGitHubWebhook(request, secret))) {
    return refuse(401, "Unauthorized", "Invalid GitHub webhook signature")
  }
  if (!headers.event || !isDeliveryId(headers.delivery)) {
    return refuse(400, "Bad Request", "X-GitHub-Event and X-GitHub-Delivery are required")
  }
  if (headers.targetType !== "organization") {
    return refuse(403, "Forbidden", "This endpoint receives organisation webhooks only")
  }

  let payload: any
  try {
    const contentType = request.headers.get("content-type") || ""
    if (contentType.includes("application/x-www-form-urlencoded")) {
      const form = new URLSearchParams(await request.text())
      payload = JSON.parse(form.get("payload") || "")
    } else {
      payload = await request.json()
    }
  } catch {
    return refuse(400, "Bad Request", "The payload is not valid JSON")
  }

  const login = payload?.organization?.login
  if (typeof login === "string" && login.toLowerCase() !== org.toLowerCase()) {
    return refuse(403, "Forbidden", "The delivery names another organisation")
  }

  try {
    const { duplicate, line } = await recordOrgDelivery(org, headers, payload)
    trace("org_webhook.recorded", { org, ...line, duplicate })
    return NextResponse.json({ received: true, duplicate, ...line }, { status: duplicate ? 200 : 202 })
  } catch (error) {
    trace("org_webhook.record.error", { org, delivery: headers.delivery, error: String(error) })
    return refuse(500, "Internal server error", "The delivery could not be kept")
  }
}

export async function GET(_request: Request, context: RouteContext) {
  const { org } = await context.params
  if (!orgSecret(org)) return refuse(404, "Not Found", "No webhook is configured for this organisation")
  const summary = await summarizeOrgDeliveries(org)
  return NextResponse.json({ org, ...summary })
}
