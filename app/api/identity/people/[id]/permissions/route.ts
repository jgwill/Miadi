import { NextResponse } from "next/server";
import { personFromNode, permissionsFor, ROLE_LABELS } from "@medicine-wheel/community-identity";
import { explainPermissions, miadiRolePermissions, permissionsMailDraft, personGrantsOf } from "@/lib/community/permissions";
import { communityConfig, firstHolderPermissions, may, requireIdentity, wheelFailure } from "@/lib/identity";
import { publicUrl } from "@/lib/mail";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/**
 * What one person's role and permissions let them do, read from the catalog that the admin page offers, and the
 * email that explains it as a draft. The person themselves or an admin. Sending is the mail door beside this one.
 */
export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  if (gate.identity.person.id !== id && !(await may(gate.identity, "manage_people"))) {
    return NextResponse.json({ error: "Only the person or an admin reads this." }, { status: 403 });
  }
  try {
    const node = await wheel().nodes.get(id);
    const person = personFromNode(node);
    if (!person) return NextResponse.json({ error: `No person ${id}` }, { status: 404 });
    const rolePermissions = [...permissionsFor(person.role, await communityConfig().get()), ...miadiRolePermissions(person.role), ...firstHolderPermissions(person.id)];
    const explained = explainPermissions(rolePermissions, personGrantsOf(node?.metadata));
    const roleLabel = ROLE_LABELS[person.role];
    return NextResponse.json(
      {
        person: { id: person.id, name: person.name, role: person.role, role_label: roleLabel, has_email: Boolean(person.email) },
        ...explained,
        mail: permissionsMailDraft({ name: person.name, roleLabel, explained, siteUrl: publicUrl(request, "/"), adminName: gate.identity.person.name }),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "identity/people permissions");
  }
}
