import { test } from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { COMPANION_MESSAGE_EVENT, COMPANION_MESSAGE_SCHEMA_VERSION, MAX_PICTURES, MAX_SOUNDS, MAX_SOUND_BYTES, companionMessage, pictureType, readCompanionMessage, sayExtras, soundType } from "../dist/index.js"
import { MessageDrafts, MessageRefusal, addSoundWords, addTranscript, announceMessage, messageHandler, readTakeMessage, takePicture, takeSound } from "../dist/node.js"

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4])
const ID = "message-fixture-1"
const room = () => { const base = mkdtempSync(join(tmpdir(), "companion-message-")); return { base, drafts: new MessageDrafts(join(base, "drafts")), take: join(base, "captures", "260101000000") } }
const about = { episode: "2026-01-01-episode-900-fixture", take: "260101000000", voice: { recording: "260101000000.m4a" }, source: { kind: "phone", system: "test" } }

test("voice, typed words and pictures become one event in the take's folder", () => {
  const { base, drafts, take } = room()
  mkdirSync(take, { recursive: true })
  drafts.setText(ID, "  Look at the arrow.\r\nThe second one.  ")
  drafts.addPicture(ID, PNG, "../../IMG_1.PNG")
  drafts.addPicture(ID, JPEG, "shot.jpg")
  const message = drafts.store(take, { ...about, draft: ID })
  assert.equal(message.event_type, COMPANION_MESSAGE_EVENT)
  assert.equal(message.payload.text, "Look at the arrow.\nThe second one.")
  assert.deepEqual(message.payload.pictures.map((p) => [p.path, p.type, p.name]), [["pictures/1.png", "image/png", "IMG_1.PNG"], ["pictures/2.jpg", "image/jpeg", "shot.jpg"]])
  assert.deepEqual(readFileSync(join(take, "pictures/1.png")), PNG)
  assert.deepEqual(readTakeMessage(take), message)
  assert.equal(takePicture(take, "2.jpg").type, "image/jpeg")
  assert.equal(takePicture(take, "../../../etc/passwd"), null)
  // A picture is read by whoever reads the take, as its message is: the draft's 0600 stays with the draft.
  const mode = (path) => statSync(path).mode & 0o777
  assert.equal(mode(join(take, "pictures/1.png")), mode(join(take, "message.json")))
  assert.equal(mode(drafts.picture(ID, "1").path), 0o600)
  // Announced as one line, and the same take always carries the same key.
  const file = join(base, "events", "events.jsonl")
  announceMessage(file, message)
  assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), message)
  assert.equal(statSync(file).mode & 0o777, 0o600)
  assert.equal(drafts.store(take, { ...about, draft: ID }).idempotency_key, message.idempotency_key)
  assert.deepEqual(drafts.read(ID).sentWith, [about.take])
})

test("a recording alone is a message too, and its draft is never created", () => {
  const { drafts, take } = room()
  mkdirSync(take, { recursive: true })
  const message = drafts.store(take, { ...about, draft: "never-written-1" })
  assert.deepEqual([message.payload.text, message.payload.pictures, message.payload.voice], ["", [], about.voice])
  assert.equal(existsSync(join(take, "pictures")), false)
  assert.equal(existsSync(join(drafts.root, "never-written-1")), false)
})

test("a picture sent twice is one, a removed one is gone, and its number is not given again", () => {
  const { drafts, take } = room()
  mkdirSync(take, { recursive: true })
  const first = drafts.addPicture(ID, PNG)
  assert.equal(drafts.addPicture(ID, PNG).id, first.id)
  const second = drafts.addPicture(ID, JPEG)
  drafts.removePicture(ID, second.id)
  assert.equal(drafts.picture(ID, second.id), null)
  assert.equal(drafts.addPicture(ID, Buffer.concat([JPEG, JPEG])).id, "3")
  assert.equal(drafts.store(take, { ...about, draft: ID }).payload.pictures.length, 2)
})

test("what is not a picture is refused whatever it says it is, and a message takes a bounded number", () => {
  const { drafts } = room()
  assert.throws(() => drafts.addPicture(ID, Buffer.from("<svg onload=alert(1)>"), "a.png"), (error) => error.status === 415)
  assert.throws(() => drafts.read("../../etc"), (error) => error.status === 400)
  for (let n = 0; n < MAX_PICTURES; n += 1) drafts.addPicture(ID, Buffer.concat([JPEG, Buffer.from([n])]))
  assert.throws(() => drafts.addPicture(ID, PNG), (error) => error.status === 409)
  assert.equal(pictureType(Buffer.from("RIFF1234WEBPxx")), "image/webp")
  assert.equal(pictureType(Buffer.from("RIFF1234WAVExx")), null)
})

test("a picture that arrives empty is refused as one that is not a picture, so a page takes it off", async () => {
  const { drafts } = room()
  const handle = messageHandler({ drafts, basePath: "/api/messages" })
  const answer = await handle(new Request(`http://host.invalid/api/messages/${ID}/pictures?name=empty.png`, { method: "POST", headers: { "content-type": "image/png" }, body: new Uint8Array() }))
  assert.deepEqual([answer.status, (await answer.json()).error], [415, "the picture arrived empty"])
  assert.deepEqual(drafts.read(ID).pictures, [])
})

test("drafts nobody touched are swept, and a stored message that is not one reads as null", () => {
  const { drafts, take } = room()
  drafts.setText(ID, "kept")
  assert.equal(drafts.sweep(1000), 0)
  assert.equal(drafts.sweep(1000, Date.now() + 5000), 1)
  assert.equal(drafts.read(ID).text, "")
  mkdirSync(take, { recursive: true })
  writeFileSync(join(take, "message.json"), "{}")
  assert.equal(readTakeMessage(take), null)
  const bad = companionMessage({ ...about, pictures: [{ path: "../../secret.png", type: "image/png", bytes: 1, sha256: "x" }] })
  assert.deepEqual(readCompanionMessage(bad).payload.pictures, [])
})

test("the handler answers a page: words, pictures, removal, and nothing outside its base", async () => {
  const { drafts } = room()
  const handle = messageHandler({ drafts, basePath: "/api/messages/" })
  const at = (path, init) => handle(new Request(`http://host${path}`, init))
  assert.equal(await at("/api/other/1"), null)
  assert.equal((await at(`/api/messages/${ID}/text`, { method: "POST", body: JSON.stringify({ text: "Hello" }) })).status, 200)
  assert.equal((await at(`/api/messages/${ID}/text`, { method: "POST", body: "not json" })).status, 400)
  const added = await (await at(`/api/messages/${ID}/pictures?name=one.png`, { method: "POST", body: PNG })).json()
  assert.deepEqual(added.picture, { id: "1", type: "image/png", bytes: PNG.length, name: "one.png" })
  const shown = await at(`/api/messages/${ID}/pictures/1`)
  assert.equal(shown.headers.get("content-type"), "image/png")
  assert.equal(shown.headers.get("x-content-type-options"), "nosniff")
  assert.deepEqual(Buffer.from(await shown.arrayBuffer()), PNG)
  assert.equal((await at(`/api/messages/${ID}/pictures`, { method: "POST", body: "plain words" })).status, 415)
  assert.equal((await at(`/api/messages/${ID}/pictures`, { method: "POST", body: Buffer.alloc(20 * 1024 * 1024 + 1) })).status, 413)
  const left = await (await at(`/api/messages/${ID}/pictures/1`, { method: "DELETE" })).json()
  assert.deepEqual(left.message, { id: ID, text: "Hello", pictures: [], sounds: [] })
  assert.equal((await at("/api/messages/short/text", { method: "POST", body: "{}" })).status, 400)
  assert.equal((await at(`/api/messages/${ID}/else`)).status, 404)
})

test("what went with a recording is said in words", () => {
  assert.equal(sayExtras({ text: "x", pictures: [1, 2] }), "2 pictures and typed words")
  assert.equal(sayExtras({ text: "", pictures: [1] }), "1 picture")
  assert.equal(sayExtras({ text: "", pictures: [] }), "")
})

test("the control's module loads on a server, where it defines nothing", async () => {
  const module = await import("../dist/extras.js")
  assert.equal(typeof module.defineCompanionExtras, "function")
  assert.equal(typeof (await import("../dist/menu.js")).defineCompanionMenu, "function")
})

// 0.2.0: which room, which companion, which session, and what the recording is for (W5).

const STORED_010 = JSON.parse(readFileSync(new URL("./fixtures/261216063338.message.json", import.meta.url), "utf8"))
const SHA = "f1c80c5a0a3182cc7e33a781ebf68fe80a149a1d24f26b40aef9fa0f39b3d720"
const composition = { kind: "composition", shelf: "aureon", slug: "ava002" }
const orpheus = { id: "orpheus", conversation: "2612160700-orpheus" }

test("a message stored by 0.1.0 reads as one of 0.3.0 in its episode, and keeps its key", () => {
  const read = readCompanionMessage(STORED_010)
  assert.equal(read.schema_version, "0.1.0")
  assert.equal(read.payload.episode, STORED_010.payload.episode)
  assert.deepEqual(read.payload.room, { kind: "episode", episode: STORED_010.payload.episode })
  assert.equal(read.payload.purpose, "message")
  assert.equal("companion" in read.payload, false)
  assert.deepEqual(read.payload.voice, { recording: "261216063338.m4a" })
  assert.deepEqual(read.payload.pictures, STORED_010.payload.pictures)
  assert.equal(read.idempotency_key, STORED_010.idempotency_key)
  // The same take written by 0.2.0 is counted once with the one 0.1.0 wrote.
  const again = companionMessage({ episode: STORED_010.payload.episode, take: "261216063338", source: STORED_010.source })
  assert.equal(again.schema_version, COMPANION_MESSAGE_SCHEMA_VERSION)
  assert.equal(again.idempotency_key, STORED_010.idempotency_key)
  assert.equal(again.correlation_id, STORED_010.correlation_id)
  // On disk, as phone-capture keeps it.
  const { take } = room()
  mkdirSync(take, { recursive: true })
  writeFileSync(join(take, "message.json"), JSON.stringify(STORED_010))
  assert.deepEqual(readTakeMessage(take), read)
})

test("a message names its ceremony, its companion, its session and its transcription", () => {
  const { drafts, take } = room()
  mkdirSync(take, { recursive: true })
  drafts.setText(ID, "Look at the second bar.")
  const input = {
    ...about,
    room: { kind: "episode", episode: about.episode, ceremony: "102cc0f1-d313-461e-878f-ca67ee592513" },
    companion: { id: "mia", conversation: "2612160700-mia", session: "episode-587-mia-companion" },
    voice: { recording: "260101000000.m4a", transcript: { path: "transcription_260101000000_EN.txt", sha256: SHA, language: "en" } },
  }
  const message = drafts.store(take, { ...input, draft: ID })
  assert.equal(message.schema_version, "0.3.0")
  assert.deepEqual(message.payload.room, input.room)
  assert.equal(message.payload.episode, about.episode)
  assert.deepEqual(message.payload.companion, input.companion)
  assert.equal(message.payload.purpose, "message")
  assert.deepEqual(message.payload.voice, input.voice)
  assert.equal(message.correlation_id, `episode:${about.episode}`)
  assert.equal(message.idempotency_key, `companion.message.sent:${about.episode}/102cc0f1-d313-461e-878f-ca67ee592513:2612160700-mia:${about.take}`)
  assert.deepEqual(readTakeMessage(take), message)
  assert.equal(drafts.store(take, { ...input, draft: ID }).idempotency_key, message.idempotency_key)
  // The message that starts the companion has no session yet.
  const first = companionMessage({ ...input, companion: { id: "mia", conversation: "2612160700-mia" } })
  assert.deepEqual(first.payload.companion, { id: "mia", conversation: "2612160700-mia" })
  assert.equal(first.idempotency_key, message.idempotency_key)
})

test("a message for a composition has no episode, and its key is its own", () => {
  const { drafts, base } = room()
  const take = join(base, "miadi-studio", "aureon", "ava002", "companion", orpheus.conversation, "takes", about.take)
  mkdirSync(take, { recursive: true })
  const { episode: _episode, ...withoutEpisode } = about
  const message = drafts.store(take, { ...withoutEpisode, room: composition, companion: orpheus, purpose: "material" })
  assert.equal("episode" in message.payload, false)
  assert.deepEqual(message.payload.room, composition)
  assert.equal(message.payload.purpose, "material")
  assert.equal(message.correlation_id, "composition:aureon/ava002")
  assert.equal(message.idempotency_key, `companion.message.sent:composition:aureon/ava002:${orpheus.conversation}:${about.take}`)
  assert.deepEqual(readTakeMessage(take), message)
  // One key a message: the same take in another composition, another conversation or an episode is another message.
  const keys = [
    message,
    companionMessage({ ...withoutEpisode, room: { ...composition, slug: "ava003" }, companion: orpheus }),
    companionMessage({ ...withoutEpisode, room: composition, companion: { id: "orpheus", conversation: "2612160701-orpheus" } }),
    companionMessage({ ...withoutEpisode, room: composition }),
    companionMessage(about),
  ].map((m) => m.idempotency_key)
  assert.equal(new Set(keys).size, keys.length)
  // A reader that knows 0.1.0 does not find an episode it would mistake for the place.
  assert.throws(() => companionMessage({ ...about, room: composition }), TypeError)
  assert.equal(readCompanionMessage({ ...message, payload: { ...message.payload, episode: about.episode } }), null)
})

test("a folder name in the room or the conversation cannot leave its root", () => {
  const { drafts, take } = room()
  mkdirSync(take, { recursive: true })
  drafts.addPicture(ID, PNG)
  const { episode: _episode, ...withoutEpisode } = about
  const refused = [
    { room: { kind: "episode", episode: ".." } },
    { room: { kind: "episode", episode: "../2026-01-01-episode-901" } },
    { room: { kind: "episode", episode: about.episode, ceremony: "../../etc" } },
    { room: { kind: "episode", episode: about.episode, ceremony: "a/b" } },
    { room: { kind: "composition", shelf: "..", slug: "ava002" } },
    { room: { kind: "composition", shelf: "aureon", slug: "/etc" } },
    { room: { kind: "composition", shelf: "aureon", slug: "." } },
    { room: { kind: "composition", shelf: "aureon", slug: ".hidden" } },
    { room: { kind: "composition", shelf: "aureon", slug: "a\\b" } },
    { room: { kind: "composition", shelf: "aureon", slug: "" } },
    { room: { kind: "studio", shelf: "aureon", slug: "ava002" } },
    { room: composition, companion: { id: "orpheus", conversation: "../2612160700-orpheus" } },
    { room: composition, companion: { id: "../orpheus", conversation: "2612160700-orpheus" } },
    { room: composition, purpose: "everything" },
    {},
  ]
  for (const place of refused) {
    assert.throws(() => companionMessage({ ...withoutEpisode, ...place }), TypeError, JSON.stringify(place))
    assert.throws(() => drafts.store(take, { ...withoutEpisode, ...place, draft: ID }), (error) => error.status === 400, JSON.stringify(place))
    const { episode: _e, room: _r, ...payload } = companionMessage(about).payload
    assert.equal(readCompanionMessage({ ...companionMessage(about), payload: { ...payload, ...place } }), null, JSON.stringify(place))
  }
  assert.throws(() => companionMessage({ ...about, episode: "../x" }), TypeError)
  assert.equal(readCompanionMessage({ ...STORED_010, payload: { ...STORED_010.payload, episode: "../../etc" } }), null)
  // Nothing was written for a refused room.
  assert.equal(existsSync(join(take, "pictures")), false)
  assert.equal(existsSync(join(take, "message.json")), false)
})

test("a transcription whose path leaves the take's folder is dropped, and the recording stays", () => {
  const voice = (transcript) => readCompanionMessage(companionMessage({ ...about, voice: { recording: "a.m4a", transcript } })).payload.voice
  assert.deepEqual(voice({ path: "../../secret.txt", sha256: SHA, language: "en" }), { recording: "a.m4a" })
  assert.deepEqual(voice({ path: "/etc/passwd", sha256: SHA, language: "en" }), { recording: "a.m4a" })
  assert.deepEqual(voice({ path: "t.txt", sha256: "x", language: "en" }), { recording: "a.m4a" })
  assert.deepEqual(voice({ path: "transcripts/t.txt", sha256: SHA, language: "fr-CA" }).transcript, { path: "transcripts/t.txt", sha256: SHA, language: "fr-CA" })
})

test("the transcription is named once it is there, and the message stays the same one", () => {
  const { drafts, take } = room()
  mkdirSync(take, { recursive: true })
  const words = { path: "transcription_260101000000_EN.txt", language: "en" }
  assert.equal(addTranscript(take, words), null, "a take with no message")
  drafts.setText(ID, "Look at the second bar.")
  const stored = drafts.store(take, { ...about, draft: ID })
  assert.throws(() => addTranscript(take, words), (error) => error.status === 404)
  writeFileSync(join(take, words.path), "The second bar is late.\n")
  const sha256 = createHash("sha256").update("The second bar is late.\n").digest("hex")
  const named = addTranscript(take, words)
  assert.deepEqual(named, { ...stored, payload: { ...stored.payload, voice: { ...about.voice, transcript: { ...words, sha256 } } } })
  assert.deepEqual(readTakeMessage(take), named)
  // Transcribed again: the message says what the file holds now.
  writeFileSync(join(take, words.path), "The second bar is early.\n")
  assert.notEqual(addTranscript(take, words).payload.voice.transcript.sha256, sha256)
  for (const bad of [{ ...words, path: "../secret.txt" }, { ...words, path: "/etc/hostname" }, { path: words.path }]) {
    assert.throws(() => addTranscript(take, bad), (error) => error.status === 400)
  }
  assert.equal(existsSync(join(take, ".message.json.part")), false)
  // A message 0.1.0 stored, whose words arrive now: it is one of 0.3.0 from then on, with the same key.
  writeFileSync(join(take, "message.json"), JSON.stringify(STORED_010))
  const old = addTranscript(take, words)
  assert.deepEqual([old.schema_version, old.idempotency_key, old.payload.voice.transcript.path], ["0.3.0", STORED_010.idempotency_key, words.path])
  // Pictures and words alone have no recording to transcribe.
  drafts.store(take, { ...about, voice: null, draft: ID })
  assert.equal(addTranscript(take, words), null)
})

// 0.3.0: nothing recorded, and sound files with words of their own (jgwill/miadi-orchestration-kit#390).

const MP3 = Buffer.concat([Buffer.from("ID3"), Buffer.alloc(3000, 7)])
const OGG = Buffer.concat([Buffer.from("OggS"), Buffer.alloc(500, 1)])

test("a message stored by 0.2.0 reads as it was, with its recording, and keeps its key", () => {
  const stored = JSON.parse(readFileSync(new URL("./fixtures/message-0.2.0.json", import.meta.url), "utf8"))
  const read = readCompanionMessage(stored)
  assert.deepEqual(read, { ...stored, payload: { ...stored.payload, sounds: [] } })
  assert.equal(companionMessage({ ...stored.payload, episode: undefined, source: stored.source }).idempotency_key, stored.idempotency_key)
})

test("what a person wrote is a message without a recording, and it needs words", () => {
  const { drafts, take } = room()
  mkdirSync(take, { recursive: true })
  drafts.addPicture(ID, PNG)
  const { voice: _voice, ...written } = about
  const refused = (status) => (error) => error instanceof MessageRefusal && error.status === status
  assert.throws(() => drafts.store(take, { ...written, draft: ID }), refused(422), "a picture with no words")
  assert.throws(() => drafts.store(take, { ...written }), refused(422))
  assert.deepEqual([existsSync(join(take, "message.json")), existsSync(join(take, "pictures"))], [false, false], "nothing was written")
  drafts.setText(ID, "Look at the arrow.")
  const message = drafts.store(take, { ...written, draft: ID })
  assert.equal("voice" in message.payload, false)
  assert.deepEqual([message.schema_version, message.payload.text, message.payload.pictures.length, message.payload.sounds], ["0.3.0", "Look at the arrow.", 1, []])
  assert.deepEqual(readTakeMessage(take), message)
  assert.equal("voice" in readCompanionMessage({ ...message, payload: { ...message.payload, voice: null } }).payload, false)
  assert.equal(existsSync(join(take, ".message.json.part")), false)
})

test("a sound file goes with the message as it was given, and its words are its own", () => {
  const { drafts, take } = room()
  mkdirSync(take, { recursive: true })
  drafts.setText(ID, "Transcribe this for me.")
  const first = drafts.addSound(ID, MP3, "../a walk.mp3", { seconds: 12.5 })
  assert.equal(drafts.addSound(ID, MP3).id, first.id, "sent twice, it is one")
  const second = drafts.addSound(ID, OGG, "bird.opus")
  const third = drafts.addSound(ID, Buffer.concat([OGG, OGG]), "gone.ogg")
  assert.throws(() => drafts.addSound(ID, Buffer.concat([MP3, MP3])), (error) => error.status === 409)
  drafts.removeSound(ID, third.id)
  assert.equal(drafts.addSound(ID, Buffer.concat([MP3, MP3])).id, "4", "a removed one keeps its number")
  drafts.removeSound(ID, "4")
  const message = drafts.store(take, { ...about, draft: ID, words: { [first.id]: { text: " The upper path\nstays dry. ", language: "en" }, [second.id]: { error: "the service that writes\nthe words did not answer" } } })
  const [walk, bird] = message.payload.sounds
  assert.deepEqual([walk.path, walk.type, walk.name, walk.seconds, walk.bytes], ["sounds/1.mp3", "audio/mpeg", "a walk.mp3", 12.5, MP3.length])
  assert.deepEqual(readFileSync(join(take, walk.path)), MP3)
  assert.equal(walk.sha256, createHash("sha256").update(MP3).digest("hex"))
  assert.equal(walk.transcript.path, "sounds/1_EN.txt")
  assert.equal(readFileSync(join(take, walk.transcript.path), "utf8"), "The upper path\nstays dry.\n")
  assert.deepEqual([bird.path, bird.transcript, bird.transcript_error], ["sounds/2.ogg", undefined, "the service that writes the words did not answer"])
  assert.equal(message.payload.text, "Transcribe this for me.", "never among the person's words")
  const mode = (path) => statSync(path).mode & 0o777
  assert.equal(mode(join(take, walk.path)), mode(join(take, "message.json")), "who reads the take reads its files")
  assert.deepEqual(readTakeMessage(take), message)
  assert.equal(takeSound(take, "1.mp3").file, join(take, "sounds/1.mp3"))
  assert.equal(takeSound(take, "../message.json"), null)
  // The words that were missing arrive: the file says them, and nothing else changes.
  const named = addSoundWords(take, "sounds/2.ogg", { text: "A thrush.", language: "en" })
  assert.deepEqual([named.payload.sounds[1].transcript.path, "transcript_error" in named.payload.sounds[1], named.idempotency_key], ["sounds/2_EN.txt", false, message.idempotency_key])
  assert.deepEqual(named.payload.sounds[0], walk)
  assert.equal(addSoundWords(take, "sounds/9.ogg", { error: "x" }), null)
})

test("a sound file outside the take's folder is dropped, and so are words that leave it", () => {
  const sound = { path: "sounds/1.mp3", type: "audio/mpeg", bytes: 1, sha256: SHA }
  const read = (...sounds) => readCompanionMessage(companionMessage({ ...about, sounds })).payload.sounds
  assert.deepEqual(read(sound, { ...sound, path: "../../x.mp3" }, { ...sound, path: "sounds/1.exe" }, { ...sound, type: "text/plain" }, null), [sound])
  assert.deepEqual(read({ ...sound, transcript: { path: "../secret.txt", sha256: SHA, language: "en" } }), [sound])
})

test("a sound file is known by its bytes", () => {
  const mp4 = (brand) => Buffer.concat([Buffer.from([0, 0, 0, 28]), Buffer.from(`ftyp${brand}`), Buffer.alloc(8)])
  assert.deepEqual([mp4("M4A "), mp4("isom"), mp4("heic"), Buffer.from("RIFF1234WAVEfmt "), OGG, MP3, Buffer.from([0xff, 0xfb, 0x90, 0]), Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), JPEG, PNG, Buffer.from([0xff, 0xf1, 0x50, 0x80]), Buffer.alloc(0)].map(soundType),
    ["audio/mp4", "audio/mp4", null, "audio/wav", "audio/ogg", "audio/mpeg", "audio/mpeg", "audio/webm", null, null, null, null])
})

test("the handler keeps a sound file as it arrives, once the host has looked at it", async () => {
  const { drafts } = room()
  const seen = []
  const handle = messageHandler({ drafts, basePath: "/api/messages", inspectSound: async (sound) => {
    seen.push([sound.type, sound.bytes, sound.name, readFileSync(sound.path).length])
    if (sound.name === "silent.ogg") throw new MessageRefusal(422, "it holds no sound")
    return { seconds: 3 }
  } })
  const at = (path, init) => handle(new Request(`http://host/api/messages/${ID}${path}`, init))
  const post = (name, body) => at(`/sounds?name=${name}`, { method: "POST", body })
  assert.deepEqual(await (await post("walk.mp3", MP3)).json(), { success: true, sound: { id: "1", type: "audio/mpeg", bytes: MP3.length, name: "walk.mp3", seconds: 3 } })
  assert.deepEqual(seen, [["audio/mpeg", MP3.length, "walk.mp3", MP3.length]])
  assert.equal((await post("silent.ogg", OGG)).status, 422)
  assert.equal((await post("words.mp3", "plain words that are no sound")).status, 415)
  assert.equal((await post("empty.mp3", "")).status, 415)
  const over = new ReadableStream({ start() { this.left = MAX_SOUND_BYTES / (1 << 20) + 1 }, pull(sink) { if (this.left-- > 0) sink.enqueue(new Uint8Array(1 << 20).fill(7)); else sink.close() } })
  assert.equal((await at("/sounds", { method: "POST", body: over, duplex: "half" })).status, 413)
  assert.deepEqual(readdirSync(join(drafts.root, ID)).sort(), ["draft.json", "sound-1.mp3"], "what was refused leaves nothing")
  assert.deepEqual((await (await at("")).json()).message.sounds.map((sound) => sound.id), ["1"])
  assert.deepEqual((await (await at("/sounds/1", { method: "DELETE" })).json()).message.sounds, [])
  for (let n = 1; n <= MAX_SOUNDS; n += 1) await post(`${n}.ogg`, Buffer.concat([OGG, Buffer.alloc(n)]))
  assert.equal((await post("one-more.ogg", MP3)).status, 409)
})

// 0.6.0: a MIDI file, which a person played or chose (jgwill/Miadi#1524). Its bytes here are an invented file with no note.
const MIDI = Buffer.from("4d546864000000060000000101e04d54726b0000000400ff2f00", "hex")

test("a MIDI file goes with the message by the way of a sound file", async () => {
  const { drafts, take } = room()
  mkdirSync(take, { recursive: true })
  const seen = [], handle = messageHandler({ drafts, basePath: "/api/messages", inspectSound: async ({ type }) => { seen.push(type) } })
  const answer = await handle(new Request(`http://host/api/messages/${ID}/sounds?name=keyboard-take.mid`, { method: "POST", body: MIDI }))
  assert.deepEqual([(await answer.json()).sound, seen], [{ id: "1", type: "audio/midi", bytes: MIDI.length, name: "keyboard-take.mid" }, ["audio/midi"]])
  const message = drafts.store(take, { ...about, draft: ID }), [midi] = message.payload.sounds
  assert.deepEqual([message.schema_version, midi.path, midi.type, midi.name, "transcript" in midi], ["0.3.0", "sounds/1.mid", "audio/midi", "keyboard-take.mid", false])
  assert.deepEqual(readFileSync(takeSound(take, "1.mid").file), MIDI)
  assert.deepEqual(readTakeMessage(take), message)
  assert.equal(soundType(MIDI), "audio/midi")
  assert.equal(soundType(Buffer.from("MThx")), null)
})

test("what went with a message is said in words, sound files too", () => {
  assert.equal(sayExtras({ text: "x", pictures: [1, 2], sounds: [1] }), "2 pictures, 1 sound file and typed words")
  assert.equal(sayExtras({ text: "", sounds: [1, 2] }), "2 sound files")
  assert.equal(sayExtras({ sounds: [{ type: "audio/mpeg" }, { type: "audio/midi" }] }), "1 sound file and 1 MIDI file")
  assert.equal(sayExtras({ text: "x", sounds: [{ type: "audio/midi" }, { type: "audio/midi" }] }), "2 MIDI files and typed words")
})
