// Stands in for @medicine-wheel/community-identity in the draft-reader route tests: a node of the stub wheel is already a person.
export function personFromNode(node) {
  return node ? { id: node.id, name: node.name, role: node.role, status: node.status ?? "active" } : null
}

export function circleFromNode(node) {
  return node?.id.startsWith("node:circle:") ? node : null
}

export function circlesOf(person, edges) {
  return edges.filter((edge) => edge.from_id === person && edge.relationship_type === "member_of")
    .map((edge) => ({ circle_id: edge.to_id }))
}
