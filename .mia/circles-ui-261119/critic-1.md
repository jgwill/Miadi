# miadi-ui-critic, first pass (2026-11-19), on shots-after2/

🧠: The change does not meet the signature yet. The sticky bar does not stick, and three more parts of the bar fail a measure.

## breaks

### U1 The room bar does not stick
- where: 7-jump-diary-1280 and 7-jump-diary-400. room-nav.tsx (`sticky top-0`), components/site-chrome.tsx (`#main-content` is `flex-1 overflow-y-auto`).
- shot shows: the Diary card's top sits at 56 px under empty space, and neither bar is on screen. `#main-content` is the bar's scroll container but never scrolls, so the sticky position never takes effect.
- severity: breaks

### U2 The bar's icon-only targets are 32 px wide
- where: the room bar at 400 (every item), the two chevrons at 1280. room-nav.tsx `Item` (`px-2` around a 16 px icon).
- signature: touch targets 34 px or more.
- severity: breaks

### U3 The same chevron is a breadcrumb separator and "next ceremony"
- where: 3-ceremony-1280. components/ui/breadcrumb.tsx (`ChevronRight`), app/ceremony/[id]/page.tsx (`ChevronLeft`/`ChevronRight`, `iconOnly`).
- signature: one meaning per icon on a surface (U16).
- severity: breaks

### U4 The "Reviews" anchor points at nothing
- where: 3-ceremony-1280. The page adds the anchor whenever `episode` exists, and episode-reviews.tsx returns null when the episode has no reviews.
- severity: breaks

## weakens

- U5 On a phone, a reaction's meaning only becomes visible after it is given (no `title` on touch; the `?` panel names the signs but not beside their icons).
- U6 One episode is shown with two directions on one page (the masthead puts the room's direction among the episode's facts; the reference chip for the same episode is in South ink).
- U7 The reference chip breaks into a two-line pill with stray parentheses at 400 (packages/reference-ui `.mr-ref--chip`).
- U8 Names that open a person page do not look like links (`hover:underline` only).
- U9 Agents are drawn with the human glyph, and two rules decide human or agent (id prefix in room-context and turn-composer, `being`/`type` in person-page).
- U10 Each person-page row repeats the name and cuts the one fact that differs ("episode 057" vs "Episode 57").
- U11 Shared circles are sorted as text (256, 257, 290, 564, 57, 575, 576, 90).
- U12 A question asked from a room arrives without the room (`askHref` carries only `ask`; the request box accepts `about`).
- U13 A person's own thumb looks disabled and cannot be taken back (`disabled` with `opacity-60`).
- U14 Text-only buttons predating this change: "Mint and send", "Save", "Open", "Write".
- U15 Member rows are ragged and their remove icons do not line up (predates the change).

## polish

- U16 The `?` button looks the same open and closed.
- U17 The bar's border is wider than the cards (`-mx-4`).
- U18 The person page's breadcrumb puts a person under Circles, and "gwdamn" reads like a handle.
- U19 "Open a ceremony" scrolls but `CirclePlus` says "create".
- U20 The North reaction sits at the contrast floor (3.4:1 on white, 3.05:1 on the hover wash) and reads as grey.
- U21 The shots are older than the page file (the open pill now has a glyph).

Counts: breaks 4 (U1–U4), weakens 11 (U5–U15), polish 6 (U16–U21).
