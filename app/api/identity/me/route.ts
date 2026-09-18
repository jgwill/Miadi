import { NextResponse } from "next/server";
import { circlesOf, ROLE_LABELS, ROLE_PERMISSIONS } from "@medicine-wheel/community-identity";
import { requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";

/** Who am I, what may I do, which circles hold me. */
export async function GET(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const { person, credential, system } = gate.identity;
  try {
    const memberships = person.id.startsWith("system:")
      ? []
      : circlesOf(person.id, (await wheel().edges.list({ limit: "all" })).items);
    return NextResponse.json(
      {
        person,
        role_label: ROLE_LABELS[person.role],
        permissions: ROLE_PERMISSIONS[person.role],
        ...(credential ? { credential } : {}),
        ...(system ? { system } : {}),
        circles: memberships,
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "identity/me");
  }
}
