import { NextResponse } from "next/server";
import { publicCredential } from "@medicine-wheel/community-identity";
import { audit, credentials, requireIdentity, wheelFailure } from "@/lib/identity";
import { clientProfileOf, expiryFrom, grantView, newGrant, parseAudience, saveGrant } from "@/lib/research-participant";
import { forbiddenSeat, jsonBody, mayRead, noStore, notASeat, seatById, seatView } from "@/lib/seat-routes";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/** The seat's grants. Its accountable person or an admin. */
export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  try {
    const record = await seatById(id);
    if (!record) return notASeat(id);
    if (!(await mayRead(gate.identity, record.meta))) return forbiddenSeat();
    return NextResponse.json({ grants: (await seatView(record)).grants }, { headers: noStore });
  } catch (err) {
    return wheelFailure(err, "identity/seats grants");
  }
}

/**
 * Issue one credential for one connection: a client profile, an environment,
 * the inquiries it may read and an expiry. The secret is shown once. Needs
 * manage_people.
 */
export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const body = await jsonBody(request);
  if (body instanceof NextResponse) return body;
  const client = clientProfileOf(typeof body.client_profile === "string" ? body.client_profile : "");
  if (!client) return NextResponse.json({ error: "client_profile names a known client profile, for example perplexity-research" }, { status: 400, headers: noStore });
  const environment = typeof body.environment === "string" && body.environment.trim() ? body.environment.trim().slice(0, 60) : "production";
  const audience = parseAudience(body.audience);
  if ("error" in audience) return NextResponse.json({ error: audience.error }, { status: 400, headers: noStore });
  const expires = expiryFrom(body.expires_in_days);
  if (typeof expires !== "string") return NextResponse.json({ error: expires.error }, { status: 400, headers: noStore });
  try {
    const record = await seatById(id);
    if (!record) return notASeat(id);
    if (record.seat.status !== "active") return NextResponse.json({ error: `${record.seat.name} is not active` }, { status: 409, headers: noStore });
    const issued = await credentials().issue(record.seat.id, `${client.label} · ${environment}`);
    const grant = saveGrant(
      newGrant({
        credential_id: issued.record.id,
        seat_id: record.seat.id,
        client_profile: { id: client.id, version: client.version },
        environment,
        audience: audience.audience,
        issued_by: gate.identity.person.id,
        expires_at: expires,
      }),
    );
    await audit(gate.identity, "token.issued", { type: "token", id: issued.record.id }, { for: record.seat.id, grant: grant.id, client_profile: `${client.id}@${client.version}`, environment, audience: grant.audience.length, expires_at: grant.expires_at }, request);
    return NextResponse.json(
      {
        token: issued.token,
        credential: publicCredential(issued.record),
        grant: grantView(grant),
        note: "Shown once. Paste it on the connector's sign-in page when the client connects. It reaches Miadi only through the connector.",
      },
      { status: 201, headers: noStore },
    );
  } catch (err) {
    return wheelFailure(err, "identity/seats grant");
  }
}
