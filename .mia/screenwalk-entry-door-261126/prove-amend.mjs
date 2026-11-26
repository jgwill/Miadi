// Proof of the entry door's amend route and Episode 257's gathering, against a server whose chronicle is a copy
// (MIADI_SCREENWALK_LANDING=off). Signs in with MIADI_PERSON_TOKEN (Guillaume). jgwill/Miadi#1102.

// Proof of the entry door's amend route, against a side server whose chronicle is a copy (landing off).
const B = process.argv[2]; const T = process.env.MIADI_PERSON_TOKEN
const H = { "content-type": "application/json", authorization: "Bearer " + T }
const out = []; const check = (name, ok, detail = "") => out.push((ok ? "PASS " : "FAIL ") + name + (detail ? "  " + detail : ""))
const post = async (body) => { const r = await fetch(B + "/api/screenwalks/registrations", { method: "POST", headers: H, body: JSON.stringify(body) }); return { s: r.status, b: await r.json().catch(() => ({})) } }
const get = async (p) => { const r = await fetch(B + p, { headers: H }); return { s: r.status, b: await r.json().catch(() => ({})) } }

const door = await get("/api/screenwalks/registrations?format=entry")
check("the door describes amend_by_entry", door.s === 200 && !!door.b.operations?.amend_by_entry)
const before = (await get("/api/screenwalks/registrations/2611260648")).b.registration
const kept = before.relations.filter((x) => x.id !== "continued-by-002")
const note = "2611260729-002 states the continues relation (continues-001); this record no longer states it a second time."
const entry = { screenwalk: "2611260648", episode: "miadi-chronicle://257", relations: kept }

const noNote = await post({ ...entry, dry_run: true })
check("check without a note: refused, mode amend, note named", noNote.s === 400 && noNote.b.mode === "amend" && noNote.b.problems?.some((p) => p.path === "note"), JSON.stringify(noNote.b.problems))
const dry = await post({ ...entry, note, dry_run: true })
check("check names the relation removed in the record page's words", dry.b.changes?.[0]?.labels?.["continued-by-002"]?.startsWith("continues the shoot of miadi-screenwalk:2611260729-002"), JSON.stringify(dry.b.changes))
check("check: mode amend, relations only, 1 -> 2, nothing written", dry.s === 200 && dry.b.mode === "amend" && JSON.stringify(dry.b.parts) === '["relations"]' && dry.b.revision_from === 1 && dry.b.revision === 2 && dry.b.written === false, JSON.stringify({ s: dry.s, parts: dry.b.parts, from: dry.b.revision_from, to: dry.b.revision }))
const still = (await get("/api/screenwalks/registrations/2611260648")).b.registration
check("after the check the record is still revision 1", still.revision === 1)
const dup = await post({ ...entry, note })
check("write without expected_revision: 409 duplicate, mode amend", dup.s === 409 && dup.b.error === "duplicate" && dup.b.mode === "amend", dup.b.message)
const stale = await post({ ...entry, note, expected_revision: 2 })
check("write naming another revision: 409 conflict", stale.s === 409 && stale.b.error === "conflict", stale.b.message)
const wrote = await post({ ...entry, note, expected_revision: 1 })
check("write: amended, revision 2, landing shown", wrote.s === 200 && wrote.b.amended === true && wrote.b.revision === 2 && !!wrote.b.landing, JSON.stringify({ s: wrote.s, rev: wrote.b.revision, landing: wrote.b.landing }))
const a = (await get("/api/screenwalks/registrations/2611260648")).b.registration
const b = (await get("/api/screenwalks/registrations/2611260729-002")).b.registration
check("2611260648 re-read: revision 2, continued-by-002 gone, 3 SharedSpark kept", a.revision === 2 && !a.relations.some((x) => x.id === "continued-by-002") && a.relations.filter((x) => x.kind === "correlates").length === 3)
check("2611260648 re-read: the kept relations keep Guillaume's stamps", a.relations.every((x) => { const o = before.relations.find((y) => y.id === x.id); return o && o.by === x.by && o.at === x.at }))
check("2611260648 re-read: the amendment is logged", a.amendments?.at(-1)?.revision === 2 && a.amendments.at(-1).note === note && JSON.stringify(a.amendments.at(-1).parts) === '["relations"]')
check("2611260729-002 re-read: continues-001 kept, revision 1", b.revision === 1 && b.relations.some((x) => x.id === "continues-001" && x.target === "miadi-screenwalk:2611260648"))
const inward = await get("/api/screenwalks/registrations/2611260648?format=brief")
check("brief reads back", inward.s === 200)
const again = await post({ ...entry, note, expected_revision: 2, dry_run: true })
check("the same entry again: nothing to amend", again.s === 400 && again.b.problems?.some((p) => /nothing to amend/.test(p.problem)), JSON.stringify(again.b.problems))
const toTest = await post({ screenwalk: "2611260648", test: true, note, dry_run: true })
check("a correction does not make a kept walk a test record", toTest.s === 400 && toTest.b.problems?.some((p) => p.path === "test"))
const other = await post({ screenwalk: "2611260648", episode: "miadi-chronicle://550", relations: kept, note, dry_run: true })
check("an amendment does not move the walk", other.s === 400 && other.b.problems?.some((p) => p.path === "episode"))
// The title check, on a new test walk: the title is the YouTube title (100 at most); a longer creative title goes in creative_title and is noted.
const long = "Building the Developmental Editor — Iris Track: Voice Tokens, Research Issues, Five-Branch Synthesis and Test Case"
const create = { screenwalk: "2611261700-door-test", episode: "miadi-chronicle://257", test: true, video: { url: "https://example.invalid/v" }, proposal: { safe_title: "screenwalk-2611261700-door-test-TitleCheck", title: "screenwalk-2611261700 | Building the Developmental Editor", creative_title: long }, dry_run: true }
const c1 = await post(create)
check("create check: a " + long.length + "-character creative_title passes with a note", c1.s === 200 && c1.b.mode === "create" && c1.b.notes?.length === 1, JSON.stringify(c1.b.notes ?? c1.b.problems))
const c2 = await post({ ...create, proposal: { safe_title: "screenwalk-2611261700-door-test-TitleCheck", title: long } })
check("create check: a " + long.length + "-character title is refused as the YouTube title", c2.s === 400 && c2.b.problems?.some((p) => /A YouTube title is 100 characters at most; this one has 114/.test(p.problem)), JSON.stringify(c2.b.problems))
const v = await fetch(B + "/api/chronicle/episodes/257/relations").then(async (r) => ({ s: r.status, b: await r.json() }))
check("a visitor is answered the episode and no relation", v.s === 200 && Array.isArray(v.b.relations) && v.b.relations.length === 0 && v.b.reader === null)
const padded = await get("/api/chronicle/episodes/0257/relations")
check("the episode named 0257 is the same episode", padded.s === 200 && padded.b.count === 15, "count " + padded.b.count)
const rel = await get("/api/chronicle/episodes/257/relations")
const spark = (rel.b.relations ?? []).filter((x) => x.group === "SharedSpark possibility")
check("Episode 257 gathers ten SharedSpark possibilities", rel.s === 200 && spark.length === 10, "total " + rel.b.count)
check("each possibility carries its walk and a timeframe or a note", spark.every((x) => x.walk.reference && (x.timeframes.length || x.note)), spark.map((x) => x.walk.screenwalk + ":" + x.timeframes.map((t) => t.start + "-" + (t.end ?? "")).join("|")).join(" "))
console.log(out.join("\n")); console.log(out.filter((l) => l.startsWith("PASS")).length + " of " + out.length + " pass")
