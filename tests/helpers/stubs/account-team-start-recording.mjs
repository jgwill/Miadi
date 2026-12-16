// Stub for "@/lib/account-team-start": a start in another account is recorded, and starts nothing.
export async function startTeamSessionInAccount(account, opts) {
  const t = globalThis.__accountStartTest
  t.elsewhere.push({ account, opts })
  const plan = { team: { id: opts.team, name: "Event path" }, session: opts.session, cwd: opts.cwd, launch: opts.launch, bypass: true, remote: false, primer: Boolean(opts.prompt), fingerprint: "fedcba9876543210" }
  return opts.run ? { ...plan, state: "started", pane: "%7" } : { ...plan, state: "ready" }
}
