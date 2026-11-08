/**
 * Stub for @medicine-wheel/community-identity in the ceremony answer route
 * test: a circle node carries its facilitator, and people carry their name.
 */
export const circleFromNode = (node) => (node ? { id: node.id, name: node.name, facilitator_id: node.facilitator_id } : null)
export const membersOf = () => []
export const personFromNode = (node) => (node ? { id: node.id, name: node.name } : null)
