import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { accountModels, loadModels, modelRefusal, readAccountFacts, seatModel, shellAccountModels, teamsMain } from "../dist/index.js"

/** A home with tide's store and Claude Code's cached account, as gaia's mia had them on 2026-12-22. */
function home({ plan = "pro", canPay = "no", list = ["Fable", "Fable 5", "Fable 5.2", "Mythos 5.2"], tide = true, claude = true, orgType = "claude_pro", models = LISTED } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mct-models-"))
  if (tide) {
    fs.mkdirSync(path.join(dir, ".miadi", "navigator"), { recursive: true })
    fs.writeFileSync(path.join(dir, ".miadi", "navigator", "subscriptions.json"), JSON.stringify({
      account: { host: "gaia", user: "mia" },
      looked_at: "2026-12-22T16:57:40+00:00",
      subscriptions: [
        { program: "claude", state: "signed-in", plan, observed_at: "2026-12-22T16:57:40+00:00", windows: [] },
        { program: "codex", state: "signed-in", plan: "plus", windows: [] },
      ],
    }))
  }
  if (claude) {
    fs.writeFileSync(path.join(dir, ".claude.json"), JSON.stringify({
      oauthAccount: { organizationType: orgType },
      cachedFeatureFlags: list ? { tengu_usage_overage_included_models: list } : {},
      cachedUsageUtilization: { utilization: { extra_usage: { credits_can_pay: canPay } } },
    }))
  }
  if (models !== null) writeModels(dir, models)
  return { HOME: dir, USER: "mia", MIADI_TEAMS_FILE: path.join(dir, "teams.json") }
}

/** models.json beside the teams list, as the kit holds it. */
function writeModels(dir, models) {
  fs.writeFileSync(path.join(dir, "models.json"), typeof models === "string" ? models : JSON.stringify({ version: 1, models }))
}
const LISTED = [{ id: "claude-fable-5-2", name: "Fable 5.2" }, { id: "claude-opus-5-6", name: "Opus 5.6" }, { id: "claude-sonnet-5-6", name: "Sonnet 5.6" }]

test("on a Pro plan that cannot pay with usage credits, Fable is left out and opus is the default", () => {
  const found = accountModels(home())
  assert.equal(found.plan, "pro")
  assert.equal(found.planFrom, "tide usage")
  assert.equal(found.creditsCanPay, false)
  assert.deepEqual(found.offered, ["claude-opus-5-6", "claude-sonnet-5-6"])
  assert.deepEqual(found.leftOut.map((item) => item.model), ["claude-fable-5-2"])
  assert.match(found.leftOut[0].why, /pro plan reaches Fable only on usage credits, and this account cannot pay/)
  assert.equal(found.default, "claude-opus-5-6")
})

test("a model added to models.json is offered at the next read, and a line that is not a model id is not", () => {
  const env = home()
  writeModels(env.HOME, [{ id: "claude-opus-6", name: "Opus 6" }, { id: "x; id" }, { id: "opus" }, { name: "no id" }, null, "claude-opus-5-6", ...LISTED])
  assert.deepEqual(accountModels(env).offered, ["claude-opus-6", "claude-opus-5-6", "claude-sonnet-5-6"])
  assert.equal(accountModels(env).default, "claude-opus-6")
  assert.equal(accountModels(env).from, path.join(env.HOME, "models.json"))
})

test("a shell opened when fn_miadi.sh still exported the list reads the file", () => {
  const env = { ...home(), MIADI_CODE_MODE_MODELS: "claude-fable-5-2,claude-opus-5-5,claude-sonnet-5-5,claude-haiku-5-5", MIADI_CODE_MODE_MODEL: "claude-fable-5-2" }
  assert.deepEqual(accountModels(env).offered, ["claude-opus-5-6", "claude-sonnet-5-6"])
  assert.equal(accountModels(env).default, "claude-opus-5-6")
})

test("with no models.json, or one that does not parse, Claude Code's aliases are offered and the reason is said", () => {
  for (const [models, error] of [[null, "no models file"], ["{ not json", "unreadable models file"], [[], "unreadable models file"]]) {
    const env = home({ models })
    assert.equal(loadModels(env).error, error)
    const found = accountModels(env)
    assert.deepEqual(found.offered, ["opus", "sonnet", "haiku"])
    assert.equal(found.default, "opus")
    assert.match(found.from, new RegExp(`^Claude Code's aliases \\(${error}: `))
  }
})

test("the candidates and the preferred model come from MIADI_CODE_MODE_MODELS and MIADI_CODE_MODE_MODEL", () => {
  const env = { ...home(), MIADI_CODE_MODE_MODELS: "fable, claude-sonnet-5-5,claude-opus-5-5", MIADI_CODE_MODE_MODEL: "claude-sonnet-5-5" }
  const found = accountModels(env)
  assert.deepEqual(found.offered, ["claude-sonnet-5-5", "claude-opus-5-5"])
  assert.deepEqual(found.leftOut.map((item) => item.model), ["fable"])
  assert.equal(found.default, "claude-sonnet-5-5")
  assert.deepEqual(accountModels(env, ["claude-haiku-5-5"]).offered, ["claude-haiku-5-5"])
})

test("an account that can pay with credits, a plan that is not Pro, and MIADI_TIDE_KEEP_MODEL=1 keep Fable", () => {
  assert.equal(accountModels(home({ canPay: "yes" })).default, "claude-fable-5-2")
  assert.equal(accountModels(home({ plan: "max" })).leftOut.length, 0)
  assert.equal(accountModels({ ...home(), MIADI_TIDE_KEEP_MODEL: "1" }).default, "claude-fable-5-2")
})

test("without tide's store the plan is Claude Code's; without either, Claude Code's 'cannot pay' still decides", () => {
  const facts = readAccountFacts(home({ tide: false }))
  assert.equal(facts.plan, "pro")
  assert.equal(facts.planFrom, "claude code")
  assert.ok(modelRefusal("claude-fable-5-2", facts))
  // Pro known from tide, Claude Code's cache absent: Fable is still on credits (Claude Code's own default list).
  assert.ok(modelRefusal("claude-fable-5-2", readAccountFacts(home({ claude: false }))))
  const unknown = readAccountFacts(home({ tide: false, orgType: "" }))
  assert.equal(unknown.plan, null)
  assert.ok(modelRefusal("fable", unknown))
  assert.equal(modelRefusal("fable", readAccountFacts(home({ tide: false, claude: false }))), null)
})

test("a model the account cannot run starts the seat on its default, or MIADI_TIDE_MODEL_FALLBACK, with a note", () => {
  const env = home()
  assert.deepEqual(seatModel("claude-opus-5-6", env), { model: "claude-opus-5-6", note: null })
  const chosen = seatModel("claude-fable-5-2", env)
  assert.equal(chosen.model, "claude-opus-5-6")
  assert.match(chosen.note, /^claude-fable-5-2 -> claude-opus-5-6: /)
  assert.equal(seatModel("fable", { ...env, MIADI_TIDE_MODEL_FALLBACK: "sonnet" }).model, "sonnet")
})

test("the shell form is key=value lines", () => {
  const text = shellAccountModels(accountModels(home()))
  assert.match(text, /^default=claude-opus-5-6\noffered=claude-opus-5-6,claude-sonnet-5-6\nleft_out=claude-fable-5-2\nplan=pro\nnote=Left out: claude-fable-5-2 \(/)
})

test("mct models answers for a person, a shell and a program; mct new replaces a model the account cannot run", async () => {
  const env = home()
  const run = async (argv) => {
    let out = ""
    let err = ""
    const code = await teamsMain(argv, { out: (t) => (out += t), err: (t) => (err += t), env, tty: false, cwd: env.HOME })
    return { code, out, err }
  }
  const person = await run(["models"])
  assert.equal(person.code, 0)
  assert.match(person.out, /^mia@gaia: Claude Code on the pro plan \(tide usage, /)
  assert.match(person.out, /Left out:\n +claude-fable-5-2 +the pro plan/)
  assert.equal(JSON.parse((await run(["models", "--json"])).out).default, "claude-opus-5-6")
  assert.match((await run(["models", "--shell"])).out, /^default=claude-opus-5-6\n/)
  assert.equal((await run(["models", "--nope"])).code, 2)

  assert.match(person.out, /The list: .*models\.json\n$/)
  fs.writeFileSync(env.MIADI_TEAMS_FILE, JSON.stringify({ teams: [{ id: "T8", name: "Probe", sessions: [], folders: [], name_patterns: [] }] }))
  const planned = await run(["new", "T8", "t8-probe", "--launch", "claude", "--model", "claude-fable-5-2", "--no-remote", "-d", "--dry-run"])
  assert.equal(planned.code, 0)
  assert.match(planned.out, /claude -n t8-probe --model claude-opus-5-6/)
  assert.match(planned.err, /^model claude-fable-5-2 -> claude-opus-5-6: /)
  const shell = await run(["new", "T8", "t8-probe", "--no-launch", "--env", "ANTHROPIC_MODEL=claude-fable-5-2", "-d", "--dry-run"])
  assert.match(shell.out, /export ANTHROPIC_MODEL=claude-opus-5-6/)
  assert.match(shell.err, /^ANTHROPIC_MODEL claude-fable-5-2 -> claude-opus-5-6: /)
})
