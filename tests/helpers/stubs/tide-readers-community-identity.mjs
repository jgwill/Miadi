// Stands in for @medicine-wheel/community-identity in the draft-reader route tests: a node of the stub wheel is already a person.
export function personFromNode(node) {
  return node ? { id: node.id, name: node.name, role: node.role, status: node.status ?? "active" } : null
}
