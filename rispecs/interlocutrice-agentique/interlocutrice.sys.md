# interlocutrice — system

The interlocutrice agent type: the records she handles for a person (her_records), how her watch on a thread moves (WatchLifecycle), and two scenarios: a mission completes, and a conversation about a drawing. Her relations with other agents are Episode 580's system (miadi-chronicle://580, diagrams/agent-relations.sysdf.json), which this system cites and does not redraw.

## erd: her_records.erdf.json — her_records

```mermaid
erDiagram
    Agent ||--o{ Seat : "sits in"
    Seat ||--o{ Thread : "is the place of work of"
    Episode ||--o{ Thread : "holds"
    Thread ||--o{ Watch : "is followed through"
    Person ||--o{ Watch : "is served by"
    Agent ||--o{ Watch : "keeps"
    Watch ||--o{ Summary : "is read into"
    Watch ||--o{ Commitment : "lifts"
    Watch ||--o{ CompletionNotice : "hears"
    CompletionNotice ||--o{ ReturnPoint : "points to"
    Person ||--o{ ReturnPoint : "decides, on their own page"
    Watch ||--o{ ConsentAsk : "asks before reading or crossing"
    Person ||--o{ ConsentAsk : "is asked"
    ConsentAsk ||--|| ConsentRecord : "becomes, once its keeper records it"
    Person ||--o{ ConsentRecord : "gives or records"
    ConsentRecord ||--o{ Route : "lets cross"
    Episode ||--o{ Route : "receives"
    Person ||--o{ StandingWord : "said"
    StandingWord ||--o{ Act : "covers"
    Agent ||--o{ Act : "answers for"
    Person ||--o{ Act : "is the person of"
    Drawing ||--o{ Remark : "is spoken about in"
    Watch ||--o{ Remark : "keeps"
    Remark ||--o{ Proposal : "may become"
    Proposal ||--|| ReturnPoint : "is ruled at"
    Drawing ||--o{ Proposal : "would be changed by"
    Person {
        string id PK
        string name
    }
    Agent {
        string id PK
        string name
    }
    Seat {
        string id PK
        string agent_id FK
        string session
        string tmux
        string team
    }
    Episode {
        string id PK
        int number
    }
    Thread {
        string id PK
        text concern
        text wanted_result
        string state
        string kept_by
        string seat_id FK
        string episode_id FK
    }
    Watch {
        string id PK
        string thread_id FK
        string for_person_id FK
        string kept_by_agent_id FK
        string consent_level
        string source "capture (the interpreter) or witness (a witness seat's chart)"
        string state "stateOf WatchLifecycle"
    }
    Summary {
        string id PK
        string watch_id FK
        datetime at
        text doing
        text left_out
        text for_the_person
    }
    Commitment {
        string id PK
        string watch_id FK
        text text
        string source
        datetime due
        string state
    }
    CompletionNotice {
        string id PK
        string watch_id FK
        text said_by_agent
        string verified
        string decision
    }
    ReturnPoint {
        string id PK
        text question
        string decide_at
        string for_profile
        string decided_by_person_id FK
        string notice_id FK
    }
    ConsentAsk {
        string id PK
        string watch_id FK
        string concerned_person_id FK
        string element
        string to_space
        text purpose
        string state
    }
    ConsentRecord {
        string id PK
        string ask_id FK
        string given_by_person_id FK
        string recorded_by_person_id FK
        string state
    }
    Route {
        string id PK
        string item
        string purpose
        string kind
        string to
        string episode_id FK
        string consent_record_id FK
    }
    StandingWord {
        string id PK
        string person_id FK
        text words
        string state
    }
    Act {
        string id PK
        string agent_id FK
        string op
        string for_person_id FK
        string delegation
        string standing_word_id FK
        string result
    }
    Drawing {
        string id PK
        string file
        string kind "data, behaviour, usage or decision"
    }
    Remark {
        string id PK
        string watch_id FK
        string drawing_id FK
        string element
        string speaker
        string kind "observation, question or proposal"
        text words
    }
    Proposal {
        string id PK
        string source
        string defines "workflow, entities, interaction or other"
        string remark_id FK
        string return_point_id FK
        string state "proposed, ruled, folded or set_aside"
    }
```

## machine: watch_lifecycle.smdf.json — WatchLifecycle

```mermaid
stateDiagram-v2
    [*] --> New
    New --> Following : FollowAsked [consent.state == 'given']
    New --> Asking : FollowAsked [consent.state != 'given']
    Asking --> Following : ConsentRecorded
    Asking --> Ended : ConsentDeclined
    Following --> Paused : PauseAsked
    Following --> Held : ConsentFoundWithdrawn
    Following --> Ended : EndAsked
    Following --> Ended : ThreadClosedByKeeper
    Paused --> Following : ResumeAsked
    Paused --> Held : ConsentFoundWithdrawn
    Paused --> Ended : EndAsked
    Held --> Following : ConsentRecorded
    Held --> Ended : EndAsked
    Ended --> [*]
```

## sequence: mission_completes.sqdf.json — mission_completes

```mermaid
sequenceDiagram
  actor p1 as Seat
  actor p2 as Connector
  actor p3 as Ledger
  actor p4 as Interlocutrice
  actor p5 as Interpreter
  actor p6 as Guillaume
  p1->>p2: 1 propose_session_completion, with its result
  p3->>p4: 2 assistant.stop for the seat, in her inbox
  p4->>p2: 3 mission_status
  p2-->>p4: 4 the completion request, awaiting approval
  p4->>p5: 5 digest: which commits are on origin
  p5-->>p4: 6 what is verified, what is only said
  p4->>p6: 7 the completion notice, by mail from her address, with the approval page
  p6->>p2: 8 approves, approves with changes, or sends back, on the page under his own sign-in
  p2-->>p4: 9 his decision, read into the notice

```

## sequence: conversation_about_a_drawing.sqdf.json — conversation_about_a_drawing

```mermaid
sequenceDiagram
  actor p1 as Guillaume
  actor p2 as Iggy
  actor p3 as Board
  actor p4 as Interlocutrice
  actor p5 as Mia
  p1->>p3: 1 marks Watch: a record I saw today is missing
  p2->>p3: 2 a remark on the same element, in her own name
  p3->>p4: 3 the marks and remarks, with their elements and speakers
  p5->>p3: 4 answers by walking the drawing, step by step
  p4->>p1: 5 a proposal: the change as elements added, with the screenwalk's moment, and where to rule
  p1-->>p4: 6 kept, with one change, in his words
  p4->>p3: 7 the ruled change: drawing and prose together, the system checked again
  p4->>p2: 8 what was ruled and what changed
  p4->>p5: 9 what was ruled and what changed

```
