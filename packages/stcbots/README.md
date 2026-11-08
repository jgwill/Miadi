# @miadi/stcbots

Four GitHub handles that let a person contribute to a structural tension chart from where they
already work: an issue, a comment, an assignment or a commit message.

In the Miadi stack, a structural tension chart holds the criteria a piece of work moves by: the
desired outcome, the current reality, and the action steps between them. Each handle owns one
part of the chart:

| handle | holds |
|---|---|
| `@stcgoal` | the desired outcome |
| `@stcissue` | the current reality and its blockers |
| `@stcmastery` | a capability someone needs to master |
| `@stckin` | the relations between the people and agents doing the work |

**This package is an experimental stub.** It exports the handle names, their trigger modes and
a description of what each handle is meant to record. It contains no webhook listener, GitHub
client or chart writer, and it writes nothing. An earlier prototype routed these mentions to a
live agent that triaged each one, and it showed that the hard parts are delivering the full
request to the agent and recording when the work is finished. This package does not do either
yet. Use it as a shared vocabulary for tools that detect or route STC mentions, or as a
starting point for your own handlers.

## How a handle is meant to be triggered

```
Assignee: @stcgoal, @stcissue
```

```
@stcgoal We want the architecture to be modular and testable by Q3
```

```
feat: add validation layer

@stcgoal @stcissue
```

## Usage

```bash
npm install @miadi/stcbots
```

```javascript
const stcbots = require('@miadi/stcbots');

stcbots.HANDLE_TYPES;          // { GOAL: 'stcgoal', ISSUE: 'stcissue', MASTERY: 'stcmastery', KIN: 'stckin' }
stcbots.TRIGGERS;              // ['mention', 'assignment', 'commit_message']
stcbots.handlers.stcgoal;      // { name, description, trigger, action }
```
