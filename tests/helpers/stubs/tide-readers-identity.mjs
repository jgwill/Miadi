// Stands in for @/lib/identity in the draft-reader route tests (jgwill/Miadi#1023): each person's permissions.
export async function may(identity, permission) {
  const p = globalThis.__readersTest.people[identity?.person?.id ?? ""]
  return Boolean(p?.role === "admin" || p?.permissions?.includes(permission))
}
