/**
 * GET /api/companion/access — what a person may do with the companions, and which episodes and conversations
 * open to them (`lib/companion-access.ts`, jgwill/Miadi#1427). Every surface that shows a companion reads this
 * answer, the companion's own page included.
 *
 *   ?episode=<folder>   that episode alone
 *   ?login=<login>      another person, by the login their network gives: an address, or `<handle>@github`.
 *                       For whoever looks after people (`manage_people`), and the shared writer token.
 *
 * It says that a conversation opens, and never a word of it. A login nobody holds answers `person: null` and
 * opens nothing.
 */

import { NextResponse } from "next/server";
import { companionAccess, identityOfLogin, NO_COMPANION_ACCESS } from "@/lib/companion-access";
import { may, requireIdentity, wheelFailure } from "@/lib/identity";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NO_STORE = { "cache-control": "no-store" };

export async function GET(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const query = new URL(request.url).searchParams;
  const episode = query.get("episode")?.trim() || undefined;
  const login = query.get("login")?.trim();
  try {
    if (!login) return NextResponse.json(await companionAccess(gate.identity, { episode }), { headers: NO_STORE });
    if (gate.identity.system !== "writer" && !(await may(gate.identity, "manage_people"))) {
      return NextResponse.json({ error: "What another person may do is read by whoever looks after people" }, { status: 403, headers: NO_STORE });
    }
    const asked = await identityOfLogin(login);
    return NextResponse.json(asked ? await companionAccess(asked, { episode }) : NO_COMPANION_ACCESS, { headers: NO_STORE });
  } catch (err) {
    return wheelFailure(err, "companion/access");
  }
}
