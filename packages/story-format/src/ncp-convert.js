// NCP Studio project -> story document, version 3.
//
// This is the converter of the Story Architect studio (scripts/ncp-to-story.mjs there), carried
// as written. It writes a document and holds it to storySchema before a caller stores it. It never
// fills a teller, an occasion or a level: a person states them through the options, or later in the studio.
// The typed surface is ./ncp.ts. This file is plain JavaScript so the mapping stays the one that was tested.
import * as studio from './schema.js'

export const STORY_VERSION = 3
export const CONVERTER = 'ncp-to-story/3'
export const LEVELS = ['sacred', 'legend', 'personal-experience']

// The three acts of the studio, with the words of src/constants.ts (STORY_STRUCTURE).
const ACTS = [
  {
    id: 'act1',
    title: 'Act I: Setup',
    description:
      'The beginning of the story. The setup gives your reader a sense of who your characters are and what their everyday lives are like. It establishes stakes and hints at the conflict. Contains the inciting incident and first turning point.',
  },
  {
    id: 'act2',
    title: 'Act II: Confrontation',
    description:
      'The action of the story gets going. The author disrupts the characters’ lives, causing them to work to reestablish life as they knew it. Contains rising action, mid-plot point, and second turning point.',
  },
  {
    id: 'act3',
    title: 'Act III: Resolution',
    description:
      'The author wraps up the story as the character resolves their conflict. The resolution can be positive or negative, and the character may grow as a person. Contains climax, falling action, and denouement.',
  },
]

const POV_LABEL = { i: 'Main Character', you: 'Influence Character', we: 'Relationship Story', they: 'Objective Story' }
const LABEL_POV = {
  main_character: 'i',
  influence_character: 'you',
  obstacle_character: 'you',
  relationship_story: 'we',
  relationship: 'we',
  subjective_story: 'we',
  objective_story: 'they',
  overall_story: 'they',
}
// How many of each kind of storybeat the canonical schema allows in one throughline.
const CANONICAL_SPAN = { signpost: 4, progression: 16, event: 64 }
// Where a story driver sits among the components. A turning point closes its act.
const DRIVER_SLOT = {
  initial: 'act1-first',
  first: 'act1-first',
  second: 'act1-last',
  third: 'act2-middle',
  midpoint: 'act2-middle',
  fourth: 'act2-last',
  concluding: 'act3-last',
  fifth: 'act3-last',
  final: 'act3-last',
}

const list = (value) => (Array.isArray(value) ? value : [])
const text = (value) => (typeof value === 'string' ? value.trim() : '')
const norm = (value) => text(value).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
const humanize = (value) => {
  const words = norm(value).replace(/_/g, ' ')
  return words ? words[0].toUpperCase() + words.slice(1) : ''
}
const sentence = (value) => {
  const words = text(value)
  return words && !/[.!?…"”')\]]$/.test(words) ? words + '.' : words
}

/** A project's episode as a Chronicle address: 560 or "560" becomes "miadi-chronicle://560"; any other text is kept as written. */
function episodeAddress(value) {
  const written = typeof value === 'number' && Number.isInteger(value) ? String(value) : text(value)
  return /^\d+$/.test(written) ? 'miadi-chronicle://' + Number(written) : written
}

/** Read what was given as a project: a stored project, a document, or one of the layouts NCP files come in. */
function readProject(input) {
  if (typeof input !== 'object' || input === null) throw new TypeError('an NCP project must be an object')
  const envelope = typeof input.document === 'object' && input.document !== null ? input : undefined
  const document = envelope ? envelope.document : input
  let story
  if (typeof document.story === 'object' && document.story !== null) story = { ...document.story }
  else if (Array.isArray(document.narratives)) story = { ...document }
  else throw new TypeError('no "story" object and no "narratives" array: this is not an NCP document')
  if (!Array.isArray(story.narratives)) story.narratives = list(document.narratives)
  return {
    projectId: text(envelope?.project_id),
    meta: (envelope && typeof envelope.meta === 'object' && envelope.meta) || {},
    schemaVersion: text(document.schema_version),
    story,
  }
}

/** Perspectives come as an array, or as an object keyed by point of view (the subtxt export). */
function readPerspectives(raw) {
  if (Array.isArray(raw)) {
    return raw
      .filter((p) => p && typeof p === 'object')
      .map((p) => ({ ...p, pov: text(p.author_structural_pov) || text(p.pov) }))
  }
  if (raw && typeof raw === 'object') {
    return Object.entries(raw).flatMap(([key, items]) =>
      list(items)
        .filter((p) => p && typeof p === 'object')
        .map((p) => ({ ...p, pov: text(p.author_structural_pov) || text(p.pov) || key })),
    )
  }
  return []
}

/** Give each element an id that is its own: the source's when it is usable and not taken, a numbered one otherwise. */
function ownIds(items, prefix, notes, label) {
  const taken = new Set()
  return items.map((item, index) => {
    const wanted = text(item.id)
    const usable = wanted.length > 0 && !/^\[\[.*\]\]$/.test(wanted) && !taken.has(wanted)
    let id = wanted
    if (!usable) {
      id = prefix + '-' + (index + 1)
      for (let n = 2; taken.has(id); n += 1) id = prefix + '-' + (index + 1) + '-' + n
      notes.push(label + ' ' + (index + 1) + ': the source id ' + JSON.stringify(item.id ?? null) + ' is missing or already used; named "' + id + '"')
    }
    taken.add(id)
    return id
  })
}

/**
 * Convert an NCP project (or document) into a version 3 story document.
 * Returns { story, report }. Nothing is read from a clock or a network: the same input gives the same output.
 * The story is not checked here; checkStory() holds it to storySchema.
 */
export function convertNcpProject(input, options = {}) {
  const project = readProject(input)
  const notes = []
  const left = []
  const { story } = project

  const narratives = list(story.narratives)
  if (narratives.length === 0) throw new TypeError('the story has no narrative to convert')
  const narrative = options.narrativeId ? narratives.find((n) => text(n?.id) === options.narrativeId) : narratives[0]
  if (!narrative) throw new TypeError('no narrative "' + options.narrativeId + '" in this story')
  for (const other of narratives) {
    if (other !== narrative) left.push({ what: 'narrative', id: text(other?.id), why: 'one narrative becomes one story; convert this one with --narrative' })
  }

  const subtext = narrative.subtext && typeof narrative.subtext === 'object' ? narrative.subtext : {}
  const storytelling = narrative.storytelling && typeof narrative.storytelling === 'object' ? narrative.storytelling : {}

  // Perspectives (throughlines) become subplots: the threads the components are linked to.
  const perspectives = readPerspectives(subtext.perspectives)
  const subplotIds = ownIds(perspectives, 'throughline', notes, 'perspective')
  const subplotIdBySource = new Map()
  perspectives.forEach((p, index) => {
    const source = text(p.id)
    if (source && !subplotIdBySource.has(source)) subplotIdBySource.set(source, subplotIds[index])
  })
  const subplotTitles = perspectives.map(
    (p, index) => text(p.summary) || text(p.throughline) || POV_LABEL[p.pov] || 'Throughline ' + (index + 1),
  )
  const threadsOf = (element) => {
    const named = [
      ...list(element.perspectives).map((ref) => (typeof ref === 'string' ? ref : text(ref?.perspective_id))),
      text(element.perspective?.perspective_id),
    ]
      .map((id) => subplotIdBySource.get(id))
      .filter(Boolean)
    if (named.length > 0) return [...new Set(named)]
    // No reference by id: the subtxt export names the throughline in words instead.
    const pov = LABEL_POV[norm(element.context)] ?? LABEL_POV[norm(element.perspective?.throughline)]
    if (!pov) return []
    return perspectives.map((p, index) => (p.pov === pov ? subplotIds[index] : null)).filter(Boolean)
  }
  const titlesOf = (ids) => ids.map((id) => subplotTitles[subplotIds.indexOf(id)])
  const threadRank = (ids) => (ids.length > 0 ? Math.min(...ids.map((id) => subplotIds.indexOf(id))) : Number.MAX_SAFE_INTEGER)
  const functionOf = (element) => text(element.custom_narrative_function) || text(element.narrative_function)

  const describe = (element, head, threads) =>
    [
      sentence(head.filter(Boolean).join(' · ')),
      threads.length > 0 ? sentence((threads.length > 1 ? 'Throughlines: ' : 'Throughline: ') + titlesOf(threads).join(', ')) : '',
      text(element.illustration) ? sentence('Illustration: ' + text(element.illustration)) : '',
      element.tones && typeof element.tones === 'object'
        ? sentence('Tones: ' + [element.tones.abstraction, element.tones.spatial, element.tones.temporal].map(text).filter(Boolean).join(', '))
        : '',
    ]
      .filter(Boolean)
      .join(' ')
  const promptFor = (title, element) =>
    'Write this beat of the story: ' + sentence(title) + (text(element.illustration) ? ' Show: ' + sentence(text(element.illustration)) : '')

  // Storybeats, and the storypoints that are story drivers, become components.
  const storybeats = list(subtext.storybeats).filter((b) => b && typeof b === 'object')
  const storypoints = list(subtext.storypoints).filter((p) => p && typeof p === 'object')
  const driverOf = (point) => {
    const match = /^(initial|first|second|third|midpoint|fourth|concluding|fifth|final)_story_driver$/.exec(norm(point.appreciation))
    return match ? DRIVER_SLOT[match[1]] : undefined
  }
  const drivers = storypoints.filter((p) => driverOf(p))
  const componentIds = ownIds([...storybeats, ...drivers], 'beat', notes, 'beat')

  const sequences = storybeats.map((b) => (Number.isInteger(b.sequence) && b.sequence >= 1 ? b.sequence : null))
  const count = storybeats.length
  const running =
    count > 0 && sequences.every((s) => s !== null) && new Set(sequences).size === count && Math.max(...sequences) === count
  const largest = {}
  storybeats.forEach((b, index) => {
    const kind = norm(b.appreciation)
    if (sequences[index] !== null) largest[kind] = Math.max(largest[kind] ?? 0, sequences[index])
  })
  const withoutSequence = sequences.filter((s) => s === null).length
  if (withoutSequence > 0) notes.push(withoutSequence + ' storybeat(s) carry no sequence number; each is placed by its position in the source list')
  const position = (index) => {
    const sequence = sequences[index]
    if (sequence === null) return count > 0 ? index / count : 0
    if (running) return (sequence - 1) / count
    const kind = norm(storybeats[index].appreciation)
    const span = Math.max(CANONICAL_SPAN[kind] ?? 0, largest[kind] ?? 1)
    return (sequence - 1) / span
  }

  const placed = storybeats.map((b, index) => {
    const threads = threadsOf(b)
    const title = text(b.summary) || text(b.illustration) || 'Beat ' + (index + 1)
    return {
      position: position(index),
      rank: threadRank(threads),
      index,
      threads,
      component: {
        id: componentIds[index],
        title,
        description: describe(b, [humanize(b.appreciation) + (sequences[index] !== null ? ' ' + sequences[index] : ''), functionOf(b)], threads),
        prompt: promptFor(title, b),
        content: text(b.storytelling),
      },
    }
  })
  placed.sort((a, b) => a.position - b.position || a.rank - b.rank || a.index - b.index)

  const driverComponents = drivers.map((p, index) => {
    const threads = threadsOf(p)
    const title = text(p.summary) || text(p.custom_appreciation) || humanize(p.appreciation)
    return {
      slot: driverOf(p),
      threads,
      component: {
        id: componentIds[storybeats.length + index],
        title,
        description: describe(p, [text(p.custom_appreciation), humanize(p.appreciation), functionOf(p)], threads),
        prompt: promptFor(title, p),
        content: text(p.storytelling),
      },
    }
  })
  const slot = (name) => driverComponents.filter((d) => d.slot === name)
  const between = (from, to) => placed.filter((p) => p.position >= from && p.position < to)
  const perAct = [
    [...slot('act1-first'), ...between(-Infinity, 0.25), ...slot('act1-last')],
    [...between(0.25, 0.5), ...slot('act2-middle'), ...between(0.5, 0.75), ...slot('act2-last')],
    [...between(0.75, Infinity), ...slot('act3-last')],
  ]
  const structure = ACTS.map((act, index) => ({ ...act, components: perAct[index].map((entry) => entry.component) }))

  // The other storypoints are the points of the throughline they name.
  const plotPoints = perspectives.map(() => [])
  for (const point of storypoints) {
    if (driverOf(point)) continue
    const threads = threadsOf(point)
    if (threads.length === 0) {
      left.push({ what: 'storypoint', id: text(point.id), why: 'it names no throughline, so no subplot can hold it' })
      continue
    }
    const words = [
      sentence([text(point.custom_appreciation) || humanize(point.appreciation), functionOf(point)].filter(Boolean).join(' · ')),
      sentence(text(point.summary)),
      sentence(text(point.storytelling)),
    ]
      .filter(Boolean)
      .join(' ')
    for (const id of threads) plotPoints[subplotIds.indexOf(id)].push(words)
  }

  const subplots = perspectives.map((p, index) => {
    const title = subplotTitles[index]
    const question = text(p.throughline)
    return {
      id: subplotIds[index],
      title,
      description: [
        POV_LABEL[p.pov] ? POV_LABEL[p.pov] + ' throughline.' : '',
        question && question !== title && !LABEL_POV[norm(question)] ? sentence(question) : '',
        text(p.storytelling),
      ]
        .filter(Boolean)
        .join(' '),
      content: '',
      plotPoints: plotPoints[index],
      linkedComponentIds: perAct
        .flat()
        .filter((entry) => entry.threads.includes(subplotIds[index]))
        .map((entry) => entry.component.id),
    }
  })

  // Players become characters.
  const players = list(subtext.players).filter((p) => p && typeof p === 'object')
  const characterIds = ownIds(players, 'character', notes, 'player')
  const stamp = text(story.created_at)
  const characters = players.map((player, index) => {
    const threads = threadsOf(player)
    const concept = text(player.summary)
    return {
      id: characterIds[index],
      name: text(player.name) || 'Character ' + (index + 1),
      role: text(player.role),
      description: text(player.storytelling) || concept,
      background: text(player.bio),
      personality: [],
      motivations: list(player.motivations)
        .filter((m) => m && typeof m === 'object')
        .map((m) => [text(m.narrative_function), text(m.illustration) || text(m.storytelling)].filter(Boolean).join(': '))
        .filter(Boolean),
      relationships: {},
      notes: [
        text(player.visual) ? 'Visual: ' + text(player.visual) : '',
        text(player.audio) ? 'Audio: ' + text(player.audio) : '',
        threads.length > 0 ? (threads.length > 1 ? 'Throughlines: ' : 'Throughline: ') + titlesOf(threads).join(', ') : '',
      ]
        .filter(Boolean)
        .join('\n'),
      ...(concept ? { concept } : {}),
      ...(stamp ? { createdAt: stamp, updatedAt: stamp } : {}),
    }
  })

  // What the story document has no place for stays in NCP Studio, and is named here.
  if (text(story.logline)) left.push({ what: 'story field', id: 'logline', why: 'the story document holds no premise' })
  if (text(story.genre)) left.push({ what: 'story field', id: 'genre', why: 'the story document holds no genre' })
  for (const dynamic of list(subtext.dynamics)) {
    left.push({ what: 'dynamic', id: text(dynamic?.id), why: 'the story document holds no story dynamics' })
  }
  for (const overview of list(storytelling.overviews)) {
    left.push({ what: 'overview', id: text(overview?.id), why: 'the story document holds no overview of the storytelling' })
  }
  for (const moment of list(storytelling.moments)) {
    left.push({ what: 'moment', id: text(moment?.id), why: 'the story document has acts and components, and no scene between them' })
  }
  for (const key of Object.keys(project.meta)) {
    if (key !== 'source' && key !== 'episode' && key !== 'tags') {
      left.push({ what: 'project meta', id: key, why: key === 'author' ? 'an author named by a tool is not taken as the teller; a person states the teller' : 'kept by the project in NCP Studio' })
    }
  }
  if (project.schemaVersion === '') notes.push('the document names no schema_version')
  notes.push('NCP holds no world model: worldElements is empty')
  notes.push(
    running
      ? 'ordering: the ' + count + ' storybeats are numbered 1 to ' + count + ' in one line; a beat sits at (sequence - 1) / ' + count
      : 'ordering: sequences are read within each kind of storybeat (4 signposts, 16 progressions, 64 events)',
  )

  let title = text(story.title) || text(narrative.title) || 'Untitled story'
  if (title.length > 200) {
    notes.push('the title is longer than the 200 characters the story document allows; cut at 200')
    title = title.slice(0, 200).trim()
  }
  const telling = readTelling(options)
  const projectId = text(options.projectId) || project.projectId
  const narrativeId = text(narrative.id)
  const source = text(options.source) || text(project.meta.source)
  const episode = episodeAddress(project.meta.episode)
  const tags = list(project.meta.tags).map(text).filter(Boolean)
  // Where the story came from and what it relates to (M1 of rispecs/story-format/05-absorption.spec.md).
  // The project's author is not copied: a person states the teller.
  const links = {
    ...(source ? { source } : {}),
    ...(projectId ? { project: projectId } : {}),
    ...(episode ? { episode } : {}),
    ...(tags.length > 0 ? { tags } : {}),
  }
  const document = {
    version: STORY_VERSION,
    ...(Object.keys(links).length > 0 ? { links } : {}),
    telling,
    title,
    structure,
    characters,
    worldElements: [],
    subplots,
  }

  const report = {
    converter: CONVERTER,
    version: STORY_VERSION,
    // The document's links name the project, the episode, the source and the tags. This pointer adds what links has no place for.
    source: {
      tool: 'ncp-story-studio',
      ...(project.schemaVersion ? { format: 'ncp/' + project.schemaVersion } : {}),
      ref: {
        ...(projectId ? { projectId } : {}),
        ...(text(story.id) ? { storyId: text(story.id) } : {}),
        ...(narrativeId ? { narrativeId } : {}),
        ...(episode ? { episode } : {}),
      },
      ...(source ? { source } : {}),
      ...(options.sourceSha256 ? { sha256: options.sourceSha256 } : {}),
    },
    carried: {
      acts: structure.length,
      components: perAct.flat().length,
      componentsFromStorybeats: placed.length,
      componentsFromStoryDrivers: driverComponents.length,
      componentsPerAct: perAct.map((entries) => entries.length),
      characters: characters.length,
      subplots: subplots.length,
      plotPoints: plotPoints.flat().length,
      worldElements: 0,
    },
    telling: needsTelling(telling) ? 'not stated in full: the studio asks the writer for it' : 'stated by the person who ran the conversion',
    left,
    notes,
  }
  return { story: document, report }
}

/**
 * The telling is what a person states. Empty text and a null level say that nobody has stated it yet,
 * which is how the studio writes a telling it is still waiting for.
 */
function readTelling(options) {
  if (options.level != null && !LEVELS.includes(options.level)) {
    throw new TypeError('level must be one of ' + LEVELS.join(', ') + '; got ' + JSON.stringify(options.level))
  }
  return {
    teller: text(options.teller),
    occasion: { when: text(options.when), where: text(options.where) },
    level: options.level ?? null,
    ...(text(options.retoldFrom) ? { retoldFrom: text(options.retoldFrom) } : {}),
  }
}

/** The rule of needsTelling in src/story/document.ts: a telling still waits for its writer while any of the four is unstated. */
function needsTelling(telling) {
  return !telling.teller || !telling.occasion.when || !telling.occasion.where || telling.level === null
}

async function contract() {
  return studio
}

/**
 * Hold a version 3 document to the studio's own contract: storySchema in ./schema.ts.
 * Answers [] when it is one, else [{ path, message }].
 */
export async function checkStory(document) {
  const result = (await contract()).storySchema.safeParse(document)
  if (result.success) return []
  return result.error.issues.map((issue) => ({ path: issue.path.length > 0 ? issue.path.join('.') : '(document)', message: issue.message }))
}

/**
 * What the studio's import answers for a file: readStory in ./schema.ts.
 * { accepted: true, version, upgraded, needsTelling } or { accepted: false, message }.
 */
export async function importAnswer(raw) {
  const studio = await contract()
  try {
    const story = studio.readStory(raw)
    return { accepted: true, version: story.version, upgraded: raw?.version !== story.version, needsTelling: studio.needsTelling(story.telling) }
  } catch (error) {
    return { accepted: false, message: error instanceof Error ? error.message : String(error) }
  }
}
