{{! review template: screenwalk, version 2 }}
{{! Filled by the factory from the walk's registration (lib/screenwalk-review.ts). Read first on a Kobo: no colour, no table, no click needed. Every value is plain text. The page names no revision, so a write that changes nothing a reader sees leaves the review unchanged; the review service shows the revision above the page. }}
# {{title}}

{{video.duration_words}}, published {{video.published_on}}. Registered {{registered.on}} by {{registered.by}}{{#episode.address}}, in {{episode.address}}{{/episode.address}}.

## What it was for

{{summary}}

{{#for_what}}
- {{label}}{{#when}} ({{when}}){{/when}}
{{/for_what}}

## What it showed, in order

{{#in_order}}
- {{when}}. {{label}}
{{/in_order}}
{{^in_order}}
The registration holds no timeline for this walk yet.
{{/in_order}}

## What was decided

{{#decided}}
- {{.}}
{{/decided}}
{{^decided}}
Nothing is decided yet. The names are {{names_words}}, and no item has been sent on.
{{/decided}}

## What stays open

{{#open_items}}
- {{#when}}{{when}}. {{/when}}{{label}}{{#owner}} ({{owner}}){{/owner}}{{#left_open}} Left open: {{left_open}}{{/left_open}}
{{/open_items}}
{{#open_questions}}
- Question{{#at}} at {{at}}{{/at}}: {{text}}
{{/open_questions}}
{{^has.open}}
Nothing stays open in the registration.
{{/has.open}}

## The next act

{{next_act.text}}

{{next_act.where}}

---

{{#notices}}
Note ({{kind}}): {{text}}

{{/notices}}
Where this comes from: the registration of {{subject}}, written by {{registered.by}} and read through {{read_by_words}}. {{counts.checked}} of {{counts.items}} items are checked against the video by a person. {{#coverage}}{{coverage.label}}. {{/coverage}}Transcript: {{transcript_words}}.

What happens next: the factory rewrites this page each time the walk's registration changes, and the earlier versions stay readable here. The work on what the walk revealed starts from the next act above.
