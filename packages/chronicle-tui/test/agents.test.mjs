import { test } from "node:test"
import assert from "node:assert/strict"
import { agentDigest, agentOf, hooksCommand, tmuxEnv } from "../dist/index.js"

test("the agent in a tmux session: the one in its active pane, else the only one in the session", () => {
  const agents = [
    { sessionId: "a", tmuxSession: "ep550-seat", paneId: "%1" },
    { sessionId: "b", tmuxSession: "ep550-seat", paneId: "%2" },
    { sessionId: "c", tmuxSession: "alone", paneId: "%9" },
  ]
  assert.equal(agentOf(agents, "ep550-seat", "%2")?.sessionId, "b")
  assert.equal(agentOf(agents, "ep550-seat", "%7"), undefined, "two agents and neither in the active pane: none is guessed")
  assert.equal(agentOf(agents, "alone", "%3")?.sessionId, "c")
  assert.equal(agentOf(agents, "nobody", "%4"), undefined)
})

test("the session reader is the package beside the browser, and an odd id is never passed to it", async () => {
  assert.match(hooksCommand() ?? "", /hooks-interpreter[\\/]dist[\\/]cli\.js$/)
  await assert.rejects(agentDigest("x; rm -rf /", tmuxEnv()), /Not a session id/)
})
