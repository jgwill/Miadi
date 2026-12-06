// Converts one real NCP Studio fixture and holds the result to the studio's own contract,
// storySchema and readStory in src/story/document.ts (PR #16, a35d8142), and to the committed examples.
//   node --test scripts/ncp-to-story.test.mjs        (Node 24, after pnpm install)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { convertNcpProject, checkStory, importAnswer } from '../dist/ncp.js'
import { storySchema, readStory, needsTelling, markdown } from '../dist/index.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const FIXTURE = 'test/fixtures/ncp/echoes-of-the-past.ncp.json'
const EXAMPLE = 'test/fixtures/echoes-of-the-past.story.v3.json'
const EXAMPLE_V2 = 'test/fixtures/echoes-of-the-past.story.v2.json'
const EXAMPLE_V1 = 'test/fixtures/echoes-of-the-past.story.v1.json'
const REPORT = 'test/fixtures/echoes-of-the-past.conversion-report.json'
// What examples/README.md says the example was made with.
const OPTIONS = { projectId: 'echoes-of-the-past', source: 'ncp-story-studio prototype' }
const NOT_STATED = { teller: '', occasion: { when: '', where: '' }, level: null }

const bytes = await readFile(join(root, FIXTURE))
const fixture = JSON.parse(bytes.toString('utf8'))
const sha256 = createHash('sha256').update(bytes).digest('hex')
const convert = (extra = {}, input = fixture) => convertNcpProject(structuredClone(input), { ...OPTIONS, sourceSha256: sha256, ...extra })
const json = (value) => JSON.stringify(value, null, 2) + '\n'
const readJson = async (path) => JSON.parse(await readFile(join(root, path), 'utf8'))

test('the fixture converts to the committed example and report, byte for byte', async () => {
  const { story, report } = convert()
  assert.equal(json(story), await readFile(join(root, EXAMPLE), 'utf8'))
  assert.equal(json(report), await readFile(join(root, REPORT), 'utf8'))
})

test("the studio's storySchema accepts the example and changes nothing in it", async () => {
  const example = await readJson(EXAMPLE)
  assert.deepEqual(storySchema.parse(structuredClone(example)), example)
  assert.deepEqual(readStory(structuredClone(example)), example)
  assert.deepEqual(await checkStory(example), [])
  assert.deepEqual(Object.keys(example), ['version', 'links', 'telling', 'title', 'structure', 'characters', 'worldElements', 'subplots'])
  assert.equal(example.version, 3)
  assert.deepEqual(example.links, { source: 'ncp-story-studio prototype', project: 'echoes-of-the-past' })
})

test('no teller, occasion or level is filled by the conversion', async () => {
  const { story, report } = convert()
  assert.deepEqual(story.telling, NOT_STATED)
  assert.equal(needsTelling(story.telling), true)
  assert.match(report.telling, /^not stated in full/)
  assert.deepEqual(await importAnswer(story), { accepted: true, version: 3, upgraded: false, needsTelling: true })
})

test('a telling a person states is carried as stated', async () => {
  const { story, report } = convert({ teller: 'A person at the desk', when: '2026-11-29', where: 'Gaia', level: 'personal-experience', retoldFrom: 'An earlier teller' })
  assert.deepEqual(story.telling, {
    teller: 'A person at the desk',
    occasion: { when: '2026-11-29', where: 'Gaia' },
    level: 'personal-experience',
    retoldFrom: 'An earlier teller',
  })
  assert.equal(needsTelling(story.telling), false)
  assert.match(report.telling, /^stated by the person/)
  assert.deepEqual(await checkStory(story), [])
  // A teller alone is not a telling stated in full: the level stays null until a person selects it.
  assert.equal(convert({ teller: 'A person at the desk' }).story.telling.level, null)
  assert.throws(() => convert({ level: 'myth' }), /level must be one of sacred, legend, personal-experience/)
})

test('four signposts and three story drivers land in three acts, in story order', () => {
  const { story } = convert()
  assert.deepEqual(
    story.structure.map((act) => [act.id, act.components.map((component) => component.id)]),
    [
      ['act1', ['sp_inciting', 'sb_01']],
      ['act2', ['sb_02', 'sb_03', 'sp_climax']],
      ['act3', ['sb_04', 'sp_resolution']],
    ],
  )
  const first = story.structure[0].components[1]
  assert.equal(first.title, 'The Ghost of the Pier')
  assert.match(first.content, /^The rotting boardwalk presents a static Situation of decay/)
  assert.equal(first.description, 'Signpost 1 · memory. Throughline: Michael Radford. Illustration: the smell of brine triggering a panic attack. Tones: situation, potential, expression.')
  assert.equal(first.prompt, 'Write this beat of the story: The Ghost of the Pier. Show: the smell of brine triggering a panic attack.')
})

test('each throughline becomes a subplot: linked to the components that name it, holding its storypoints', () => {
  const { story } = convert()
  assert.deepEqual(
    story.subplots.map((subplot) => [subplot.id, subplot.title, subplot.linkedComponentIds, subplot.plotPoints]),
    [
      ['persp_mc', 'Michael Radford', ['sb_01', 'sb_02', 'sb_03', 'sb_04', 'sp_resolution'], ['Issue · security. The issue of feeling safe vs vulnerable. John refuses backup because he trusts no one.']],
      ['persp_os', 'The Investigation', ['sp_inciting', 'sp_climax'], []],
    ],
  )
  assert.match(story.subplots[0].description, /^Main Character throughline\. /)
  assert.match(story.subplots[1].description, /^Objective Story throughline\. /)
})

test('the player becomes a character', () => {
  const { story } = convert()
  assert.deepEqual(story.characters, [
    {
      id: 'player_mc',
      name: 'Detective John Marlowe',
      role: 'Main Character',
      description: 'John projects a stoic front masking turmoil.',
      background: '',
      personality: [],
      motivations: [],
      relationships: {},
      notes: 'Visual: Wears a trenchcoat, shadows under eyes.\nAudio: Gruff voice, frequent sighs.\nThroughline: Michael Radford',
      concept: 'A seasoned detective battling personal demons.',
      createdAt: '2026-09-12T07:59:05.019Z',
      updatedAt: '2026-09-12T07:59:05.019Z',
    },
  ])
  assert.deepEqual(story.worldElements, [])
})

test('what the story document has no place for is named in the report, with where the story came from', () => {
  const { report } = convert()
  assert.deepEqual(
    report.left.map((entry) => [entry.what, entry.id]),
    [
      ['story field', 'logline'],
      ['story field', 'genre'],
      ['dynamic', 'dyn_outcome'],
      ['overview', 'ov_01'],
      ['moment', 'mom_01'],
    ],
  )
  assert.deepEqual(report.source, {
    tool: 'ncp-story-studio',
    format: 'ncp/1.1.0',
    ref: { projectId: 'echoes-of-the-past', storyId: 'story_echoes_001', narrativeId: 'narrative_main' },
    source: 'ncp-story-studio prototype',
    sha256,
  })
  assert.deepEqual(report.carried.componentsPerAct, [2, 3, 2])
})

test('a stored project (project_id, document, meta) converts like its document, and its author is not taken as the teller', () => {
  const project = {
    project_id: 'echoes-of-the-past',
    document: fixture,
    meta: { source: 'ncp-story-studio prototype', tags: ['fixture'], author: 'someone' },
    created_at: '2026-09-12T07:59:05.019Z',
    updated_at: '2026-09-12T07:59:05.019Z',
  }
  const fromProject = convertNcpProject(structuredClone(project), { sourceSha256: sha256 })
  // The project's tags reach the story's links. Everything else is what the document alone converts to.
  const { story } = convert()
  assert.deepEqual(fromProject.story, { ...story, links: { ...story.links, tags: ['fixture'] } })
  assert.deepEqual(fromProject.report.source, convert().report.source)
  assert.equal(fromProject.story.telling.teller, '')
  assert.deepEqual(
    fromProject.report.left.filter((entry) => entry.what === 'project meta').map((entry) => [entry.id, entry.why]),
    [['author', 'an author named by a tool is not taken as the teller; a person states the teller']],
  )
})

test('the same input gives the same output', () => {
  assert.deepEqual(convert(), convert())
})

test("the studio's Markdown export reads the converted story, the telling under the title and the links under the telling", () => {
  const text = markdown(convert().story)
  assert.match(text, /^# Echoes of the Past\n\n## Telling\n\n\*\*Teller:\*\* Not recorded\n\n\*\*When:\*\* Not recorded\n\n\*\*Where:\*\* Not recorded\n\n\*\*Level:\*\* Not selected\n\n## Links\n\n\*\*Source:\*\* ncp-story-studio prototype\n\n\*\*Project:\*\* echoes-of-the-past\n\n## Structure/)
  for (const words of ['### Act I: Setup', '#### The Ghost on the Pier', 'He walks out into the morning sun', '### Detective John Marlowe', '### Michael Radford', '**Linked components:** The Ghost of the Pier, Friction in the Precinct']) {
    assert.ok(text.includes(words), 'the Markdown holds: ' + words)
  }
})

test('links name the source, the project, the episode and the tags, and never the author', async () => {
  const stored = {
    project_id: 'echoes-of-the-past',
    meta: { source: 'the desk', episode: '560', author: 'A Tool', tags: ['fixture', ' '] },
    document: structuredClone(fixture),
  }
  const { story, report } = convertNcpProject(stored)
  assert.deepEqual(story.links, { source: 'the desk', project: 'echoes-of-the-past', episode: 'miadi-chronicle://560', tags: ['fixture'] })
  assert.deepEqual(story.telling, NOT_STATED)
  assert.deepEqual(report.left.filter((entry) => entry.what === 'project meta').map((entry) => entry.id), ['author'])
  assert.deepEqual(await checkStory(story), [])
  // An address already written is kept as written, and a project that names nothing has no links key.
  const addressed = convertNcpProject({ ...stored, meta: { episode: 'miadi-chronicle://120' } }).story
  assert.equal(addressed.links.episode, 'miadi-chronicle://120')
  assert.equal('links' in convertNcpProject(structuredClone(fixture)).story, false)
})

test('the version 1 and version 2 examples are the same story, and the studio upgrades each to version 3 with no links', async () => {
  const v1 = await readJson(EXAMPLE_V1)
  const v2 = await readJson(EXAMPLE_V2)
  const { links, ...withoutLinks } = await readJson(EXAMPLE)
  assert.equal(v1.version, 1)
  assert.equal('telling' in v1, false)
  assert.equal(v2.version, 2)
  assert.equal('links' in v2, false)
  assert.deepEqual(readStory(structuredClone(v1)), withoutLinks)
  assert.deepEqual(readStory(structuredClone(v2)), withoutLinks)
  assert.deepEqual(await importAnswer(v1), { accepted: true, version: 3, upgraded: true, needsTelling: true })
  assert.deepEqual(await importAnswer(v2), { accepted: true, version: 3, upgraded: true, needsTelling: true })
  // A version 3 schema does not take an earlier file as it is: the upgrade is what reads it.
  assert.equal((await checkStory(v1))[0].path, 'version')
})

test('the studio refuses what is not a story document, and says why', async () => {
  assert.deepEqual(await importAnswer(fixture), { accepted: false, message: 'Unsupported story version. Accepted versions: 1, 2 and 3.' })
  const broken = convert().story
  broken.subplots[0].linkedComponentIds.push('sb_99')
  assert.deepEqual(await checkStory(broken), [{ path: '(document)', message: 'Unknown linked component' }])
  const unknownLevel = convert().story
  unknownLevel.telling.level = 'myth'
  assert.equal((await checkStory(unknownLevel))[0].path, 'telling.level')
})
