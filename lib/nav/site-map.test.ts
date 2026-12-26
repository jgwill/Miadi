/**
 * Who sees what in the site's menus, and whether the map still agrees with the doors it describes.
 *
 * Run:
 *   node --experimental-strip-types --test lib/nav/site-map.test.ts
 *
 * Ref: jgwill/Miadi#318
 */

import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync, readFileSync } from "node:fs"
import { NOBODY, currentDestination, destinationsOf, isBareRoute, isVisitor, mayReach, panelColumns, soleDestination, viewerFromMe, visibleNav, type Viewer } from "./model.ts"
import { SITE_MAP } from "./site-map.ts"

const person = (over: Partial<Viewer> = {}): Viewer => ({
  ...NOBODY,
  person: { name: "Someone", roleLabel: "Participant", shared: false },
  permissions: ["create_beats", "join_circles", "witness", "view_own_arc"],
  ...over,
})

const hrefs = (viewer: Viewer) => visibleNav(SITE_MAP, viewer).flatMap((group) => destinationsOf(group).map((item) => item.href))
const groupIds = (viewer: Viewer) => visibleNav(SITE_MAP, viewer).map((group) => group.id)
const ALL = SITE_MAP.flatMap((group) => destinationsOf(group))
const PUBLIC = ["/circles", "/forge", "/chronicle", "/docs", "/foundations", "/articles"]

test("a visitor sees what is open to all, and no Factory or Admin menu", () => {
  assert.deepEqual(hrefs(NOBODY), PUBLIC)
  assert.deepEqual(groupIds(NOBODY), ["community", "stories", "learn"])
})

test("signing in adds what belongs to a person, and no operator page", () => {
  assert.deepEqual(hrefs(person()), ["/circles", "/ceremony", "/forge", "/chronicle", "/docs", "/teachings", "/foundations", "/articles", "/research", "/inquiries"])
})

test("a permission given to one person opens its own destination and nothing else", () => {
  const before = hrefs(person())
  const after = hrefs(person({ permissions: [...person().permissions, "ncp_read"] }))
  assert.deepEqual(after.filter((href) => !before.includes(href)), ["/ncp"])
})

test("every studio permission opens the studio, as app/ncp/lib/reach-rule.ts says", () => {
  for (const permission of ["ncp_read", "ncp_write", "ncp_agent", "ncp_comment", "ncp_developmental_feedback"]) {
    assert.ok(hrefs(person({ permissions: [permission] })).includes("/ncp"), permission)
  }
})

test("holding tide permissions does not offer the cockpit: its door asks for an admin", () => {
  const viewer = person({ permissions: ["tide_annotate", "tide_deliver", "tide_submit", "tide_peek", "tend_fire"] })
  assert.ok(!hrefs(viewer).includes("/tide"))
})

test("a token that reads the API sees what reads the API, not the admin's pages", () => {
  const seen = hrefs(person({ tier: "read" }))
  for (const href of ["/missions", "/repositories", "/token-usage", "/c", "/ncp"]) assert.ok(seen.includes(href), href)
  for (const href of ["/tide", "/pde", "/voice", "/admin", "/c/admin"]) assert.ok(!seen.includes(href), href)
})

test("an admin sees every destination", () => {
  assert.equal(hrefs(person({ tier: "write", permissions: ["*"] })).length, ALL.length)
})

test("the trusted tailnet opens reader and admin doors; what belongs to a person still asks for one", () => {
  const seen = hrefs({ ...NOBODY, trusted: true })
  for (const href of ["/tide", "/missions", "/admin"]) assert.ok(seen.includes(href), href)
  for (const href of ["/research", "/ceremony"]) assert.ok(!seen.includes(href), href)
})

test("a shared token is signed in but is no person: it has no research of its own", () => {
  const shared = person({ person: { name: "Reader", roleLabel: "Participant", shared: true }, tier: "read" })
  assert.ok(hrefs(shared).includes("/ceremony"))
  assert.ok(!hrefs(shared).includes("/research"))
  assert.ok(hrefs(person()).includes("/research"))
})

test("a list of needs is any one of them, and no need is anyone", () => {
  assert.equal(mayReach(NOBODY, undefined), true)
  assert.equal(mayReach(person(), ["admin", "signed-in"]), true)
  assert.equal(mayReach(NOBODY, ["admin", "signed-in"]), false)
  assert.equal(mayReach(person({ permissions: ["*"] }), { permission: "anything" }), true)
})

test("a group left with one destination is that destination, and an empty section is gone", () => {
  const stories = visibleNav(SITE_MAP, NOBODY).find((group) => group.id === "stories")!
  assert.equal(soleDestination(stories)?.href, "/chronicle")
  assert.equal(soleDestination(visibleNav(SITE_MAP, NOBODY).find((group) => group.id === "community")!), null)
  const factory = visibleNav(SITE_MAP, person({ tier: "read" })).find((group) => group.id === "factory")!
  assert.deepEqual(factory.sections.map((section) => section.label), ["In flight", "Inspect"])
})

test("a menu takes the columns what the viewer sees in it needs", () => {
  const columnsOf = (viewer: Viewer, id: string) => panelColumns(visibleNav(SITE_MAP, viewer).find((group) => group.id === id)!)
  const admin = person({ tier: "write", permissions: ["*"] })
  assert.equal(columnsOf(admin, "factory"), 3)
  assert.equal(columnsOf(admin, "admin"), 2)
  assert.equal(columnsOf(admin, "community"), 1)
  // Uncommitted files (jgwill/Miadi#1229) made Factory five destinations for a reader.
  assert.equal(columnsOf(person({ tier: "read" }), "factory"), 2)
  // Teachings (Episode 573) made Learn five destinations for a signed-in person, so it takes two columns.
  assert.equal(columnsOf(person({ tier: "read" }), "learn"), 2)
})

test("a page belongs to the longest destination it sits under", () => {
  const admin = visibleNav(SITE_MAP, person({ tier: "write", permissions: ["*"] }))
  const at = (pathname: string) => currentDestination(admin, pathname)?.item.href ?? null
  assert.equal(at("/c/admin"), "/c/admin")
  assert.equal(at("/c/admin/personas"), "/c/admin")
  assert.equal(at("/c/some-term"), "/c")
  assert.equal(at("/chronicle/563"), "/chronicle")
  assert.equal(at("/chronicle/uncommitted"), "/chronicle/uncommitted")
  assert.equal(at("/admin/scan"), "/admin/scan")
  assert.equal(at("/admin"), "/admin")
  assert.equal(at("/"), null)
  assert.equal(at("/circles-of-things"), null)
})

test("a page the viewer cannot reach belongs to nothing in their menu", () => {
  assert.equal(currentDestination(visibleNav(SITE_MAP, NOBODY), "/admin/scan"), null)
})

test("viewerFromMe reads what /api/identity/me answers, and keeps the server's trust", () => {
  const viewer = viewerFromMe({ person: { name: "Ava" }, role_label: "Companion AI", permissions: ["ncp_read"], api_tier: null }, true)
  assert.deepEqual(viewer, { person: { name: "Ava", roleLabel: "Companion AI", shared: false }, permissions: ["ncp_read"], tier: null, trusted: true })
  const shared = viewerFromMe({ person: { name: "Writer" }, role_label: "Admin", permissions: ["*"], api_tier: "write", system: "writer" }, false)
  assert.equal(shared.person?.shared, true)
  assert.equal(shared.tier, "write")
})

// The map against the code it describes.

const root = new URL("../../", import.meta.url)
const appFile = (path: string) => new URL(`app${path}`, root)
const ancestors = (href: string) => href.split("/").filter(Boolean).map((_, i, parts) => `/${parts.slice(0, i + 1).join("/")}`)
const doorsOf = (href: string) =>
  [...ancestors(href).map((path) => `${path}/layout.tsx`), `${href}/page.tsx`]
    .map((path) => appFile(path))
    .filter((file) => existsSync(file))
    .map((file) => readFileSync(file, "utf8"))
    .join("\n")

test("no icon means two things, and no word is stacked over itself", () => {
  assert.equal(new Set(ALL.map((item) => item.Icon)).size, ALL.length)
  for (const group of SITE_MAP) {
    const names = destinationsOf(group).map((item) => item.label)
    assert.ok(!names.includes(group.label), `the ${group.label} menu has a row of the same word`)
  }
  const headings = SITE_MAP.flatMap((group) => group.sections.flatMap((section) => (section.label ? [section.label] : [])))
  assert.equal(new Set(headings).size, headings.length)
})

test("every destination has a page, an icon, and a place of its own", () => {
  assert.equal(new Set(ALL.map((item) => item.href)).size, ALL.length)
  for (const item of ALL) {
    assert.ok(existsSync(appFile(`${item.href}/page.tsx`)), `${item.href} has no page`)
    assert.ok(item.Icon, `${item.href} has no icon`)
    assert.ok(item.description.length <= 48, `${item.href}: "${item.description}" no longer fits a menu row`)
  }
  for (const group of SITE_MAP) assert.ok(group.Icon, `${group.id} has no icon`)
})

test("the map asks for an admin exactly where the door does", () => {
  const adminDoor = /need="admin"|accessDoor\("admin"|currentTier\(who\)\) !== "write"/
  for (const item of ALL) {
    assert.equal(item.need === "admin", adminDoor.test(doorsOf(item.href)), `${item.href}: map says ${JSON.stringify(item.need)}`)
  }
})

test("what the map calls reader is a page whose route requires API access", () => {
  // The key browser's door lets any person in; the map offers it to fewer, on purpose (site-map.ts).
  for (const item of ALL.filter((one) => one.need === "reader" && one.href !== "/c")) {
    const route = appFile(`/api${item.href}/route.ts`)
    assert.ok(existsSync(route), `${item.href} has no route to read`)
    assert.match(readFileSync(route, "utf8"), /requireApiAccess/, item.href)
  }
})

test("a visitor is known to be nobody; a token still being read and the trusted tailnet are not", () => {
  assert.equal(isVisitor(NOBODY), true)
  assert.equal(isVisitor({ ...NOBODY, trusted: true }), false)
  assert.equal(isVisitor({ ...NOBODY, pending: "asking" }), false)
  assert.equal(isVisitor({ ...NOBODY, pending: "unreadable" }), false)
  assert.equal(isVisitor({ ...NOBODY, person: { name: "A", roleLabel: "Admin", shared: false } }), false)
})

test("the routes drawn without the site's bars are the cockpits and the rooms, not their neighbours", () => {
  for (const bare of ["/v", "/v/any/path", "/tide", "/pde/workbench", "/voice/room", "/chronicle/film/587/heard/book"]) assert.equal(isBareRoute(bare), true, bare)
  for (const barred of ["/", "/voice", "/voice/room/more", "/pde", "/tide/docs", "/vault", "/chronicle/film", "/chronicle/film/587/heard", "/chronicle/books"]) assert.equal(isBareRoute(barred), false, barred)
})
