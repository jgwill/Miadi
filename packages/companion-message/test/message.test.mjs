import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { COMPANION_MESSAGE_EVENT, MAX_PICTURES, companionMessage, pictureType, readCompanionMessage, sayExtras } from "../dist/index.js"
import { MessageDrafts, announceMessage, messageHandler, readTakeMessage, takePicture } from "../dist/node.js"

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
  assert.deepEqual(left.message, { id: ID, text: "Hello", pictures: [] })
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
})
