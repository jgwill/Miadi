// Stands in for @/lib/tide-annotate-access in the prepared-session route tests: the 403 a start gives without its permission.
export function notHeld(identity, permission) {
  return new Response(JSON.stringify({ error: `${identity.person.name} does not hold ${permission}`, needs: [permission] }), { status: 403, headers: { "content-type": "application/json" } })
}
