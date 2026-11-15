// Stands in for @miadi/tide in the prepared-session route tests (jgwill/Miadi#1022): the host's
// teams and launchers, and a start that keeps what it was asked and starts nothing.
export class TideError extends Error {}

export async function teamStartChoices() {
  return {
    file: "/kit/teams/teams.json",
    teams: [{ id: "T2", name: "Event path", level: null, human_lead: null, agent_lead: null, sessions: [], folders: ["/srv/t2"], name_patterns: [], summary: null }],
    launches: [{ launch: "miadia2", bypass: true }, { launch: "claude", bypass: false }],
  }
}

export async function sessionTeams() {
  return []
}

export async function startTeamSession(opts) {
  globalThis.__preparedTest.starts.push(opts)
  const plan = { team: { id: opts.team, name: "Event path" }, session: opts.session, cwd: opts.cwd, launch: opts.launch, agent: opts.launch ? `${opts.launch} -n ${opts.session}` : null, bypass: true, remote: Boolean(opts.remote), primer: Boolean(opts.prompt), fingerprint: "0123456789abcdef" }
  return opts.run ? { ...plan, state: "started", pane: "%42" } : { ...plan, state: "ready" }
}
