// Stands in for @/lib/identity in the prepared-session route tests (jgwill/Miadi#1022): the
// person `x-test-person` names, the writer token as a system identity, and each person's permissions.
export async function identityOf(request) {
  const p = globalThis.__preparedTest.people[request.headers.get("x-test-person") ?? ""]
  if (p) return { person: { id: p.id, name: p.name, role: p.role } }
  if (request.headers.get("x-test-writer") === "1") return { system: "writer", person: { id: "system:writer", name: "Miadi (writer token)", role: "admin" } }
  return null
}

export async function may(identity, permission) {
  const p = globalThis.__preparedTest.people[identity?.person?.id ?? ""]
  return Boolean(p?.permissions?.includes(permission))
}
