# Ceremony types

> Part of `SPEC.md`. Rules G3, G4, G7 and G9. Ava's deliverable L3 (layer 3). Statuses are read as `README.md` says.

## Desired outcome

A ceremony says what kind of gathering it is by its type. The type tells an agent that enters what the ceremony is for, who accompanies, who witnesses, and how a session from elsewhere comes in.

## Rules of a type

Y stands for type.

- **Y1, resolved.** A ceremony type is abstract. It is met only through its ceremonies.
- **Y2, resolved.** The types are a list that grows. The fourth is expected from Jerry, through Sugi.
- **Y3, resolved.** What the orchestration kit calls teams are ceremony types (Guillaume and Jerry, 2026-12-02). The mapping between teams and types belongs to the kit (jgwill/miadi-orchestration-kit#170).
- **Y4, given.** The rules of entry come from the place of birth (G3, G4, and `01-birth-and-threshold.spec.md`).
- **Y5, proposed.** A session enters whole only between two open ceremonies. Toward a ceremony where witnesses are restricted, the entry is also a branch (Q19 in `STATUS.md`).
- **Y6, proposed.** A type's file cannot open what the hearth closes (`02-agent-at-the-root.spec.md`, "Rules between layers").
- **Y7, resolved.** The standing intentions of a ceremony belong to the ceremony, not to its type. They are kept on the ceremony's record.

RS1 of jgwill/Miadi#1124 puts the type on the session, as a team with a launch alias. The mails put it on the ceremony. That decision stays with the Episode 583 circle.

## The template

Ava's keys are French. The drawing names them in English (`CeremonyType` in `ceremony-threshold.erdf.json`), and both are given here.

| field in the drawing | Ava's key (L3) | holds |
|---|---|---|
| `name` | `type`, `nom` | a stable identifier, with its French and English names |
| `purpose` | `propos` | what a ceremony of this type is for |
| `companion` | `compagnon` | who accompanies |
| `companion_capability` | `capacite_du_compagnon` | what the companion knows how to do |
| `tools_and_configurations` | `outils_et_configurations` | sessions, tools, teams of the kit |
| `entry_protocol` | `protocole_d_entree` | how one enters |
| `witnesses` | `temoins` | `open` or `restricted` |
| `sharing_rules` | `regles_de_partage` | what can leave, and how |
| `entry_from_elsewhere` | `entree_d_une_session_d_ailleurs` | `whole_possible` or `always_branch` |
| `agent_at_the_root` | `agent_a_la_racine` | `discreet_witness` or `companion` |
| `signals` | `signaux` | word, tone, decision. Each is turned on by the person's preference (`04-use-preference.spec.md`) |

## The three named types

| | Create | Build | Going within |
|---|---|---|---|
| purpose | make music, write stories, film (resolved) | develop, innovate (resolved) | the territory, emotions, listening, healing, the journal. What is said there is not public (resolved) |
| companion | the musical and film companion, being built (proposed) | an engineer companion: Mia with Guillaume, Naira with Jerry (resolved) | the person's agent at the root. For Guillaume, Ava (proposed) |
| what the companion knows how to do | to write with the companion, when it has a form (waiting) | hold the structure. Develop, verify, deliver (proposed) | layer 2: accompany differentiation, keep contextual integrity at the threshold (resolved) |
| tools | what creating needs, listed by the factory. The near-silent drum and its sensors, in exploration (proposed) | the orchestration kit, the factory sessions, the repositories (proposed) | the person's journal. The Eight Feelings, when their page is in the factory (waiting) |
| entry protocol | to write (waiting) | a clear intention (proposed) | gratitude, then the intention. Never imposed (proposed) |
| witnesses | open to the people seated (proposed) | open to the people seated (proposed) | restricted: the person, their agent at the root, and those the person seats by name, such as an elder, a sponsor or a talking circle (resolved) |
| sharing | what the people seated agreed | what is done here serves the work. Nothing of the hearth enters without the threshold (resolved) | nothing leaves, except what the person approves at the threshold (resolved) |
| a session from elsewhere | whole, when it comes from an open ceremony (given, G3) | whole, when it comes from an open ceremony (given, G3) | always a branch (proposed, Y5) |
| the agent at the root | discreet witness (proposed) | discreet witness (given, G9) | companion |
| signals | word, tone, decision | word, tone, decision | decision. The person is already in the right place |

- **Y8, proposed.** Guillaume and Ava write the description of "going within". The column above is its first version, and Guillaume corrects it.
- **Y9, waiting.** The fourth type comes from Jerry. It is added to the list and changes nothing in the three others.

## The hearth is not one of the types

- **Y10, proposed.** The hearth takes the rules of witness of "going within", and its purpose is open. It is not a ceremony of that type, and it is not a type among the others (N13 in `STATUS.md`, and "The hearth" in `01-birth-and-threshold.spec.md`).
- **Y11, Mia.** With Y10 a hearth carries no ceremony type. Its rules of witness are then read from layer 2 of the agent at the root, and `Ceremony.ceremony_type` stays empty for it.

## The word "type"

- **Y12, Mia.** A ceremony on the wheel already has a `type` field, with other values: `smudging`, `talking_circle`, `spirit_feeding`, `opening`, `closing`. Ava's template uses the key `type` for create, build and going within. The drawing keeps the wheel's field and names the new one `ceremony_type`, until Guillaume and Ava name it (Q18 in `STATUS.md`).
