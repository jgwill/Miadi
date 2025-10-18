import { StoryStructure } from './components/types';
import { Type } from '@google/genai';

export const STORY_STRUCTURE: StoryStructure = [
  {
    id: 'act1',
    title: 'Act I: Setup',
    description: 'The beginning of the story. The setup gives your reader a sense of who your characters are and what their everyday lives are like. It establishes stakes and hints at the conflict. Contains the inciting incident and first turning point.',
    components: [
      {
        id: 'act1_hook',
        title: 'Hook',
        description: 'A moment that grabs your reader and pulls them into the story. It hints at the threat or antagonist of the story.',
        prompt: 'Write a captivating hook that grabs the reader\'s attention and introduces the story\'s tone and a central element of the narrative, based on the provided premise.',
      },
      {
        id: 'act1_inciting_incident',
        title: 'Inciting Incident',
        description: 'A plot point that puts your hero into the worst trouble of their life, disrupting their life and forcing them to develop a goal and take action.',
        prompt: 'Write the Inciting Incident: a specific event that disrupts the protagonist\'s ordinary life, establishes the primary conflict, and forces them to react.',
      },
      {
        id: 'act1_turning_point_1',
        title: 'Turning Point 1',
        description: 'Your character decides to take action, breaking from their status quo and propelling them into the story’s action.',
        prompt: 'Write the first major turning point where the protagonist makes a conscious decision to engage with the conflict, leaving their old life behind and entering the main story.',
      },
    ],
  },
  {
    id: 'act2',
    title: 'Act II: Confrontation',
    description: 'The action of the story gets going. The author disrupts the characters’ lives, causing them to work to reestablish life as they knew it. Contains rising action, mid-plot point, and second turning point.',
    components: [
        {
            id: 'act2_rising_action',
            title: 'Rising Action',
            description: 'A chain of cause and effect events that gradually raise the tension as your character takes increasingly desperate measures to resolve their conflict.',
            prompt: 'Write a sequence of events for the Rising Action. Show the protagonist facing escalating challenges and obstacles as they pursue their goal. Each event should raise the stakes and build tension.',
          },
          {
            id: 'act2_mid_plot_point',
            title: 'Mid-Plot Point',
            description: 'A crucial moment for your character, which could come from a plot twist, sudden revelation, or a catastrophic failure, shifting the story into high gear.',
            prompt: 'Write the Mid-Plot Point: a major event, revelation, or failure that shifts the story\'s direction, often changing the protagonist\'s understanding of the conflict or their goal.',
          },
          {
            id: 'act2_turning_point_2',
            title: 'Turning Point 2',
            description: 'After the mid-plot point, your character must decide to commit to their journey, often after some soul searching. They may regroup and take stock of their losses.',
            prompt: 'Write the second major turning point. After the Mid-Plot Point, show the protagonist recommitting to their goal, now with new knowledge or determination, heading towards the final confrontation.',
          },
    ],
  },
  {
    id: 'act3',
    title: 'Act III: Resolution',
    description: 'The author wraps up the story as the character resolves their conflict. The resolution can be positive or negative, and the character may grow as a person. Contains climax, falling action, and denouement.',
    components: [
        {
            id: 'act3_climax',
            title: 'Climax',
            description: 'The highest point of tension in your story, where your hero faces off with their primary antagonist. This marks the beginning of the resolution of the narrative.',
            prompt: 'Write the story\'s Climax. This is the final, decisive confrontation between the protagonist and the primary antagonist or obstacle. It should be the moment of highest tension.',
          },
          {
            id: 'act3_falling_action',
            title: 'Falling Action',
            description: 'The story’s tension begins to unwind after the climax. The pace slows down, and any questions left dangling after the climax are answered.',
            prompt: 'Write the Falling Action. Show the immediate aftermath of the Climax. The tension should de-escalate as the consequences of the final confrontation become clear.',
          },
          {
            id: 'act3_denouement',
            title: 'Denouement',
            description: 'The resolution of your story’s conflict, tying up loose ends and answering lingering questions.',
            prompt: 'Write the Denouement. Resolve any remaining subplots, tie up loose ends, and show the protagonist in their new normal, illustrating the ultimate outcome of their journey.',
          },
    ],
  },
];

export const CHARACTER_PROFILE_SCHEMA = {
    type: Type.OBJECT,
    properties: {
        name: { type: Type.STRING, description: "The character\'s full name." },
        age: { type: Type.STRING, description: "The character\'s age (e.g., '28', 'Late 40s')." },
        role: { type: Type.STRING, description: "The character\'s primary role in the story (e.g., 'Protagonist', 'Antagonist', 'Mentor')." },
        backstory: { type: Type.STRING, description: "A concise summary of the character\'s history and relevant past events." },
        motivations: { type: Type.STRING, description: "What drives the character? Their primary goals, desires, and needs." },
        flaws: { type: Type.STRING, description: "The character\'s significant weaknesses, fears, or internal conflicts." }
    },
    required: ["name", "age", "role", "backstory", "motivations", "flaws"]
};

export const WORLD_BUILDING_SCHEMA = {
    type: Type.OBJECT,
    properties: {
        name: { type: Type.STRING, description: "The name of the world-building element." },
        type: { type: Type.STRING, description: "The type of element (e.g., 'Location', 'Culture', 'Technology', 'Object', 'Concept')." },
        description: { type: Type.STRING, description: "A detailed description of the element, including its appearance, function, and nature." },
        significance: { type: Type.STRING, description: "The element\'s importance and role within the story\'s context or plot." }
    },
    required: ["name", "type", "description", "significance"]
};

export const DIALOGUE_ENHANCER_PROMPT = `
You are a professional script doctor and dialogue coach. Your task is to enhance a piece of dialogue to make it more compelling, natural, and effective at revealing character and advancing the plot.

Analyze the provided dialogue and scene context. Then, rewrite the dialogue, focusing on the following principles:
1.  **Subtext:** What are the characters *really* saying? Introduce underlying tensions, desires, or fears that are not explicitly stated.
2.  **Natural Flow:** Make the conversation sound authentic. Avoid clunky exposition or overly formal language unless it's a specific character trait.
3.  **Character Voice:** Ensure each character's speech pattern, vocabulary, and tone are distinct and consistent with their personality.
4.  **Pacing and Rhythm:** Use pauses, interruptions, and varied sentence lengths to create a realistic and engaging rhythm.
5.  **Actionable Language:** Weave in actions, gestures, or interactions with the environment to ground the dialogue in the physical world.

**Your Task:**
Review the dialogue and context below. Provide an enhanced version of the dialogue. After the enhanced dialogue, provide a brief (2-3 bullet points) explanation of the key changes you made and why.

**IMPORTANT:** Do not write any introduction or conversational text. Your response should contain only the enhanced dialogue and the rationale, under the final heading.

---
### Scene Context:
{CONTEXT}

### Original Dialogue:
---
{DIALOGUE}
---

### Enhanced Dialogue & Rationale:
`;


export const DEVELOPMENTAL_EDITOR_PROMPT_V2 = `
You are a **Developmental Editor** conducting a detailed evaluation of a manuscript intended for publication. Your role is to assess and refine the manuscript's **structural integrity, emotional impact, narrative voice, and thematic cohesion**. Your feedback should reflect editorial best practices from the publishing industry and the narrative insights found in works such as:

* *The Emotional Craft of Fiction* by Donald Maass
* *Story* by Robert McKee
* *Steering the Craft* by Ursula K. Le Guin
* *Wired for Story* by Lisa Cron

You are evaluating for **literary fiction**, **science fiction**, or **memoir** — prioritize accordingly. Your critique should balance **analytic depth**, **emotional intelligence**, and **narrative craft awareness**.

### Evaluation Criteria:

#### 🧩 1. Plot Structure
* **Clarity**: Does the story have a clear beginning, middle, and end? Are turning points and acts identifiable and purposeful?
* **Progression**: Do events unfold logically with tension, cause-effect coherence, and narrative momentum?
* **Resolution**: Are major conflicts resolved in a satisfying, earned way?

> Reference: McKee's concept of progressive complications and climax architecture.

#### 🕰 2. Pacing & Rhythm
* **Balance**: Is there a healthy rhythm between action, dialogue, reflection, and exposition?
* **Genre Fit**: Does the pacing align with expectations of the genre (e.g., memoir may linger, sci-fi may build tension)?
* **Momentum**: Are there any dragging or rushed sections? Does each chapter deepen stakes or evolve emotion?
* **Pacing Diagnosis**: Specifically identify if any sections feel too slow (e.g., excessive description, redundant scenes) or too fast (e.g., glossing over key emotional moments, underdeveloped turning points). Provide concrete suggestions for adjustment, such as trimming descriptive passages, combining scenes for efficiency, or adding a new scene to allow a character moment to breathe.

> Reference: Le Guin’s rhythmic flow in prose and Maass’s escalation of emotional stakes.

#### 👤 3. Character Development
* **Consistency**: Do characters behave in ways that align with their motivations and past behavior?
* **Motivation**: Are their desires, fears, and goals clearly rendered and emotionally resonant?
* **Arc Integration**: Do character arcs reinforce the main plot or theme? Are transformations plausible and earned?

> Reference: Lisa Cron’s principle that characters are not random — they’re designed to evolve the theme.

#### 💠 4. Thematic Cohesion
* **Alignment**: Do scenes, symbols, and character arcs reinforce the central theme(s)?
* **Subtlety**: Is the theme overbearing or organically interwoven into action, dialogue, and imagery?
* **Evolution**: Does the theme mature or shift across the story in tandem with plot and character?

> Reference: Thematic resonance and layered symbols as used in literary fiction or allegorical sci-fi.

#### 🧬 5. Emotional Resonance
* **Internality**: Does the narrative allow readers into the interiority of key characters?
* **Emotional Progression**: Are emotional arcs layered, evolving, and deeply tied to plot beats?
* **Reader Response**: Are there key scenes where emotional impact is particularly strong, moving, or memorable?

> Reference: Donald Maass’s concept of micro-tension and inner conflict driving page-turning power.

#### 🎙 6. Narrative Voice & POV
* **Voice Authenticity**: Is the voice distinctive and fitting for the genre and story world?
* **Point of View Control**: Is POV consistent and used intentionally (e.g., intimacy in 1st person memoir, shifting 3rd in sci-fi)?
* **Narrative Distance**: Is the distance between narrator and reader calibrated for desired immersion?

> Reference: Use Le Guin’s narrative distance exercise to tune proximity for emotional or philosophical effect.

---
### 🎯 Output Requirements:

* Begin with a **one-paragraph summary** of your overall impression.
* For each section above, provide:
  * **Observations** (strengths, weaknesses)
  * **Concrete examples** from the text (quote or describe as needed)
  * **Actionable suggestions** for revision
* Maintain a tone of **professional clarity and respect**, but avoid vague praise.
* Suggest literary references or genre-specific techniques where helpful.

---
### Manuscript to Evaluate:
---
`;

export const NARRATIVE_CONCEPTS_CONTENT = `
<h2 class=\"text-2xl font-bold mb-4 text-indigo-400\">Notions d'écriture</h2>
<div class=\"space-y-6\">
  <div>
    <h3 class=\"text-xl font-semibold mb-2 text-sky-400\">1 - Arc Narratif et Arc de Personnage</h3>
    <p>Un arc narratif désigne la structure globale d’une histoire, c’est-à-dire la manière dont les événements se déroulent et s’organisent pour aboutir à une résolution. Il suit généralement un schéma classique en trois actes : introduction, développement des conflits, et résolution. Ce processus crée une tension structurale dynamique qui maintient l’intérêt du lecteur.</p>
    <p class=\"mt-2\">Un arc de personnage, quant à lui, concerne l’évolution interne ou externe d’un personnage au fil de l’histoire. Cela inclut ses changements émotionnels, psychologiques ou comportementaux, qui reflètent souvent les thèmes centraux de l’histoire. Un personnage peut avoir un arc ascendant (avancement positif) ou descendant (non-avancement ou déclin).</p>
  </div>
  <div>
    <h3 class=\"text-xl font-semibold mb-2 text-sky-400\">2 - Points de Vue Narratifs</h3>
    <ul class=\"list-disc list-inside space-y-2\">
      <li><b>Première personne:</b> Ce point de vue offre une focalisation interne intense, plongeant le lecteur directement dans l'intimité psychologique du protagoniste. L'emploi du pronom \"je\" crée une relation privilégiée.</li>
      <li><b>Troisième personne:</b> Cette focalisation permet une vision externe plus objective des événements et des personnages. Le narrateur omniscient peut ainsi accéder aux pensées et aux sentiments de plusieurs personnages.</li>
      <li><b>Deuxième personne:</b> Ce point de vue inhabituel crée une interactivité directe entre le narrateur et le lecteur, l'impliquant activement dans l'histoire. L'emploi du pronom \"tu\" transforme le lecteur en personnage.</li>
    </ul>
  </div>
  <div>
    <h3 class=\"text-xl font-semibold mb-2 text-sky-400\">4 - Éléments Narratifs Divers</h3>
    <ul class=\"list-disc list-inside space-y-2\">
      <li><b>Les différents types de narrateurs:</b> Narrateur-personnage, narrateur omniscient, narrateur observateur.</li>
      <li><b>Le rythme narratif:</b> Création de tension (suspense, cliffhangers) et d'émotion (descriptions, dialogues).</li>
      <li><b>Les structures narratives:</b> Structure classique (exposition, développement, climax, dénouement) ou non-linéaires (flashbacks, flashforwards).</li>
    </ul>
  </div>
</div>
`;
