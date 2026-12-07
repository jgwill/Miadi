# Shared drawing: kin

## Came from

- **Guillaume**, take 261207140456 in Episode 587 (miadi-chronicle://587): "other agents are actually also capable of selecting shapes and speaking … Iggy would be capable of doing that with her diagram and not just generating a diagram", and "we're not going to expose publicly things without being connected". It asks that the inventory be kept true and that sign-in is never dropped.
- **jgwill/Miadi#1212**: Guillaume points at and corrects Iggy's #1206 ERD on the canvas.

## We rely on

- **jgwill/smcraft Spec 83 and Spec 84**: the step, the tour, the stage, the marks, and a voice per step. A change to the step's shape goes there first.
- **`rispecs/weaverbird/`**: the door, the gate (`lib/weaverbird/access.ts`) and the reader. Presenting is the same door.
- **`rispecs/stateloom-stage-embed/`**: the room's board, marks and stage.
- **`miadi-voice`**: the one voice path for an agent's steps.
- **The hub** (`stateloom-hub.service`): it stays the relay on gaia. It asks that its loopback and tailnet reach not be widened.

## Relies on us

- **Iggy**, first, and any agent of the factory with a token.
- **The diagram-cards lane** (jgwill/Miadi#1213, jgwill/miadi-orchestration-kit#202): its full-screen view is where a person hears.

## Walks beside

- **jgwill/Miadi#1197**: a companion inside a talking circle ceremony. A presentation could be one of its exchanges.
- **jgwill/Miadi#1196**: Iggy's access to drawings.

## Holds a decision

- **Guillaume**: H1, H3. **Iggy**: H2.
