// Stands in for @/lib/api-gate in the prepared-session route tests: no request comes from the tailnet.
export function isTrustedTailnetRequest() {
  return false
}
