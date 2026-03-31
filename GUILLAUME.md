# GUILLAUME

## 260331

### OpenClaw and pi-mono relation

* Working with OpenClaw and pi-coding-agent (the pi-mono is the engine etc behind in openclaw) made me see the potential of migrating many of what is in here in the new codename "Mighty Eagle"
* There is still lots of confusion on the architecture thought....


-----
BELLOW probably outdated content
-----

* 251128's goal is advancing the EDA (Event-Driven-Architecture) for making this app working.

/a/src/_sessiondata/f0e21390-aef9-434f-b208-6ce16afb682d/_MISSION_WORKSPACE/TUSHELL_CONVERGENCE_EXPECTATIONS.md

## Milestones

* Webhook github, what happen when we receive that event: Milestone created, closed, opened, edited, or deleted.

## Sub issues

* Webhook github, what happen when we receive that event: Sub-issues added or removed, and parent issues added or removed.

## 2511281154

* Importing avadisabelle/edgehub RISpecs (rise-specs) in ./rispecs/edgehub-ava/*
* Why ? <coming up>

## 2511281147

* observing the logs of Miadi to see what happens when a new issue gets created

### When we create a new issue

\`\`\`
{"ts":"2025-11-28T16:39:36.122Z","label":"webhook.received","data":{"headers":{"accept":"*/*","accept-encoding":"gzip","content-length":"7954","content-type":"application/json","host":"heartily-optimum-bobcat.ngrok-free.app","user-agent":"GitHub-Hookshot/41bdff2","x-forwarded-for":"140.82.115.249","x-forwarded-host":"heartily-optimum-bobcat.ngrok-free.app","x-forwarded-port":"3333","x-forwarded-proto":"https","x-github-delivery":"d1636204-cc78-11f0-9c7f-cb377bfa8fe8","x-github-event":"issues","x-github-hook-id":"555298916","x-github-hook-installation-target-id":"981719202","x-github-hook-installation-target-type":"repository","x-hub-signature":"sha1=45d6a68d19179735add84c050fd280fc6e290507","x-hub-signature-256":"sha256=2af8ca5fd19ee81bad497c44c5f286ebf6cfc77f40fde0ba7898c74bada984c0"},"method":"POST"}}
{"ts":"2025-11-28T16:39:36.130Z","label":"webhook.body.parsed","data":{"eventType":"issues","size":7954}}
{"ts":"2025-11-28T16:39:36.331Z","label":"webhook.raw.stored","data":{"eventId":"github:webhook:251128113936","ttl":604000}}
{"ts":"2025-11-28T16:39:36.331Z","label":"webhook.etl.start","data":{"eventType":"issues"}}
{"ts":"2025-11-28T16:39:36.331Z","label":"etl.transform.start","data":{"eventType":"issues","payloadSize":7954}}
{"ts":"2025-11-28T16:39:36.332Z","label":"etl.transform.end","data":{"eventType":"issues","issue":true,"hasComment":false}}
{"ts":"2025-11-28T16:39:36.333Z","label":"etl.key","data":{"key":"Workspace.jgwill.Miadi:issue.107.251128113936"}}
{"ts":"2025-11-28T16:39:36.333Z","label":"webhook.etl.fanout_check","data":{"eventType":"issues"}}
{"ts":"2025-11-28T16:39:36.508Z","label":"webhook.queue.pushed","data":{"eventId":"github:webhook:251128113936"}}
{"ts":"2025-11-28T16:39:36.508Z","label":"webhook.response","data":{"message":"GitHub webhook received and stored","eventType":"issues","eventId":"github:webhook:251128113936","structuredKey":"Workspace.jgwill.Miadi:issue.107.251128113936","agentDataCreated":true,"timestamp":"2025-11-28T16:39:36.508Z"}}
\`\`\`

### What Happens when we commit content to a repo with an issueID and push

\`\`\`
{"ts":"2025-11-28T17:09:11.365Z","label":"webhook.received","data":{"headers":{"accept":"*/*","accept-encoding":"gzip","content-length":"11131","content-type":"application/json","host":"heartily-optimum-bobcat.ngrok-free.app","user-agent":"GitHub-Hookshot/41bdff2","x-forwarded-for":"140.82.115.42","x-forwarded-host":"heartily-optimum-bobcat.ngrok-free.app","x-forwarded-port":"3333","x-forwarded-proto":"https","x-github-delivery":"f4ce3864-cc7c-11f0-9538-615e748c9a94","x-github-event":"push","x-github-hook-id":"555298916","x-github-hook-installation-target-id":"981719202","x-github-hook-installation-target-type":"repository","x-hub-signature":"sha1=37ec7427810562413ac0f2f4a29aef7975e51f8f","x-hub-signature-256":"sha256=4a7e36a79a366aced62e4e42ea0c83c0a7d2ba72a8c0a83d38ed320d0f9b57bc"},"method":"POST"}}
{"ts":"2025-11-28T17:09:11.371Z","label":"webhook.body.parsed","data":{"eventType":"push","size":11131}}
{"ts":"2025-11-28T17:09:11.599Z","label":"webhook.raw.stored","data":{"eventId":"github:webhook:251128120911","ttl":604000}}
{"ts":"2025-11-28T17:09:11.599Z","label":"webhook.etl.start","data":{"eventType":"push"}}
{"ts":"2025-11-28T17:09:11.599Z","label":"etl.transform.start","data":{"eventType":"push","payloadSize":11131}}
{"ts":"2025-11-28T17:09:11.600Z","label":"etl.transform.end","data":{"eventType":"push","pushCommits":1}}
{"ts":"2025-11-28T17:09:11.600Z","label":"etl.key","data":{"key":"Workspace.jgwill.Miadi:push.251128120911"}}
{"ts":"2025-11-28T17:09:11.600Z","label":"webhook.etl.fanout_check","data":{"eventType":"push"}}
{"ts":"2025-11-28T17:09:11.817Z","label":"webhook.queue.pushed","data":{"eventId":"github:webhook:251128120911"}}
{"ts":"2025-11-28T17:09:11.818Z","label":"webhook.response","data":{"message":"GitHub webhook received and stored","eventType":"push","eventId":"github:webhook:251128120911","structuredKey":"Workspace.jgwill.Miadi:push.251128120911","agentDataCreated":true,"timestamp":"2025-11-28T17:09:11.818Z"}}
\`\`\`

Session ID: f0fbdb3c-c0f6-46ae-9aee-7b62d4915599



-----
2512201106
-----

implies that in context of webhook, the Miadi handler will keep track of issues that has this label and for ex.  local agents might trigger automated non-interactive session to process data

implies that in context of webhook, the Miadi handler will trigger automated non-interactive agents
