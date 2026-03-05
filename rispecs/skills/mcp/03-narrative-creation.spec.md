# Skill 3: Narrative Creation & Storytelling

> **RISE Framework Document** | Version 1.0
>
> This specification defines the skill for an LLM to use the Miadi platform's tools for generating creative narrative content, including text-based stories and audio performances.

---

## Desired Outcome Definition

### What This Enables an LLM to Create

An LLM with this skill can create **fully-formed narrative artifacts**. It learns to transform a simple topic or a collection of memories into a structured story, and then to further transform that story into an immersive audio experience. This is the core creative act of the platform.

### How an LLM Knows It Has Succeeded

- It can generate a coherent story from a prompt.
- It can initiate and close a formal storytelling session.
- It can transform a piece of text into an audio performance session.
- It can list and manage existing stories and performances.

### What Makes This Valuable

This skill moves the LLM from being a conversational partner to a **creative engine**. It can actively participate in the generation of the primary artifacts of the Miadi ecosystem: stories. This is a fundamental capability for any agent wanting to do more than just chat.

---

## Structural Tension Dynamics

### Current Reality
The LLM can hold a conversation and store facts. However, it lacks the ability to synthesize information into a larger, coherent creative work. It can talk *about* a story, but it cannot *create* one.

### Desired Outcome
The LLM can take a user's intent, a set of memories, or a simple topic and manifest it as a complete story or even an audio performance. It becomes a generative partner in the creative process.

### Natural Progression
The tension between unstructured ideas and a finished creative work is resolved through a clear, two-stage process:

**Textual Creation** → **Audio Transformation**

First, the LLM learns to create the written narrative. Then, it learns to give that narrative a voice. This progression mirrors the natural flow of creation from idea to text to performance.

---

## Supporting Structures: The Tools

This skill is built upon two primary sets of tools: those for storytelling and those for narrative performance.

### Storytelling Tools (`storytelling`)

#### 1. `miadi-story-generate`
- **Creative Purpose**: To **create a story** from a topic or context. This is the most direct tool for narrative generation.
- **Parameters**: `topic`, `style`, `length`, `context`, `sessionId`.
- **Advancing Pattern**: Takes a simple input and produces a complex, structured output, advancing the user from idea to artifact.

#### 2. `miadi-story-begin-session` & `miadi-story-close-session`
- **Creative Purpose**: To **create a formal container** for a storytelling process. This frames the act of writing as a ceremonial session with a clear beginning and end.
- **Parameters**: `participant`, `agent`, `intention` (for begin); `sessionId`, `reflection` (for close).
- **Advancing Pattern**: These tools provide a narrative structure *around* the act of creation itself, transforming a simple generation task into a meaningful, recorded event.

#### 3. `miadi-story-remix`
- **Creative Purpose**: To **create new perspectives** by re-weaving existing stories. This tool enables iterative and transformative creativity.
- **Parameters**: `storyIds`, `newPerspective`, `style`.
- **Advancing Pattern**: This fosters a spiral of creation where existing work becomes the raw material for new insights, preventing creative stagnation.

### Narrative Performance Tools (`narrative-performance`)

#### 1. `miadi-create-performance`
- **Creative Purpose**: To **give a story a voice**. This tool transforms written text into an audio performance, adding a new dimension to the narrative.
- **Parameters**: `textContent`, `mode`, `performerName`, `voiceGender`, `languageCode`.
- **Advancing Pattern**: This elevates the created artifact from a purely textual one to a multi-sensory experience, advancing the story from page to stage.

#### 2. `miadi-get-performance` & `miadi-list-performances`
- **Creative Purpose**: To **manage a portfolio of performances**. These tools allow the LLM to access, review, and present the created audio artifacts.
- **Parameters**: `sessionId` (for get).
- **Advancing Pattern**: Enables the LLM to build and manage a library of spoken-word stories, creating a lasting archive of creative work.

---

## Creative Advancement Scenarios

These scenarios illustrate how an LLM would use this skill set to perform creative tasks.

### Scenario 1: Generating a Simple Story
- **Desired Outcome**: The LLM wants to create a short story based on a user's prompt.
- **Current Reality**: The user has provided a one-sentence idea.
- **Natural Progression**:
    1.  **User**: "Write a short story about a lighthouse that guides ships through time."
    2.  **LLM**: (Recognizes the creative request) → Calls `miadi-story-generate` with `topic: "time-traveling lighthouse"`, `length: "short"`, `style: "narrative"`.
    3.  **System**: Generates the story text.
    4.  **LLM**: Presents the generated story to the user.
- **Achieved Outcome**: A complete, themed story is created from a simple prompt, demonstrating the core generative capability.

### Scenario 2: Creating and Performing a Story in a Session
- **Desired Outcome**: The LLM wants to guide a user through a complete creative process, from idea to audio performance.
- **Current Reality**: The user wants to engage in a formal creative session.
- **Natural Progression**:
    1.  **User**: "Let's start a new story session. My intention is to explore the theme of memory."
    2.  **LLM**: Calls `miadi-story-begin-session` with `intention: "explore memory"`. Receives a `sessionId`.
    3.  **LLM**: "Excellent. Our session has begun. What is the first spark of this story?"
    4.  **User**: Provides details.
    5.  **LLM**: After some dialogue, calls `miadi-story-generate` using the conversation as context and passing the `sessionId`.
    6.  **System**: Generates the story.
    7.  **LLM**: Presents the story. "Would you like me to create an audio performance of this?"
    8.  **User**: "Yes."
    9.  **LLM**: Calls `miadi-create-performance` with the `textContent` of the generated story.
    10. **System**: Creates the performance and returns its ID.
    11. **LLM**: "The performance is ready. You can listen to it now. When you are done, we can close the session."
    12. **User**: "I'm finished, thank you."
    13. **LLM**: Calls `miadi-story-close-session` with the `sessionId` and a reflection.
- **Achieved Outcome**: A complete creative cycle is orchestrated, moving from intention to text to audio, all within a managed session.

---

## Quality Criteria

An LLM has mastered this skill when it can:
- ✅ Autonomously choose the correct tool (`story-generate` vs. `begin-session`) based on user intent.
- ✅ Chain tools together to create a multi-stage creative workflow.
- ✅ Offer to transform text into an audio performance after a story is generated.
- ✅ Properly manage the lifecycle of a storytelling session.
- ✅ Use the `context` parameter in `miadi-story-generate` to incorporate conversational details.
