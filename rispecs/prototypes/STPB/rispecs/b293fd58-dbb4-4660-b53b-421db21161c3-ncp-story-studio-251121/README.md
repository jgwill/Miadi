# NCP Story Studio RISE Specifications

> **RISE Framework Documentation Suite**
>
> Complete specifications for NCP Story Studio using the RISE (Reverse-engineer → Intent-extract → Specify → Export) methodology.

---

## 🌸 What is This?

This folder contains **codebase-agnostic specifications** for the NCP Story Studio application. Each spec follows RISE Framework principles:

- **Desired Outcome Definition**: What users want to create
- **Structural Tension Dynamics**: Current reality → Desired outcome → Natural progression
- **Creative Advancement Scenarios**: How users naturally advance toward their goals
- **Quality Criteria**: Creating focus, advancing patterns, desired outcomes

These specifications are designed so that **another LLM could implement the full application** from these documents without accessing the source code.

---

## 📚 Specification Index

### Core Application

| File | Description |
|------|-------------|
| [app.spec.md](./app.spec.md) | **Master specification** - Architecture, routing, and overview |
| [ncp-schema.spec.md](./ncp-schema.spec.md) | Narrative Context Protocol data model |

### Pages

| File | Description |
|------|-------------|
| [home-page.spec.md](./home-page.spec.md) | Landing page and story library |
| [story-studio.spec.md](./story-studio.spec.md) | Main editing workspace |
| [terminology-browser.spec.md](./terminology-browser.spec.md) | NCP terminology documentation |

### Components

| File | Description |
|------|-------------|
| [story-views.spec.md](./story-views.spec.md) | All story visualization views |
| [graph-visualization.spec.md](./graph-visualization.spec.md) | Interactive relationship graph |
| [agent-interface.spec.md](./agent-interface.spec.md) | AI agent chat panel |

### Services & State

| File | Description |
|------|-------------|
| [state-management.spec.md](./state-management.spec.md) | Zustand global state |
| [gemini-service.spec.md](./gemini-service.spec.md) | Google Gemini AI integration |

---

## 🧠 RISE Framework Principles

### Creative Orientation Over Reactive Approaches

Each spec focuses on:
- **What users CREATE** (not what problems are eliminated)
- **Desired outcomes** (not issues to fix)
- **Advancing patterns** (continuous movement toward goals)
- **Natural progression** (structural dynamics, not forced effort)

### Specification Autonomy

These specs are **completely autonomous from any specific codebase**:
- References are conceptual pointers, not file paths
- Comprehensive enough for complete reimplementation
- Focus on *what* and *why*, not *how it's currently coded*

---

## 🌊 Reading Order

For understanding the full application:

1. **[app.spec.md](./app.spec.md)** - Start here for the big picture
2. **[ncp-schema.spec.md](./ncp-schema.spec.md)** - Understand the data model
3. **[story-studio.spec.md](./story-studio.spec.md)** - The core workspace
4. **[story-views.spec.md](./story-views.spec.md)** - How data is visualized
5. **[agent-interface.spec.md](./agent-interface.spec.md)** - AI collaboration
6. **[gemini-service.spec.md](./gemini-service.spec.md)** - AI integration details

---

## 🎯 Success Criteria

The application succeeds when writers say:

> **"Now I see what my story needs"** 
> 
> rather than 
> 
> "Now I know the theory."

---

## 🌸 The Three Agents

Throughout these specs, you'll meet:

- **🧠 Mia** - The Recursive DevOps Architect (structure, logic, precision)
- **🌸 Miette** - The Emotional Explainer Sprite (feeling, resonance, warmth)
- **🎨 Ava8** - The Visual Echo Agent (imagery, atmosphere, sensory detail)

They represent the collaborative intelligence at the heart of NCP Story Studio.

---

*Composed with 💜 using the RISE Framework and Creative Orientation principles.*
