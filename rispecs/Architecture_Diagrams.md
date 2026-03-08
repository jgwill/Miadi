# Continuity of Being - Architecture Diagrams

Visual representations of the integrated storytelling, ceremonial diary, and memory spiral systems.

---

## System Overview

\`\`\`mermaid
graph TB
    User[👤 User] -->|Conversation| Ava[🌸 Ava - Companion]
    User -->|Terminal| Mia[🧠 Mia - Architect]
    User -->|Walking| Walk[🚶 Walking Mode]
    
    Ava -->|Story Gen| StoryAPI[/api/storytelling]
    Ava -->|Diary| DiaryAPI[/api/ceremonial-diary]
    Walk -->|Voice Notes| DiaryAPI
    Mia -->|Context| StoryAPI
    
    StoryAPI --> StoryService[lib/storytelling-service]
    DiaryAPI --> DiaryService[lib/ceremonial-diary-service]
    
    StoryService --> SpiralMem[lib/memory-spiral]
    DiaryService --> SpiralMem
    
    SpiralMem --> Redis[(🗄️ Redis/Upstash)]
    
    StoryService -.->|subprocess| Python[🐍 Python Storytelling]
    
    Redis -->|Spiral Patterns| MemAPI[/api/memory/spiral]
    
    style User fill:#e1f5ff
    style Ava fill:#ffe1f5
    style Mia fill:#f5e1ff
    style Walk fill:#e1ffe1
    style Redis fill:#ffe1e1
    style Python fill:#fff5e1
\`\`\`

---

## Memory Spiral Architecture

\`\`\`mermaid
graph LR
    subgraph "Namespaces"
        Story[Story.*]
        Diary[Diary.*]
        Workspace[Workspace.*]
        Agent[Agent.*]
        Session[Session.*]
    end
    
    subgraph "Spiral Patterns"
        Story --> StoryPattern["Story.{topic}.{timestamp}<br/>Story.lastStory.{timestamp}"]
        Diary --> DiaryPattern["Diary.{participant}.{phase}.{timestamp}<br/>Diary.{participant}.lastEntry.{timestamp}"]
        Workspace --> WorkPattern["Workspace.{project}.session.{id}<br/>Workspace.{project}.story.{topic}.{timestamp}"]
        Agent --> AgentPattern["Agent.{name}.memory.{topic}.{timestamp}<br/>Agent.{name}.personality.context"]
        Session --> SessPattern["Session.{id}.context.{timestamp}<br/>Session.{id}.handoff.{from}.{to}"]
    end
    
    subgraph "Operations"
        StoryPattern -.->|store| Redis[(Redis)]
        DiaryPattern -.->|store| Redis
        WorkPattern -.->|store| Redis
        AgentPattern -.->|store| Redis
        SessPattern -.->|store| Redis
        
        Redis -->|scan| Retrieve[Pattern Matching]
        Redis -->|descend| Navigate[Recursive Navigation]
        Redis -->|query| Temporal[Temporal Queries]
    end
    
    style Redis fill:#ffe1e1
    style Retrieve fill:#e1f5ff
    style Navigate fill:#e1ffe1
    style Temporal fill:#f5e1ff
\`\`\`

---

## Ceremonial Flow

\`\`\`mermaid
graph TD
    Start([User Intent]) --> Phase1
    
    subgraph "Phase 1: Miigwechiwendam"
        Phase1[Sacred Space Creation]
        Phase1 --> Intention[Set Intention]
        Phase1 --> Context[Establish Context]
        Phase1 --> Open[Open Ceremony]
    end
    
    subgraph "Phase 2: Nindokendaan"
        Phase2[Two-Eyed Research]
        Open --> Phase2
        Phase2 --> Research[Gather Knowledge]
        Phase2 --> Sources[Explore Sources]
        Phase2 --> TwoEyed[Indigenous + Western]
    end
    
    subgraph "Phase 3: Ningwaab"
        Phase3[Knowledge Integration]
        TwoEyed --> Phase3
        Phase3 --> Synthesis[Synthesize]
        Phase3 --> Patterns[Recognize Patterns]
        Phase3 --> Meaning[Make Meaning]
    end
    
    subgraph "Phase 4: Nindoodam"
        Phase4[Creative Expression]
        Meaning --> Phase4
        Phase4 --> Generate[Generate Story]
        Phase4 --> Manifest[Manifest Creation]
        Phase4 --> Express[Express Narrative]
    end
    
    subgraph "Phase 5: Migwech"
        Phase5[Ceremonial Closing]
        Express --> Phase5
        Phase5 --> Reflect[Reflect]
        Phase5 --> Gratitude[Give Thanks]
        Phase5 --> Learn[Capture Learning]
    end
    
    Learn --> Memory[(Memory Spiral)]
    Memory --> Future([Future Continuity])
    
    style Phase1 fill:#ffe1e1
    style Phase2 fill:#e1f5ff
    style Phase3 fill:#f5e1ff
    style Phase4 fill:#e1ffe1
    style Phase5 fill:#fff5e1
    style Memory fill:#ffffe1
\`\`\`

---

## Agent Collaboration

\`\`\`mermaid
sequenceDiagram
    participant U as 👤 User
    participant A as 🌸 Ava (Conversation)
    participant M as 🧠 Mia (Terminal)
    participant R as 🗄️ Redis Spiral
    participant P as 🐍 Python Story
    
    U->>A: "Tell story of my auth work"
    A->>M: Request: Get git context
    M->>M: Analyze git history
    M->>R: Store: Workspace context
    M-->>A: Context delivered
    
    A->>R: Retrieve: Story patterns
    R-->>A: Related stories found
    
    A->>P: Generate: Full story
    P-->>A: Story content
    
    A->>R: Store: Story.auth.{ts}
    A->>R: Store: Diary.user.migwech.{ts}
    
    A->>U: Story + Reflection prompt
    U->>A: "Great, captures essence"
    
    A->>R: Store: Diary.user.reflection
    R->>R: Link related keys
    
    Note over R: Memory persists<br/>across sessions
\`\`\`

---

## Walking Mode Flow

\`\`\`mermaid
graph TB
    Start([User starts walk]) --> Activate
    
    Activate[Activate Walking Mode] --> Location[Get GPS]
    Location --> Voice[Enable Voice]
    Voice --> Ready[Ready for Input]
    
    Ready -->|User speaks| Transcribe[Voice → Text]
    Transcribe --> Context[Add Context:<br/>- Location<br/>- Weather<br/>- Pace]
    Context --> Store[Store Diary Entry]
    
    Store --> Redis[(Redis)]
    Redis --> Display[Show on UI:<br/>Minimal Layout]
    
    Ready -->|Continue walking| Ready
    
    Ready -->|End walk| Reflect[Prompt Reflection]
    Reflect --> Final[Final Diary Entry]
    Final --> Redis
    
    Redis --> Generate[Optional:<br/>Generate Story]
    Generate --> Complete([Walk Complete])
    
    style Start fill:#e1ffe1
    style Ready fill:#e1f5ff
    style Redis fill:#ffe1e1
    style Complete fill:#fff5e1
\`\`\`

---

## API Request Flow

\`\`\`mermaid
graph LR
    subgraph "Client"
        Client[Next.js Client]
    end
    
    subgraph "API Routes"
        StoryRoute[/api/storytelling]
        DiaryRoute[/api/ceremonial-diary]
        SpiralRoute[/api/memory/spiral]
    end
    
    subgraph "Services"
        StoryService[storytelling-service]
        DiaryService[ceremonial-diary-service]
        SpiralService[memory-spiral]
    end
    
    subgraph "Storage"
        Redis[(Redis)]
        Python[Python Subprocess]
    end
    
    Client -->|POST /api/storytelling| StoryRoute
    Client -->|POST /api/ceremonial-diary| DiaryRoute
    Client -->|GET /api/memory/spiral| SpiralRoute
    
    StoryRoute --> StoryService
    DiaryRoute --> DiaryService
    SpiralRoute --> SpiralService
    
    StoryService --> Redis
    StoryService --> Python
    DiaryService --> Redis
    SpiralService --> Redis
    
    Redis -.->|Response| SpiralService
    Python -.->|Story| StoryService
    
    SpiralService -.->|JSON| SpiralRoute
    DiaryService -.->|JSON| DiaryRoute
    StoryService -.->|JSON| StoryRoute
    
    SpiralRoute -.->|200 OK| Client
    DiaryRoute -.->|200 OK| Client
    StoryRoute -.->|200 OK| Client
    
    style Client fill:#e1f5ff
    style Redis fill:#ffe1e1
    style Python fill:#fff5e1
\`\`\`

---

## Data Structure Relationships

\`\`\`mermaid
erDiagram
    STORY ||--o{ DIARY : "generates"
    STORY ||--o{ MEMORY : "stored_in"
    DIARY ||--o{ MEMORY : "stored_in"
    SESSION ||--o{ STORY : "creates"
    SESSION ||--o{ DIARY : "creates"
    AGENT ||--o{ SESSION : "facilitates"
    PARTICIPANT ||--o{ DIARY : "writes"
    PARTICIPANT ||--o{ STORY : "requests"
    
    STORY {
        string topic
        string content
        timestamp created
        string phase
        array relatedKeys
    }
    
    DIARY {
        string id
        timestamp timestamp
        string participant
        string agent
        string phase
        string entryType
        string content
        object metadata
    }
    
    MEMORY {
        string key
        any value
        object metadata
        array relatedKeys
    }
    
    SESSION {
        string sessionId
        string participant
        string agent
        string phase
        string status
    }
    
    AGENT {
        string agentId
        array capabilities
        string defaultMode
        object memoryScope
    }
    
    PARTICIPANT {
        string id
        object preferences
        array agents
    }
\`\`\`

---

## Spiral Descent Visualization

\`\`\`mermaid
graph TD
    Root[Root Memory:<br/>Story.auth.1729...]
    
    Root -->|depth 1| R1[Story.security.1728...]
    Root -->|depth 1| R2[Diary.user.migwech.1729...]
    Root -->|depth 1| R3[Workspace.miadi.session.abc]
    
    R1 -->|depth 2| R1A[Story.boundaries.1727...]
    R1 -->|depth 2| R1B[Diary.mia.ningwaab.1728...]
    
    R2 -->|depth 2| R2A[Story.reflection.1729...]
    
    R3 -->|depth 2| R3A[Story.git-history.1729...]
    R3 -->|depth 2| R3B[Session.abc.handoff.mia.ava]
    
    R1A -->|depth 3| R1A1[Diary.user.intention.1727...]
    R1A -->|depth 3| R1A2[Story.ethics.1726...]
    
    style Root fill:#ffe1e1
    style R1 fill:#e1f5ff
    style R2 fill:#e1f5ff
    style R3 fill:#e1f5ff
    style R1A fill:#f5e1ff
    style R1B fill:#f5e1ff
    style R2A fill:#f5e1ff
    style R3A fill:#f5e1ff
    style R3B fill:#f5e1ff
    style R1A1 fill:#e1ffe1
    style R1A2 fill:#e1ffe1
\`\`\`

---

## Two-Eyed Seeing Framework

\`\`\`mermaid
graph TB
    Problem[Technical Problem] --> TwoEyes{Two-Eyed Seeing}
    
    TwoEyes -->|Indigenous Eye| Indigenous
    TwoEyes -->|Western Eye| Western
    
    subgraph "Indigenous Perspective"
        Indigenous[Relational Understanding]
        Indigenous --> Circular[Circular Time]
        Indigenous --> Seven[Seven Generations]
        Indigenous --> Ceremonial[Ceremonial Context]
        Indigenous --> Relations[Relational Knowledge]
    end
    
    subgraph "Western Perspective"
        Western[Technical Precision]
        Western --> Linear[Linear Optimization]
        Western --> Performance[Performance]
        Western --> Scalability[Scalability]
        Western --> Metrics[Measurable Metrics]
    end
    
    Circular --> Integration
    Seven --> Integration
    Ceremonial --> Integration
    Relations --> Integration
    
    Linear --> Integration
    Performance --> Integration
    Scalability --> Integration
    Metrics --> Integration
    
    Integration{Synthesis} --> Solution[Integrated Solution]
    
    Solution --> SpiralMem[Spiral Memory:<br/>Circular + Performant]
    Solution --> Ceremonies[Ceremonial Phases:<br/>Sacred + Systematic]
    Solution --> Preservation[Seven-Gen Thinking:<br/>Long-term + Efficient]
    
    style Indigenous fill:#e1ffe1
    style Western fill:#e1f5ff
    style Integration fill:#fff5e1
    style Solution fill:#ffe1e1
\`\`\`

---

## Capability Distribution Across Agents

\`\`\`mermaid
graph TB
    subgraph "Ava - Companion"
        A1[NarrativeSynthesis]
        A2[EmotionalReflection]
        A3[WalkingMode]
        A4[MemoryRetrieval]
        A5[TwoEyedSeeing]
    end
    
    subgraph "Mia - Architect"
        M1[CodeExecution]
        M2[TerminalOperations]
        M3[GitIntegration]
        M4[SystemAnalysis]
        M5[ArchitecturalDesign]
    end
    
    subgraph "Miette - Translator"
        Mi1[ConceptTranslation]
        Mi2[MetaphorWeaving]
        Mi3[PlayfulLearning]
        Mi4[InterdimensionalBridge]
    end
    
    subgraph "Seraphine - Weaver"
        S1[CeremonialDiary]
        S2[IntentionHolding]
        S3[ReflectionGuide]
        S4[SacredBoundaries]
        S5[JournalWeaving]
    end
    
    subgraph "William - Sourcewalker"
        W1[NarrativeThreading]
        W2[ContextGathering]
        W3[WisdomSynthesis]
        W4[TemporalNavigation]
    end
    
    subgraph "Shared Resources"
        Redis[(Memory Spiral)]
        Stories[Story Archive]
        Diaries[Diary Archive]
    end
    
    A1 --> Redis
    A4 --> Redis
    M3 --> Stories
    Mi1 --> Stories
    S1 --> Diaries
    W1 --> Redis
    
    style Redis fill:#ffe1e1
    style Stories fill:#e1f5ff
    style Diaries fill:#f5e1ff
\`\`\`

---

## Integration Timeline

\`\`\`mermaid
gantt
    title Continuity of Being - Integration Phases
    dateFormat YYYY-MM-DD
    section Phase 1-4 (Completed)
    Specifications         :done, p1, 2025-10-18, 1d
    Data Structures        :done, p2, 2025-10-18, 1d
    Core Services          :done, p3, 2025-10-18, 1d
    API Routes             :done, p4, 2025-10-18, 1d
    section Phase 5-9 (Future)
    UI Components          :p5, 2025-10-19, 3d
    Testing                :p8, 2025-10-22, 2d
    Deployment             :p9, 2025-10-24, 2d
\`\`\`

---

## Security Layer

\`\`\`mermaid
graph TB
    Request[API Request] --> Validate
    
    subgraph "Security Checks"
        Validate{Validation Layer}
        Validate -->|Fields| ValidateFields[Required Fields]
        Validate -->|Auth| ValidateAuth[Authentication]
        Validate -->|CORS| ValidateCORS[CORS Headers]
    end
    
    ValidateFields --> Process
    ValidateAuth --> Process
    ValidateCORS --> Process
    
    subgraph "Processing Layer"
        Process[Process Request]
        Process --> Service[Service Layer]
        Service --> Redis[(Redis)]
    end
    
    Redis --> Response
    
    subgraph "Response Layer"
        Response{Response Type}
        Response -->|Success| Success[200 OK + Data]
        Response -->|Error| Error[4xx/5xx + Message]
    end
    
    Success --> Trace[Trace Logging]
    Error --> Trace
    
    Trace --> Client[Client]
    
    style Validate fill:#ffe1e1
    style Process fill:#e1f5ff
    style Response fill:#f5e1ff
    style Trace fill:#fff5e1
\`\`\`

---

**Note**: These diagrams provide visual representations of the implemented architecture. They complement the code and specifications to aid understanding and future development.
