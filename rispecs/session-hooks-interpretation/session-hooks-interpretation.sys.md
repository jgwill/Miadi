# SessionHooksInterpretation — system

How a session's hooks are captured (claude/miadi-session-observability in jgwill/miadi-orchestration-kit), sent between seats (agent-talk), read (@miadi/hooks-interpreter in jgwill/Miadi) and kept (miadi-witness inventory-keeper), so a reader learns whose account a session ran under, which sessions it relates to, which episodes it worked in, and its true last reply and state.

## erd: session-hooks-interpretation.erdf.json — SessionHooksInterpretation

```mermaid
erDiagram
    Host ||--o{ Account : "has"
    Account ||--o{ TerminalSession : "owns"
    Account ||--o{ AgentSession : "runs"
    AgentSession ||--o{ SessionName : "is called"
    AgentSession ||--o{ BindingRecord : "is bound by"
    TerminalSession ||--o{ BindingRecord : "hosts the pane of"
    AgentSession ||--o{ SessionRelation : "acts in (from)"
    AgentSession ||--o{ SessionRelation : "is acted on in (to)"
    AgentSession ||--o{ EpisodeLink : "works in"
    Episode ||--o{ EpisodeLink : "is worked in by"
    AgentSession ||--o{ CaptureLedger : "is captured in"
    Account ||--o{ CaptureLedger : "owns the file of"
    AgentSession ||--o{ Reply : "says"
    AgentSession ||--o{ ToolRun : "opens"
    AgentSession ||--|| InventoryRecord : "is kept in"
    AgentSession ||--o{ InterpretedState : "is read as"
    Reply ||--o{ InterpretedState : "is the last reply of"
    Host {
        string host PK "The host name as the binding line writes it (eury)."
    }
    Account {
        string account_id PK "<user>@<host>, e.g. gmusic@eury."
        string user "The Unix user name."
        string host FK
    }
    TerminalSession {
        string address PK "miadi-tmux://<user>@<host>/<name>. Unique only with the account in it."
        string account_id FK
        string tmux_name
    }
    AgentSession {
        uuid session_id PK
        string agent "claude or codex."
        string account_id FK "Recorded at session start. Until then derived from transcript_path (/home/<user>/...) and marked as derived."
        string transcript_path
        string cwd
    }
    SessionName {
        uuid session_id PK, FK
        string name "t8-miette-fork1-f24e5523-to-fix1 (claude) or t8-miette-fork1-f24e5523-to-fix-phone-2611141423 (tmux), for one session."
        string kind "claude_name or tmux_name."
        datetime since
        datetime until
    }
    BindingRecord {
        string binding_id PK "Line offset in terminal_bindings.jsonl, or a hash of the line."
        uuid session_id FK
        string terminal_address FK
        string user "New field. Absent today: the binding line carries host but not the account (F1)."
        string event "session.start, session.end, session.rename."
        string source "startup, resume or fork. With argv --resume <id> --fork-session, a fork is already recorded here (F2)."
        json argv
        string declared_episode "episode.id with source declared. On eury it named Episode 103 for sessions that worked in 564, 576, 057 and 257 (F5)."
        datetime at
    }
    SessionRelation {
        string relation_id PK
        uuid from_session_id FK "The session that acts: the fork, the steering seat, the session handing over."
        uuid to_session_id FK
        string kind "forked_from, resumed_from, steered, handed_over_to."
        string known_by "recorded (binding argv/source), parsed (a seat-message prefix 'From <seat>, miadi-tmux://... (session <id>)'), inferred (a name such as fork1-<id8>)."
        string evidence_ref "The binding line, or the prompt seq that carries the steer."
        datetime at
    }
    Episode {
        int number PK
        string folder UK "<yyyy-mm-dd>-episode-<n>-<slug> under MIADI_CHRONICLE_ROOT."
    }
    EpisodeLink {
        uuid session_id PK, FK
        int episode_number PK, FK
        string known_by "cwd, mission, declared (MIADI_CHRONICLE_PROD_EPISODE), file_written, addressed_in_prompt, inventory."
        string evidence_ref
    }
    CaptureLedger {
        uuid session_id PK, FK
        string file PK "_claude_Stop.jsonl, _responses_progressive.jsonl, the transcript, a side ledger."
        bool stamped "Whether its records carry a producer timestamp. Claude Stop records do not."
        string owner_account_id FK
        string readable "read, absent, or not_readable_by:<user>. Today 'not readable' is printed as 'no transcript on this host' (F9)."
    }
    Reply {
        string reply_id PK
        uuid session_id FK
        string ledger "stop_hook or progressive."
        datetime at
        bool at_inferred
        bool closed_turn "True when a Stop record matches it. A progressive reply with no Stop is a turn that ended without one."
    }
    ToolRun {
        string tool_use_id PK
        uuid session_id FK
        string outcome "completed, failed, in_flight (opened after the newest reply), unresolved (opened before a later reply or stop and never closed)."
        datetime started_at
    }
    InventoryRecord {
        uuid session_id PK, FK
        string status
        datetime read_at
    }
    InterpretedState {
        uuid session_id PK, FK
        string state "stateOf SessionInterpretation — The state digest, join and search all print for the session."
        datetime last_activity_at "One value across commands. search printed 2026-11-23T14:49:42Z for f24e5523 while digest's window ended 2026-11-17T03:08:33Z (F10)."
        string last_reply_id FK
        int unresolved_tools
        datetime read_at
    }
```

## machine: session-interpretation.smdf.json — SessionInterpretation

```mermaid
stateDiagram-v2
    [*] --> AwaitingFirstPrompt
    AwaitingFirstPrompt --> Working : PromptSubmitted
    Working --> ToolInFlight : ToolOpened
    Working --> RestingAfterResponse : ReplyRecorded
    Working --> EndedMidTurn : SessionEnded
    ToolInFlight --> Working : ToolClosed
    ToolInFlight --> RestingAfterResponse : ReplyRecorded
    ToolInFlight --> EndedMidTurn : SessionEnded
    RestingAfterResponse --> Working : PromptSubmitted
    RestingAfterResponse --> Ended : SessionEnded
    EndedMidTurn --> RestingAfterResponse : SessionResumed
    Ended --> RestingAfterResponse : SessionResumed
```

## sequence: fork-steer-and-read.sqdf.json — ForkSteerAndRead

```mermaid
sequenceDiagram
  actor p1 as Guillaume
  actor p2 as MiaSeat
  actor p3 as AgentTalk
  actor p4 as ForkSeat
  actor p5 as ParentSeat
  actor p6 as Jerry
  actor p7 as BindingWriter
  actor p8 as BindingLine
  actor p9 as Interpreter
  actor p10 as InventoryKeeper
  p1->>p4: 1 claude --resume f24e5523 --fork-session -n t8-miette-fork1-f24e5523-to-fix1
  p4->>p7: 2 SessionStart hook, source fork
  p7->>p8: 3 append session.start with user gmusic, both names, forked_from f24e5523
  p1->>p4: 4 I forked this session to debug as part of T8 team, hold on for jerry · PromptSubmitted
  p2->>p3: 5 From Mia, miadi-tmux://mia@eury/miette (session f08783a7): do steer-t8-miette-261114.md
  p3->>p4: 6 deliver the steer as the next prompt
  opt optional
    p3->>p8: 7 record steered: f08783a7 to 3452b03e
  end
  p4->>p5: 8 hand over call ids, Quatre accords location, Q2 and Q4 call scripts
  p4-->>p1: 9 The fork is complete. One session answers for Jerry. · ReplyRecorded
  opt optional
    p5->>p6: 10 calls him: Q2 Shared Spark, label or album? then Q4
  end
  p4->>p7: 11 SessionEnd hook · SessionEnded
  p1->>p9: 12 join t8-miette-fork1-f24e5523-to-fix1
  p9->>p8: 13 find the session by any name, under any account on the host
  p9-->>p1: 14 miadi-tmux://gmusic@eury/… forked from f24e5523 steered by f08783a7 handed over to f24e5523 episodes 576, 564, 057 (from prompts) Ended transcript not readable by mia
  opt optional
    p9->>p10: 15 relations and account for the record
  end

```
