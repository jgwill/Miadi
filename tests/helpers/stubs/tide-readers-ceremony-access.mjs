// Stands in for @/lib/ceremony-access in the draft-reader route tests: a person reads the ceremonies their test record seats them in.
export function ceremonyReader(identity) {
  const seats = globalThis.__readersTest.people[identity?.person?.id ?? ""]?.seats ?? []
  return async (ceremony) => seats.includes(ceremony.id) || seats.includes(ceremony.circle_id)
}
