import { NextResponse } from "next/server";
import { validateConfigPatch } from "@medicine-wheel/community-identity";
import { audit, communityConfig, requireIdentity } from "@/lib/identity";
import { apiTiers } from "@/lib/api-access";

export const runtime = "nodejs";

/** The community's configuration. Anyone signed in may read it (the register page needs the mode); only an admin changes it. */
export async function GET(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) {
    // The register page asks before anyone is signed in: answer the public part only.
    const c = await communityConfig().get();
    return NextResponse.json({ config: { registration: c.registration, ...(c.site_notice ? { site_notice: c.site_notice } : {}) }, public: true }, { headers: { "cache-control": "no-store" } });
  }
  return NextResponse.json({ config: await communityConfig().get(), api_tiers: await apiTiers() }, { headers: { "cache-control": "no-store" } });
}

export async function PUT(request: Request) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const { patch, errors } = validateConfigPatch(body);
  if (errors.length) return NextResponse.json({ error: "Invalid config", issues: errors }, { status: 400 });
  const before = await communityConfig().get();
  const next = await communityConfig().set(patch, gate.identity.person.id);
  await audit(gate.identity, "config.updated", { type: "config", id: "community" }, { changed: Object.keys(patch), before: Object.fromEntries(Object.keys(patch).map((k) => [k, (before as unknown as Record<string, unknown>)[k] ?? null])), after: patch }, request);
  return NextResponse.json({ config: next }, { headers: { "cache-control": "no-store" } });
}
