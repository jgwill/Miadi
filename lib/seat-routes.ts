/**
 * What the `/api/identity/seats` routes share (jgwill/Miadi#976): finding a
 * seat, deciding who may read or revoke it, and the view a reader gets.
 */

import { NextResponse } from "next/server";
import { personFromNode, type Person } from "@medicine-wheel/community-identity";
import { credentials, may, type Identity } from "@/lib/identity";
import { grantView, grantsOfSeat, profileOf, seatMetaOf, type SeatMeta } from "@/lib/research-participant";
import { wheel } from "@/lib/wheel";

export const noStore = { "cache-control": "no-store" };

export interface SeatRecord {
  node: NonNullable<Awaited<ReturnType<ReturnType<typeof wheel>["nodes"]["get"]>>>;
  seat: Person;
  meta: SeatMeta;
}

/** The seat with this node id, or null when the node is not a seat. */
export async function seatById(id: string): Promise<SeatRecord | null> {
  const node = await wheel().nodes.get(id);
  const seat = personFromNode(node);
  const meta = seatMetaOf(node?.metadata);
  if (!node || !seat || !meta) return null;
  return { node, seat, meta };
}

/** An active human who may answer for a seat, or the reason they cannot. */
export async function accountablePerson(id: unknown): Promise<Person | { error: string }> {
  if (typeof id !== "string" || !id.trim()) return { error: "accountable_person_id names the person who answers for the seat" };
  const person = personFromNode(await wheel().nodes.get(id.trim()));
  if (!person) return { error: `No person ${id}` };
  if (person.being === "agent") return { error: "A seat is answered for by a person, not by another seat" };
  if (person.status !== "active") return { error: `${person.name} is not active` };
  return person;
}

/** Whoever holds manage_people reads every seat; the accountable person reads their own. */
export async function mayRead(identity: Identity, meta: SeatMeta): Promise<boolean> {
  return meta.accountable_person_id === identity.person.id || (await may(identity, "manage_people"));
}

export async function seatView(record: SeatRecord) {
  const { seat, meta } = record;
  const used = new Map((await credentials().list(seat.id)).map((c) => [c.id, c.last_used_at]));
  const accountable = personFromNode(await wheel().nodes.get(meta.accountable_person_id).catch(() => null));
  const profile = profileOf(meta.participation_profile.id, meta.participation_profile.version);
  return {
    seat: { id: seat.id, name: seat.name, status: seat.status, role: seat.role, being: seat.being },
    profile: profile ?? meta.participation_profile,
    accountable_person: accountable ? { id: accountable.id, name: accountable.name, status: accountable.status } : { id: meta.accountable_person_id, name: null, status: "unknown" },
    grants: grantsOfSeat(seat.id).map((g) => grantView(g, used.get(g.credential_id))),
  };
}

export function notASeat(id: string): NextResponse {
  return NextResponse.json({ error: `No seat ${id}` }, { status: 404, headers: noStore });
}

export function forbiddenSeat(): NextResponse {
  return NextResponse.json({ error: "Only the person who answers for this seat, or an admin, reads it" }, { status: 403, headers: noStore });
}

export async function jsonBody(request: Request): Promise<Record<string, unknown> | NextResponse> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400, headers: noStore });
  }
}
