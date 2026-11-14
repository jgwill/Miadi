import test from "node:test"
import assert from "node:assert/strict"
import {
  DEFAULT_EPISODE_VIDEO_TEMPLATE,
  EPISODE_VIDEO_PROMPT_ADDRESS,
  EPISODE_VIDEO_PROMPT_NAME,
  EPISODE_VIDEO_VARIABLES,
  currentEpisodeVideoTemplate,
  episodeVideoTemplateProblem,
  episodeVideoTemplateVariables,
  renderEpisodeVideoPrompt,
} from "../dist/episode-video.js"

test("the prompt is named like the memory prompt, in the ceremony domain", () => {
  assert.equal(EPISODE_VIDEO_PROMPT_NAME, "episode-video-describe")
  assert.equal(EPISODE_VIDEO_PROMPT_ADDRESS, "miadi-prompt:ceremony/episode-video-describe")
})

test("the built-in template names only known variables and asks for the seven parts", () => {
  assert.equal(episodeVideoTemplateProblem(DEFAULT_EPISODE_VIDEO_TEMPLATE), null)
  for (const v of episodeVideoTemplateVariables(DEFAULT_EPISODE_VIDEO_TEMPLATE)) assert.ok(v in EPISODE_VIDEO_VARIABLES, v)
  for (const part of ["1. Safe title", "2. Title", "3. Description", "4. Relations", "5. Follow-up inquiries", "6. Reuse", "7. Check record"]) {
    assert.ok(DEFAULT_EPISODE_VIDEO_TEMPLATE.includes(part), part)
  }
  assert.match(DEFAULT_EPISODE_VIDEO_TEMPLATE, /No URL at all/)
})

test("a template is refused when empty, unknown or without its source", () => {
  assert.match(episodeVideoTemplateProblem("  "), /empty/)
  assert.match(episodeVideoTemplateProblem("{{source}} {{colour}}"), /Unknown variable: \{\{colour\}\}/)
  assert.match(episodeVideoTemplateProblem("Describe {{kind}}"), /\{\{source\}\}/)
})

test("rendering fills every variable and lists the relations", () => {
  const out = renderEpisodeVideoPrompt(DEFAULT_EPISODE_VIDEO_TEMPLATE, {
    kind: "video overview",
    stamp: "2611131650",
    episode: 575,
    origin: "notebook miadi-notebook://ee40e1cb-28b9-46d5-8045-b11b7b38c8a7, plan Producer notes v2",
    person: "Guillaume",
    language: "French",
    source: "The current reality and its proofs, then five proposed scenes.",
    relations: ["miadi-chronicle://550 the screenwalk format", "miadi-review://78ad7280-73a6-4950-a584-bc626da87801 creating is choosing"],
    today: "2026-11-14",
  })
  assert.doesNotMatch(out, /\{\{/)
  assert.match(out, /miadi-chronicle:\/\/575/)
  assert.match(out, /- miadi-chronicle:\/\/550 the screenwalk format/)
  assert.match(out, /Write in: French/)
})

test("without keys, the built-in template answers and says why", async () => {
  const t = await currentEpisodeVideoTemplate({ env: {} })
  assert.equal(t.source, "built-in")
  assert.equal(t.version, null)
  assert.match(t.note, /no keys/)
})

test("a mention is never held, and a person on the record is asked (rispecs/episode-video-consent-checks)", () => {
  assert.match(DEFAULT_EPISODE_VIDEO_TEMPLATE, /A mention is never a reason to hold back/)
  assert.match(DEFAULT_EPISODE_VIDEO_TEMPLATE, /jgwill\/Miadi#962/)
  assert.match(DEFAULT_EPISODE_VIDEO_TEMPLATE, /unlisted until they agree/)
  assert.match(DEFAULT_EPISODE_VIDEO_TEMPLATE, /checked with that person, starting from where they got it/)
  assert.doesNotMatch(DEFAULT_EPISODE_VIDEO_TEMPLATE, /everyone on the record agreed or is named by role/)
})
