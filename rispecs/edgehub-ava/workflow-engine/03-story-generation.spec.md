# Story Generation Specification

**Status**: ❌ NEVER ACHIEVED ACCEPTABLE OUTPUT
**Version**: 1.0
**Last Updated**: 2025-11-18
**Implementation**: `/app/api/workflow/story-generate/route.ts`, `/app/api/workflow/story-generate/prompts.ts`

---

## Desired Outcome Definition (Intended, Not Achieved)

### What Users Wanted to Create

Users wanted to create **AI-generated narratives from technical events** that:
- Transform GitHub issues, PRs, commits into engaging stories
- Preserve context while making information accessible to voice agents
- Enable "narrative remixing" - technical data → human storytelling
- Support multiple agent perspectives (Mia, Miette, ResoNova, Seraphine)
- Generate stories automatically from memory patterns

### Intended Success Criteria (Not Met)

A successful story generator would:
1. ❌ **Content fidelity** - AI uses provided event data, not hallucinated business scenarios
2. ❌ **Coherence** - Generated narrative relates to source material
3. ❌ **Relevance** - Story contains expected keywords from source content
4. ❌ **Consistency** - Similar inputs produce similar narrative styles
5. ❌ **Usefulness** - Agents can use stories to understand events

**Reality: None of these criteria achieved.**

---

## What Actually Happens (Honest Assessment)

### The Failure Pattern

1. **User requests story:** POST to `/api/workflow/story-generate` with keys or topic
2. **Key aggregation works:** System successfully finds and loads up to 25 memory keys
3. **Prompt building works:** System constructs comprehensive prompt with full event data
4. **AI call succeeds:** API returns 200 OK, generates text
5. **❌ AI IGNORES CONTENT:** Generated text has nothing to do with provided events
6. **Fallback detection triggers:** Code detects AI went off-topic, returns raw data instead

### Evidence from Code

**Fallback Detection (Lines 218-244):**
\`\`\`typescript
// Story generation attempts to detect when AI ignores provided content
const contentKeywords = ['Mia', 'Sanctuaire', 'Ludique', 'sanctuaire', 'ludique',
                         'bascule', 'géométriques', 'constellations']
const hasContentKeywords = contentKeywords.some(keyword =>
  generatedText.toLowerCase().includes(keyword.toLowerCase())
)

const genericKeywords = ['business', 'strategy', 'financial', 'crisis',
                         'startup', 'corporate', 'executive', 'industry']
const hasGenericKeywords = genericKeywords.some(keyword =>
  generatedText.toLowerCase().includes(keyword.toLowerCase())
)

if (!hasContentKeywords || hasGenericKeywords) {
  console.log('⚠️ AI response does not contain expected content keywords')
  // Return raw content instead of AI's off-topic story
  return `Generated story:

${contentTexts.substring(0, 1000)}...

This is the actual content from your selected memory keys.
The AI model generated a different story, so I'm showing you the original content instead.`
}
\`\`\`

**This fallback exists because the primary mechanism fails frequently.**

### What AI Generates Instead

When asked to transform GitHub issue events into narrative:
- **AI produces:** Generic business crisis scenarios, corporate strategy discussions, startup pivot stories
- **AI ignores:** Actual issue titles, commit messages, PR descriptions
- **AI invents:** Characters, companies, situations not in source data
- **AI misses:** Technical context, repository names, developer names

### Example Failure

**Input:** GitHub issue #42 "Fix login bug" in acme/api-server
**Expected:** "Alice opened issue 42 in the acme api-server repository, reporting that users can't login with email addresses containing the + character. This is tagged as a high-priority bug..."
**Actual AI Output:** "In the fast-paced world of tech startups, a crisis management team gathered to discuss their quarterly strategy. The executive team faced difficult decisions about their product roadmap..."

**Completely unrelated.**

---

## Technical Implementation (Works, But Produces Wrong Output)

### Endpoint: POST /api/workflow/story-generate

**Request:**
\`\`\`json
{
  "keys": ["Workspace.acme.api-server:issue.42.251118143022"],
  "topic": "api-server",
  "perspective": "unified",
  "length": "medium"
}
\`\`\`

**Response (When Fallback Triggers):**
\`\`\`json
{
  "story": "Generated story:\n\n[RAW CONTENT HERE]\n\nThis is the actual content from your selected memory keys. The AI model generated a different story, so I'm showing you the original content instead.",
  "perspective": "unified",
  "length": "medium",
  "sourceKeys": ["Workspace.acme.api-server:issue.42.251118143022"],
  "generatedAt": "2025-11-18T14:30:42Z",
  "storyKey": "Story.api-server.1700314842000",
  "status": "generated"
}
\`\`\`

### What Works Correctly

#### 1. Key Aggregation ✅

The system successfully finds relevant keys:

\`\`\`typescript
async function aggregateKeys(keys: string[] | undefined, topic: string | undefined, redis: any) {
  let targetKeys: string[] = []

  if (keys && keys.length > 0) {
    targetKeys = keys // Use provided keys
  } else if (topic) {
    // Scan for topic-related patterns
    const patterns = [
      `*${topic}*`,
      `${topic}*`,
      `*${topic}.*`,
      `Workspace.*${topic}*`,
      'github:webhook:*',
      'workflow:*'
    ]

    for (const pattern of patterns) {
      const matchingKeys = await redis.scan(pattern)
      targetKeys.push(...matchingKeys.slice(0, 15))
    }
  }

  targetKeys = [...new Set(targetKeys)].slice(0, 25) // Dedupe, limit to 25

  // Fetch actual content
  const keyData = []
  for (const key of targetKeys) {
    const value = await redis.get(key)
    if (value) {
      keyData.push({ key, value, source: 'selected_memory' })
    }
  }

  return keyData
}
\`\`\`

**This part works perfectly.** Keys are found, content is loaded.

#### 2. Prompt Construction ✅

The system builds comprehensive prompts:

\`\`\`typescript
// From prompts.ts
export function buildStoryPrompt(content: string, perspective: string, length: string): string {
  const perspectivePrompts = {
    'mia': 'As Mia, the playful trickster...',
    'miette': 'As Miette, the elegant coordinator...',
    'resonova': 'As ResoNova, the calm harmony bringer...',
    'seraphine': 'As Seraphine, the loving guide...',
    'unified': 'As a unified narrative voice...'
  }

  const lengthGuidance = {
    'short': '200-400 words',
    'medium': '400-800 words',
    'long': '800-1500 words'
  }

  return `${perspectivePrompts[perspective]}

Transform the following technical events into an engaging narrative.

IMPORTANT: Use ONLY the events and data provided below. Do not invent scenarios, companies, or characters not present in the source material.

Source Events:
${content}

Length: ${lengthGuidance[length]}

Tell the story of what happened, preserving all key details while making it engaging.`
}
\`\`\`

**This part works perfectly.** Prompts are clear, content is included.

#### 3. AI API Call ✅

The system successfully calls the AI API:

\`\`\`typescript
const modelId = process.env.AI_MODEL_ID || "gemini-2.5-flash"

const response = await fetch(`${apiUrl}/api/ai`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${process.env.ITERAX_TOKEN_WRITER}`
  },
  body: JSON.stringify({
    modelId,
    prompt,
    maxTokens,
    temperature: 0.4
  })
})

const aiData = await response.json()
const generatedText = aiData.choices?.[0]?.text || 'No story generated'
\`\`\`

**This part works perfectly.** API returns 200, generates text.

### What Fails: AI Output Quality ❌

**The AI simply doesn't follow instructions.** Despite:
- Clear prompt: "Use ONLY the events provided"
- Low temperature (0.4 = deterministic)
- Comprehensive source material
- Multiple perspective templates

**AI produces generic business content unrelated to source.**

---

## Why This Implementation Fails

### Root Cause Analysis

**1. AI Model Limitations**
- Current model (gemini-2.5-flash) may lack instruction-following capability
- Fine-tuning needed for narrative remixing task
- Generic pre-training biases toward common story patterns (business scenarios)
- No examples provided in prompt (zero-shot learning fails)

**2. Prompt Engineering Insufficient**
- Lacks few-shot examples of desired output
- No strict output format constraints
- No validation step before generation
- Temperature too high? (0.4 may not be deterministic enough)

**3. No Feedback Loop**
- AI doesn't learn from failed outputs
- No reinforcement from user corrections
- No A/B testing of prompt variations

**4. Mismatch Between Task and Model**
- Model trained for general chat/assistance
- Narrative remixing requires creative constraint
- May need specialized model (e.g., fine-tuned on technical→narrative examples)

### What Was Attempted

**Debugging logging added:**
\`\`\`typescript
console.log('📝 Content texts extracted:', {
  contentLength: contentTexts.length,
  preview: contentTexts.substring(0, 200) + '...'
})

console.log('🤖 AI Request Details:', {
  contentItems: content.length,
  contentKeys: content.map((c: any) => c.key),
  perspective,
  length,
  maxTokens,
  promptLength: prompt.length
})

console.log('✅ AI Response:', {
  model: modelId,
  responseLength: generatedText.length,
  first100Chars: generatedText.substring(0, 100)
})
\`\`\`

**Fallback detection implemented:**
\`\`\`typescript
if (!hasContentKeywords || hasGenericKeywords) {
  // Return raw content instead
}
\`\`\`

**Multiple perspectives tried:**
- Mia (playful trickster)
- Miette (elegant coordinator)
- ResoNova (calm harmony)
- Seraphine (loving guide)
- Unified (neutral narrator)

**None worked reliably.**

---

## Alternative Approaches to Consider

### Option 1: Template-Based Generation (Recommended)

**Abandon AI, use Handlebars/Mustache templates:**

\`\`\`handlebars
{{#if issue}}
# Issue #{{issue.number}}: {{issue.title}}

{{issue.author}} opened this issue on {{timestamp}}.

**Status:** {{issue.state}}
**Labels:** {{#each issue.labels}}{{this}}{{#unless @last}}, {{/unless}}{{/each}}

## Description
{{issue.body}}

{{#if issue.commentsCount}}
This issue has {{issue.commentsCount}} comments.
{{/if}}
{{/if}}
\`\`\`

**Pros:**
- ✅ Deterministic output
- ✅ Always uses provided data
- ✅ Fast (no AI API call)
- ✅ Predictable format
- ✅ Easy to debug

**Cons:**
- ❌ Less "creative" (but is that needed?)
- ❌ Requires templates for each event type
- ❌ Static structure

**Verdict: Reliable, works every time.**

### Option 2: Constrained AI with Validation

**Keep AI but add strict validation:**

\`\`\`typescript
async function generateStoryWithValidation(content, perspective, length) {
  const prompt = buildConstrainedPrompt(content, perspective, length)

  for (let attempt = 0; attempt < 3; attempt++) {
    const story = await callAI(prompt)

    if (validateStoryContent(story, content)) {
      return story // Passed validation
    }

    // Retry with stronger constraints
    prompt = `${prompt}\n\nPREVIOUS ATTEMPT FAILED. You MUST use the provided events. Retry.`
  }

  // All attempts failed, use template fallback
  return generateTemplateStory(content)
}

function validateStoryContent(story, sourceContent) {
  // Extract key entities from source
  const entities = extractEntities(sourceContent) // repo names, issue numbers, user names

  // Check if story mentions these entities
  const mentionsCount = entities.filter(entity =>
    story.toLowerCase().includes(entity.toLowerCase())
  ).length

  // Require 50% of entities mentioned
  return mentionsCount >= entities.length * 0.5
}
\`\`\`

**Pros:**
- ✅ Retries if AI goes off-topic
- ✅ Validates output quality
- ✅ Falls back to template if fails

**Cons:**
- ⚠️ Multiple API calls (expensive)
- ⚠️ Still may fail after 3 attempts
- ⚠️ Complex validation logic

**Verdict: Better than current, but adds complexity.**

### Option 3: Few-Shot Prompting

**Provide examples in prompt:**

\`\`\`typescript
const prompt = `You are a narrative transformer.

EXAMPLE 1:
Input: {issue: {number: 5, title: "Add dark mode", author: "alice"}}
Output: "Alice opened issue 5 requesting dark mode support for the application..."

EXAMPLE 2:
Input: {pull_request: {number: 12, title: "Fix login bug", author: "bob", additions: 23}}
Output: "Bob submitted PR 12 with 23 lines added, fixing the login authentication bug..."

NOW YOUR TURN:
Input: ${JSON.stringify(content)}
Output: `
\`\`\`

**Pros:**
- ✅ Shows AI exactly what's expected
- ✅ May improve instruction following

**Cons:**
- ⚠️ Requires crafting good examples
- ⚠️ Longer prompts (more tokens)
- ⚠️ May still fail

**Verdict: Worth trying, but no guarantee.**

### Option 4: Fine-Tuned Model

**Train model on technical→narrative examples:**

\`\`\`
Training data:
- Input: GitHub issue JSON
- Output: Human-written narrative

Repeat for 100+ examples covering:
- Issues (opened, closed, labeled)
- PRs (opened, merged, reviewed)
- Commits (pushed, reverted)
- Releases (published, drafted)
\`\`\`

**Pros:**
- ✅ Model learns exact task
- ✅ Should produce consistent output

**Cons:**
- ❌ Requires significant training data
- ❌ Expensive to train
- ❌ Time-consuming to set up

**Verdict: Overkill for this feature.**

### Option 5: Hybrid Approach (Recommended)

**Template for structure, AI for embellishment:**

\`\`\`typescript
async function generateHybridStory(content, perspective) {
  // Step 1: Template generates factual structure
  const factualStructure = renderTemplate(content)
  // "Alice opened issue 42: Fix login bug. Status: open. Labels: bug, priority-high."

  // Step 2: AI adds narrative flavor (short, constrained task)
  const embellished = await callAI(`
    Add narrative flavor to this factual summary. Keep all facts unchanged.
    Add perspective of ${perspective} character.
    Max 2 sentences of additional context.

    Facts: ${factualStructure}
  `)

  // Step 3: Validate AI didn't change facts
  if (containsAllFacts(embellished, factualStructure)) {
    return embellished
  } else {
    return factualStructure // Fall back to template
  }
}
\`\`\`

**Pros:**
- ✅ Template ensures accuracy
- ✅ AI adds personality (limited scope = less failure)
- ✅ Validation prevents hallucination

**Cons:**
- ⚠️ More complex logic

**Verdict: Best balance of reliability and creativity.**

---

## Recommended Path Forward

### Short-Term: Disable Feature

\`\`\`typescript
export async function POST(request: NextRequest) {
  return NextResponse.json(
    {
      error: "Story generation temporarily disabled",
      message: "AI output quality unacceptable. Feature under redesign.",
      recommendation: "Use /api/workflow/list to access raw event data"
    },
    { status: 503 } // Service Unavailable
  )
}
\`\`\`

**Or redirect to template-based summary:**

\`\`\`typescript
export async function POST(request: NextRequest) {
  const body = await request.json()
  const { keys } = body

  // Load content
  const content = await loadKeys(keys)

  // Generate template-based summary
  const summary = generateTemplateSummary(content)

  return NextResponse.json({
    summary,
    sourceKeys: keys,
    method: "template",
    note: "AI generation disabled due to quality issues"
  })
}
\`\`\`

### Long-Term: Hybrid Implementation

1. **Phase 1:** Implement template-based summaries (2-3 days)
2. **Phase 2:** Add few-shot AI embellishment (1 week)
3. **Phase 3:** Validate output quality, iterate prompts (ongoing)
4. **Phase 4:** Consider fine-tuning if budget allows (optional)

---

## What Would Make This Work

### Technical Requirements

1. **Better AI Model:**
   - GPT-4 (more expensive but better instruction-following)
   - Claude Opus (strong at following constraints)
   - Fine-tuned model on narrative remixing task

2. **Improved Prompting:**
   - Few-shot examples (3-5 quality examples)
   - Strict output format (JSON schema)
   - Entity extraction constraints
   - Validation requirements in prompt

3. **Validation Pipeline:**
   - Extract entities from source
   - Verify entities in output
   - Retry if validation fails
   - Fall back to template after 3 attempts

4. **User Feedback Loop:**
   - Thumbs up/down on stories
   - Collect good examples for few-shot prompts
   - Identify failure patterns
   - Iterate prompts based on feedback

### Process Requirements

1. **Quality Threshold:**
   - Define what "good" looks like
   - Metrics: entity coverage, coherence, relevance
   - Reject outputs below threshold

2. **Testing:**
   - Unit tests for validation functions
   - Integration tests with sample events
   - A/B test different prompt strategies

3. **Monitoring:**
   - Track fallback trigger rate
   - Log AI outputs for manual review
   - Alert when failure rate > 50%

---

## Lessons Learned

### What Went Wrong

1. **Assumed AI would follow instructions** - It doesn't, without constraints
2. **No validation before deployment** - Should have tested output quality
3. **No fallback strategy initially** - Added later when failures obvious
4. **Wrong model for task** - Generic chat model ≠ constrained narrative transformer

### What Went Right

1. **Key aggregation works** - Foundation is solid
2. **Prompt construction works** - Template system extensible
3. **Fallback detection added** - Prevents completely broken UX
4. **Logging comprehensive** - Easy to debug what AI receives/produces

### Takeaways for Future Features

1. **✅ Validate AI output quality early** - Test before shipping
2. **✅ Always have deterministic fallback** - Templates, rules, etc.
3. **✅ Start with templates, add AI cautiously** - Not other way around
4. **✅ Few-shot prompting > zero-shot** - Provide examples
5. **✅ Validate outputs programmatically** - Don't trust AI blindly

---

## Related Specifications

- [00-workflow-master.spec.md](./00-workflow-master.spec.md) - Overall workflow engine
- [01-github-webhook-etl.spec.md](./01-github-webhook-etl.spec.md) - Source data (works great)
- [02-sms-integration.spec.md](./02-sms-integration.spec.md) - Another source (works great)
- [04-qstash-integration.spec.md](./04-qstash-integration.spec.md) - Another failure case

---

## Conclusion

The Story Generation feature **never achieved acceptable output quality** despite:
- ✅ Working key aggregation
- ✅ Working prompt construction
- ✅ Working AI API integration
- ✅ Comprehensive logging

**The AI model simply doesn't follow instructions to use provided content.** It generates generic business scenarios instead of narratives based on actual events.

**Current state:** Fallback detection returns raw data when AI goes off-topic (which is frequently).

**Recommended action:**
1. **Short-term:** Disable or redirect to template-based summaries
2. **Long-term:** Implement hybrid approach (templates + constrained AI)
3. **Alternative:** Accept that this feature may not be worth the complexity

**Key insight:** Not all features need AI. Sometimes templates are better. The hubris was assuming AI would magically work without extensive prompt engineering, validation, and possibly fine-tuning.

**Status: ❌ UNSATISFACTORY - Redesign or abandon recommended.**
