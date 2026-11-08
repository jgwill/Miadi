// Stands in for @/lib/api-tokens in route tests: the person token rides in `x-test-token`.
export function bearerToken(request) {
  return request.headers.get("x-test-token")?.trim() || null
}
