/**
 * Who may manage what an episode holds (jgwill/Miadi#830).
 *
 * A writer (the writer token, or a role carrying `*`) manages every kind, as
 * before. A person given "Full management of what episodes hold"
 * (`episode_holdings`) manages every kind too, and a person given one kind
 * (`episode_hold_<kind>`) manages that kind alone. The doors under
 * /api/chronicle/episodes/{ref}/ gate their writes with `requireHolding`, and
 * the room's cards offer their forms from `holdingCapabilities`.
 *
 * Making an episode, landing it, editing its files and choosing its audience
 * are not holdings: they keep the writer gate.
 *
 * Through the cookie a write needs a non-GET method, the rule `personAccess`
 * applies to the write tier (lib/api-access.ts), so a foreign page cannot
 * attach anything in a signed-in person's name.
 */

import { NextResponse } from "next/server";
import { EPISODE_HOLDING_KINDS, type EpisodeHoldingKind } from "@miadi/episodic-memory-schema";
import { mayWrite, personAccess } from "@/lib/api-access";
import { requireMiadiAuth } from "@/lib/api-gate";
import { EPISODE_HOLDINGS_PERMISSION, PERMISSION_CATALOG, holdingPermission, permissionTitle } from "@/lib/community/permissions";
import { effectivePermissions, type Identity } from "@/lib/identity";

function holdsIn(permissions: readonly string[], kind: EpisodeHoldingKind): boolean {
  return permissions.some((p) => p === "*" || p === EPISODE_HOLDINGS_PERMISSION || p === holdingPermission(kind));
}

/** May this person manage this kind: by their role, the permission for all kinds, or the one for this kind. */
export async function identityHolds(identity: Identity, kind: EpisodeHoldingKind): Promise<boolean> {
  return holdsIn(await effectivePermissions(identity), kind);
}

/**
 * Would a write of this kind from this caller be admitted? For a GET's
 * capability answer and for the fields only a manager sees (a prototype's
 * editing address, a tracing resource's link in the provider).
 */
export async function mayHold(request: Request, kind: EpisodeHoldingKind): Promise<boolean> {
  if (await mayWrite(request)) return true;
  const access = await personAccess(request, "POST");
  return access !== null && (await identityHolds(access.identity, kind));
}

/** Every kind at once, for `capabilities.hold` on GET /api/chronicle/episodes. `writer` skips asking `mayWrite` again. */
export async function holdingCapabilities(request: Request, writer?: boolean): Promise<Record<EpisodeHoldingKind, boolean>> {
  writer ??= await mayWrite(request);
  const access = writer ? null : await personAccess(request, "POST");
  const permissions = access ? await effectivePermissions(access.identity) : [];
  return Object.fromEntries(EPISODE_HOLDING_KINDS.map((kind) => [kind, writer || holdsIn(permissions, kind)])) as Record<EpisodeHoldingKind, boolean>;
}

function titleOf(id: string): string {
  const perm = PERMISSION_CATALOG.find((p) => p.id === id);
  return perm ? permissionTitle(perm) : id;
}

/**
 * Null to proceed, or the response to return. A writer passes, then a person
 * holding this kind. A known person without it gets a 403 naming the two
 * permissions that would admit them.
 *
 *   const denied = await requireHolding(request, "prototype");
 *   if (denied) return denied;
 */
export async function requireHolding(request: Request, kind: EpisodeHoldingKind): Promise<Response | null> {
  const denied = requireMiadiAuth(request, { write: true });
  if (!denied) return null;
  const access = await personAccess(request);
  if (!access) return denied;
  if (access.tier === "write") return null;
  if (await identityHolds(access.identity, kind)) return null;
  const one = holdingPermission(kind);
  return NextResponse.json(
    {
      error: "forbidden",
      message: `${access.identity.person.name} may not change this in an episode. It needs "${titleOf(one)}" or "${titleOf(EPISODE_HOLDINGS_PERMISSION)}"; an admin gives either in /admin → People → Additional permissions.`,
      needs: [one, EPISODE_HOLDINGS_PERMISSION],
    },
    { status: 403, headers: { "cache-control": "no-store" } },
  );
}
