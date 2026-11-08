# The UI critic on the explorer host, second pass (2026-11-07)

`.claude/agents/miadi-ui-critic.md`, on the shots of jgwill/Miadi#966's minimal version. The first pass rated U1 and U2 `breaks`. U1 was an answer the circle did not hear, which had no way forward and showed a raw 503. U2 was a dropped connection that said nothing. Both were fixed: "Say it in the circle" says the same words again on a press, and the file records that with a later `said` line. A failed send is caught and shown inside the box. The second pass rates nothing `breaks`.

Fixed since the first pass: U1, U2, U5, U6, U7, U9, U10, U11, U12, U16, U18, U20, U21, U22, U24, U25, U26, U27.

## Standing

| code | rating | what stands |
|---|---|---|
| U3 | `cheap` | "Record my answer" is words only in all three states, from `DeskRecord`, which the Author's Desk shares. |
| U4 | `cheap` | On a phone, William's words start at about y 700 of 860. Above them are two links to the list, the slug, the facts, the chips, the title, the staging note and its Answer button. |
| U28 | `cheap` | The unheard caption shows the time and not the person. "Say it in the circle" shows to every reader, while the door says it again only for its author. The date splits at its hyphen at 1280. |
| U19 | `cheap` | At 400 px, "Close, keep the words" sits alone on the second line. |
| U8 | `cheap` | The line for an answer that has not reached the chronicle sits under the next Answer button, and it is gone after a reload. |
| U29 | `cheap` | A file chip's answer count is a bare gold digit, and its label is on a `span` with no role. |
| U14 | `cheap` | `app/not-found.tsx` is unchanged: light ground, blue button, "Whoahhhh". It is shared with the writing host. |
| U15 | `cheap` | "Sign in" and "Sign out" on `/me` are words only. The page is shared with every host. |
| U13 | `polish` | The refusal glyph is centred on the two heading lines, and "yet" shows for a shared token too. |
| U17 | `polish` | A wrapped facts line starts with its dot, and the list's dot spacing is uneven. |
| U30 | `polish` | A second failure no longer says its cause, and every press repeats "you can try again". |
| U23 | `polish` | Several controls carry three to six words beside their icon. |

Worth keeping: the unheard answer has its own action inside its card, and the 16 px textarea keeps an iPhone from zooming in on focus.
