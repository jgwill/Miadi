# What I expect reviews 2 (UI critic) and 3 (code) to raise (written before they run, 2026-11-08, Opus 5.5)

UI critic:
1. The ceremony page's own Record/Speak text buttons and the desk's text tabs fail the icon rule, but they are not this change.
2. The list row's facts line and the pager use 10-11px mono; contrast of muted text on the card may be under 4.5:1 in the light theme.
3. The desk's DeskRecord/DeskHear keep words without icons inside the shared composer.
4. The share confirm is gold on a shadcn page; light theme gold text contrast.

Code review:
1. viewConversation lists every ceremony and every circle on each GET: slow on a big wheel.
2. A reader of a shared conversation who is an admin sees quotes from circles they do not sit in hidden (seatOnly), which may be stricter than the ceremony page.
3. The home door's `within` reads conversation.metadata.circle_ids, but the door passes `metadata` only on new conversations: fine, but a narrowed home conversation continued keeps its circles only if metadata was written.
4. A system token on the ceremony door gets an answer and no conversation; the panel shows an error for it.
5. Race: ask() in the hook while a list refresh is running.
