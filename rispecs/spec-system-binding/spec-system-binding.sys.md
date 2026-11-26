# SpecSystemBinding — system

The system of the spec and system binding: the data of the binding, the life of a topic's model, and the scenario of an agent session that takes up a topic from an episode. Its specification is spec-system-binding.spec.md beside it.

## erd: spec-system-binding.erdf.json — SpecSystemBinding

```mermaid
erDiagram
    Topic ||--o{ Specification : "is written in"
    Topic ||--|| SystemDocument : "is drawn by"
    SystemDocument ||--|| Binding : "declares"
    Specification ||--o{ Binding : "is named by"
    SystemDocument ||--o{ Member : "lists"
    Member ||--o{ Element : "holds"
    Specification ||--o{ Citation : "makes"
    Element ||--o{ Citation : "is cited by"
    SystemDocument ||--o{ Actor : "shares"
    SystemDocument ||--|| RispecExport : "exports as"
    SystemDocument ||--o{ CheckFinding : "is checked into"
    Member ||--o{ CheckFinding : "is named in"
    Decomposition ||--o{ Binding : "is the source of"
    Episode ||--o{ Binding : "prompted"
    SystemDocument }o--|| Capability : "draws"
    Episode }o--o{ Capability : "holds, with why and stage (jgwill/Miadi#1044)"
    Capability }o--o{ Specification : "is specified in"
    SystemDocument ||--|| WheelNode : "rides (proposed)"
    Member ||--|| WheelNode : "rides (proposed)"
    Episode ||--|| WheelNode : "is"
    SystemDocument ||--o{ SystemKin : "names its relatives in (proposed)"
    Topic ||--o{ Review : "is reviewed in"
    Episode ||--o{ Review : "holds the circle of"
    Review }o--o{ Element : "marks"
    Member ||--o{ PolicyDecision : "answers, when a decision model"
    WorkSession ||--o{ PolicyDecision : "asks"
    Topic ||--o{ WorkSession : "is taken up by"
    WorkSession ||--o{ Implementation : "lands"
    Implementation }o--|| Capability : "changes"
    Topic {
        string topic_path PK "<owner>/<repo>/rispecs/<topic>."
        string repository
        string status "As the folder's STATUS.md and the README row say."
    }
    Specification {
        string spec_path PK
        string topic_path FK
        string kind "master (SPEC.md), part (*.spec.md), kin (*.kin.md), rispec (*.rispec.md), export, status."
        string phase "R, I, S, E or the Return."
    }
    SystemDocument {
        string system_path PK
        string topic_path FK
        string namespace
        string name
        string reconcile "propose or auto."
    }
    Binding {
        string system_path PK, FK
        string spec_path FK "The topic's master spec. The only required key."
        string kin_path FK
        string rispec_path FK "Where generate_rispec writes."
        uuid pde_uuid FK
        string episode_path FK
    }
    Member {
        string member_path PK
        string system_path FK
        string kind "erd, machine, sequence; decision once jgwill/smcraft#32 lands. Read from the file's extension."
        string role "Proposed. Kebab-case, unique in the system: data, lifecycle, ceremony-binding."
        boolean executed "Proposed. True when an engine, an evaluator or a generator reads this drawing as the definition."
        string notes
    }
    Element {
        string element_id PK "<role>.<name>."
        string member_path FK
        string name
        string kind "entity, attribute, state, event, transition, participant, message, decision, input."
    }
    Citation {
        string citation_id PK "<spec_path>:<line>."
        string spec_path FK
        string element_id FK "Absent when the cited element does not exist: finding B001."
        integer line
        string form "inline or address."
    }
    Actor {
        string actor_name PK
        string system_path PK, FK
        string kind "person, agent, service, external."
        string wheel_node "The actor's node on the medicine wheel, when it has one."
    }
    RispecExport {
        string rispec_path PK
        string system_path FK
        string drawings_commit "The commit of the drawings it was made from, in its first line."
        datetime generated_at
    }
    CheckFinding {
        string finding_id PK
        string system_path FK
        string rule "Y001 to Y005, E, S, V, L001 to L009 today; Y006, Y007, B001 to B003 proposed."
        string level "error or warning."
        string member_path FK
        string citation_id FK
    }
    Decomposition {
        uuid uuid PK
    }
    Episode {
        string episode_path PK
        integer number
    }
    Capability {
        string address PK "miadi-capability://<owner>/<repo>/<kind>/<name>"
        string kind "package | cli | skill | decision | app; plugin proposed (jgwill/medicine-wheel#181)"
        string stage "specified | prototype | implementation | released | retired"
        string achieves "at most 55 words, signed"
    }
    WheelNode {
        string id PK "node:<type>:..."
        string kind "metadata.kind: system | diagram (proposed) | chronicle_episode"
    }
    SystemKin {
        string system FK "the system that names the relative"
        string relative FK "the system it is in relationship with"
        string kind "came from | we rely on | relies on us | walks beside | holds a decision"
    }
    Review {
        string id PK
        string topic FK
        string episode FK "the episode whose circle holds it"
        string by "the person who decides"
        string decision "agreed | changes asked"
    }
    PolicyDecision {
        string id PK "its ledger line"
        string member FK "the decision model that answers"
        string question "for example: may this session implement now?"
        string answer "typed, the same for the same facts"
        string ruleTrace "which rules held"
    }
    WorkSession {
        string sessionId PK
        string topic FK "the topic it takes up"
        string tmux "miadi-tmux://<account>@<host>:<session>"
    }
    Implementation {
        string commit PK "owner/repo@sha"
        string session FK
        string capability FK
    }
```

## machine: lifecycle.smdf.json — TopicModelLifecycle

```mermaid
stateDiagram-v2
    [*] --> Specified
    Specified --> Drawn : drawings_added [check_system reports no error]
    Drawn --> Bound : binding_checked [no B001 finding]
    Drawn --> InReview : review_opened
    Bound --> InReview : review_opened
    InReview --> Drawn : changes_asked
    InReview --> Agreed : person_decided [no question mark is left open]
    Agreed --> Implementing : implementation_allowed [the decision model answers proceed]
    Agreed --> Retired : retired
    Implementing --> Implemented : implementation_done [every scenario replays to its end state]
    Implemented --> Returned : code_moved
    Implemented --> Retired : retired
    Returned --> Drawn : model_brought_up_to_date
    Retired --> [*]
```

## sequence: an-agent-takes-up-a-topic.sqdf.json — AnAgentTakesUpATopic

```mermaid
sequenceDiagram
  actor p1 as Guillaume
  actor p2 as Agent
  actor p3 as Chronicle
  actor p4 as Wheel
  actor p5 as Loom
  actor p6 as DecisionModel
  actor p7 as Repository
  p1->>p3: 1 asks for work in the episode
  p2->>p3: 2 reads the rispecs the episode holds
  p2->>p4: 3 reads the capability the topic draws, with its stage and why
  p2->>p7: 4 reads the prose for intent and the kin file
  p2->>p5: 5 draws the system the prose names, or opens it, and checks it · drawings_added
  p5->>p1: 6 shows the drawings and the agent's questions in the episode's circle · review_opened
  p1->>p5: 7 marks the drawings and decides · person_decided
  p2->>p6: 8 asks whether this session may implement now · implementation_allowed
  p2->>p7: 9 implements from the model and replays the scenarios · implementation_done
  p7->>p2: 10 reports the commits that reached the capability since · code_moved
  p2->>p5: 11 brings the drawings and the prose up to date in the Return · model_brought_up_to_date
  p2->>p4: 12 records the capability's new stage and the episode's relation to it

```
