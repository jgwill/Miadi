# SharedSparkHunting — system

A game within the Factory for two people and their agents: agents notice what in the two houses answers each other, a player offers it, the other recognizes it, and the pair makes one thing from it. Specified in shared-spark-hunting.spec.md beside this file. Nothing is built and nobody has played.

## erd: shared-spark-hunting.erdf.json — SharedSparkHunting

```mermaid
erDiagram
    Player ||--o{ House : "keeps"
    Player ||--o{ Agent : "is served by"
    Player ||--o{ Pair : "plays in"
    TalkingCircle ||--|| Pair : "seats"
    Pair ||--o{ HuntRound : "plays"
    House ||--o{ Opening : "opens"
    HuntRound ||--o{ Opening : "is given"
    HuntRound ||--o{ Trace : "gathers"
    Agent ||--o{ Trace : "notices"
    Opening ||--o{ Trace : "allows"
    Trace ||--|| Spark : "is offered as"
    Player ||--o{ Spark : "offers"
    HuntRound ||--o{ Turn : "holds"
    Spark ||--o{ Turn : "is spoken about in"
    Spark ||--o{ Contribution : "is given to by"
    Player ||--o{ Contribution : "gives"
    Spark ||--|| MadeThing : "becomes"
    Player {
        string player_id PK "The person's id on the medicine wheel."
        string name
    }
    House {
        string house_id PK
        string player_id FK
        string name "As its player names it."
    }
    Agent {
        string agent_id PK "The agent's id on the wheel, or its session id."
        string player_id FK "The one player it serves."
        string name
    }
    TalkingCircle {
        string circle_id PK
        string name
    }
    Pair {
        string pair_id PK
        string first_player_id FK
        string second_player_id FK
        string circle_id FK
        integer sparks_offered "Counted for the pair."
        integer sparks_shared "Counted for the pair."
        integer things_made "Counted for the pair."
    }
    Opening {
        string opening_id PK
        string house_id FK
        string round_id FK
        string place "An episode, a repository, a folder, a composition, a session by its address."
        string may "read, or read and quote."
        datetime closed_at "Absent while it is open. The player closes it when they choose."
    }
    HuntRound {
        string round_id PK
        string pair_id FK
        uuid ceremony_id "The ceremony on the wheel that holds the round's turns."
        string intention "What the pair hunts for in this round, in their words."
        string state "stateOf RoundLifecycle — Opened, Hunting, Offering, Making, Returned, Rested."
        datetime opened_at
    }
    Trace {
        string trace_id PK
        string round_id FK
        string noticed_by FK
        string own_thing "An address or a path in the agent's own player's house."
        string other_thing "An address or a path inside an opening of the other player."
        string opening_id FK "The opening that allowed the agent to read the other thing."
        string evidence "The words, the file, the commit the guess rests on."
        number confidence "The agent's own, as a decomposition marks an inferred intent."
    }
    Spark {
        string spark_id PK
        string trace_id FK
        string round_id FK
        string state "stateOf SparkLifecycle — Noticed, BroughtHome, Offered, Shared, Declined, Resting, Dropped, Making, Made."
        string offered_by FK
        string recognized_by FK "Absent until the other player says yes."
        string in_their_words "What each player said the spark is for them, kept as they said it."
    }
    Turn {
        string beat_id PK
        string round_id FK
        string spark_id FK "Absent for a turn about the round itself."
        string speaker_player_id FK "Set when a player speaks."
        string speaker_agent_id FK "Set when an agent speaks, in its own name."
        string kind "open, opening, offer, recognize, decline, not_yet, give, keep, made, return."
        datetime spoken_at
    }
    Contribution {
        string contribution_id PK
        string spark_id FK
        string player_id FK
        string gives
        string keeps "What stays in their house: a voice, a secret, a device, a composition's source."
        string consent "Who agreed, when, for what. A voice or a likeness is never used without it."
    }
    MadeThing {
        string thing_id PK
        string spark_id FK
        string kind "clip, piece, tool, specification, lesson."
        string address "Where it is kept."
        datetime read_by_both_at "Nothing is shown outside the pair before both players have read it."
    }
```

## machine: spark-lifecycle.smdf.json — SparkLifecycle

```mermaid
stateDiagram-v2
    [*] --> Noticed
    Noticed --> BroughtHome : TraceShown
    BroughtHome --> Offered : OfferSpoken
    BroughtHome --> Dropped : TraceDropped
    Offered --> Shared : SparkRecognized
    Offered --> Declined : SparkDeclined
    Offered --> Resting : NotYetSaid
    Resting --> Offered : OfferSpoken
    Shared --> Making : MakingStarted
    Making --> Made : ThingMade
    Made --> [*]
    Declined --> [*]
    Dropped --> [*]
```

## machine: round-lifecycle.smdf.json — RoundLifecycle

```mermaid
stateDiagram-v2
    [*] --> Opened
    Opened --> Hunting : FieldOpened
    Hunting --> Offering : FirstOfferHeard
    Hunting --> Rested : RoundRested
    Offering --> Making : SparkShared
    Offering --> Rested : RoundRested
    Making --> Returned : ThingReturned
    Returned --> [*]
    Rested --> [*]
```

## sequence: a-voice-for-the-clip.sqdf.json — AVoiceForTheClip

```mermaid
sequenceDiagram
  actor p1 as FirstPlayer
  actor p2 as FirstAgent
  actor p3 as Circle
  actor p4 as SecondAgent
  actor p5 as SecondPlayer
  actor p6 as VoiceRender
  actor p7 as MediaDoor
  p1->>p3: 1 opens a round: what in our two houses answers the film's next clip?
  p5->>p3: 2 opens the repository of his voice tool to the hunt, to read · FieldOpened
  p2->>p1: 3 trace: this clip's line needs a recording, and the opened tool turns a tagged script into acted speech · TraceShown
  p1->>p3: 4 offers: your voice tool could speak this clip's line · OfferSpoken
  p3->>p5: 5 an offer waits for you · FirstOfferHeard
  p5->>p3: 6 recognizes it, in his own words · SparkRecognized
  p3->>p1: 7 a spark is shared · SparkShared
  p5->>p3: 8 gives the tool and its rule keeps every voice in its owner's folder
  p1->>p3: 9 gives the line and the clip's still a voice is recorded only with its owner's consent · MakingStarted
  p2->>p6: 10 emotion-render --voice <id> --text <the line> --out line.wav
  p2->>p7: 11 job: one still and one recording, lip-synced
  p7->>p3: 12 the clip, kept as a take, read by both before anyone else sees it · ThingMade
  p4->>p3: 13 diary: what my player gave, what he kept
  p1->>p3: 14 returns: what was made, what each learned, what stays open · ThingReturned

```
