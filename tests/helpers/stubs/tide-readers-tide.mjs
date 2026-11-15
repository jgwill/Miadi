// Stands in for @miadi/tide in the draft-reader route tests (jgwill/Miadi#1023): the drafts tide
// lists (labels, never words) and the words of each, which only the route's answer check reads.
export class TideError extends Error {}
export const DRAFT_REF_PATTERN = /^(?:draft:)?[0-9a-f]{4,64}$/

export async function listDrafts() {
  return globalThis.__readersTest.drafts
}

export async function draftWords(id) {
  globalThis.__readersTest.wordsRead.push(id)
  const text = globalThis.__readersTest.words[id]
  return text === undefined ? null : { id, version: 5, text }
}

// The host's teams and launchers, for the session an approval prepares (jgwill/Miadi#1022).
export async function teamStartChoices() {
  return {
    file: "/kit/teams/teams.json",
    teams: globalThis.__readersTest.teams ?? [{ id: "T8", name: "Software development", level: null, human_lead: null, agent_lead: null, sessions: [], folders: [], name_patterns: [], summary: null }],
    launches: [{ launch: "miadia2", bypass: true }, { launch: "claude", bypass: false }],
  }
}
