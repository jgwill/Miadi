import { NextResponse } from "next/server";
import { NewPersonSchema, personFromNode, personNode, publicCredential, ROLE_LABELS } from "@medicine-wheel/community-identity";
import { credentials, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";

/** Everyone the wheel knows as a person. Any signed-in caller may see names and roles. */
export async function GET(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  try {
    const page = await wheel().nodes.list({ type: "human", limit: "all" });
    const people = page.items.map(personFromNode).filter((p): p is NonNullable<typeof p> => p !== null);
    return NextResponse.json(
      { people: people.map((p) => ({ ...p, role_label: ROLE_LABELS[p.role] })), count: people.length },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "identity/people");
  }
}

/**
 * Bring a person into the wheel and hand them their first token. Needs
 * `manage_people` (admin), which the legacy writer token carries, so the first
 * person can be created before anyone has a personal token.
 */
export async function POST(request: Request) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const parsed = NewPersonSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid person", issues: parsed.error.issues }, { status: 400 });
  }
  try {
    const node = personNode(parsed.data);
    const created = await wheel().nodes.create({
      id: node.id,
      name: node.name,
      type: "human",
      ...(node.direction ? { direction: node.direction } : {}),
      metadata: node.metadata,
    });
    const person = personFromNode(created) ?? personFromNode(node)!;
    const issued = await credentials().issue(person.id, "first token");
    return NextResponse.json(
      { person, token: issued.token, credential: publicCredential(issued.record), note: "The token is shown once. Give it to them." },
      { status: 201, headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "identity/people create");
  }
}
