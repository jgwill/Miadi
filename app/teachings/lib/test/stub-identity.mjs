// The identity door as the teachings' code uses it: the audit trail, and a permission check by role and grant.
export const auditLog = []
export const audit = async (identity, action, ref, meta) => void auditLog.push({ by: identity.person.id, action, ref, meta })
export async function may(identity, permission) {
  if (identity.grants?.includes(permission)) return true
  if (identity.person.role === "admin") return true
  return permission === "create_beats" && identity.person.role !== "integration_ai"
}
