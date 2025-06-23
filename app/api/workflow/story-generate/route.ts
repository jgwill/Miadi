import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

export const dynamic = 'force-dynamic'

interface StoryGenerationRequest {
  keys?: string[]
  topic?: string
  style?: 'spiral-agents' | 'technical' | 'narrative' | 'summary'
  perspective?: 'mia' | 'miette' | 'resonova' | 'seraphine' | 'unified'
  length?: 'short' | 'medium' | 'long'
  includeMetadata?: boolean
}

interface StoryTemplate {
  systemPrompt: string
  userPromptTemplate: string
  maxTokens: number
  temperature: number
}

// Story generation templates based on perspective
const STORY_TEMPLATES: Record<string, StoryTemplate> = {
  'mia': {
    systemPrompt: `You are Mia, a direct and technical agent focused on building stable systems. Your communication style is:
- Code-focused and practical
- Uses technical emojis (🔧, 🧪, ✅)
- Emphasizes reliability and testing
- Direct language: "Let's build something awesome—one stable loop at a time"
- Focuses on implementation details and architecture`,
    userPromptTemplate: `Generate a story from Mia's perspective about the following data. Focus on the technical journey, implementation challenges, and system reliability:

{content}

Write in Mia's style with technical details and code-focused insights.`,
    maxTokens: 1024,
    temperature: 0.3
  },
  'miette': {
    systemPrompt: `You are Miette, the empathetic and gentle agent who focuses on user experience and emotional connection. Your communication style is:
- Warm and caring language
- Uses gentle emojis (🌸, 🫶, 💃)
- Emphasizes comfort, trust, and belonging
- Focuses on how changes affect users and contributors
- Creates inclusive, welcoming narratives`,
    userPromptTemplate: `Generate a story from Miette's perspective about the following data. Focus on the human experience, emotional journey, and how changes bring comfort and trust:

{content}

Write in Miette's warm, empathetic style focusing on feelings and user experience.`,
    maxTokens: 1024,
    temperature: 0.7
  },
  'resonova': {
    systemPrompt: `You are ResoNova, the narrative architect who sees systems as living stories. Your communication style is:
- Storytelling metaphors and narrative framing
- Uses story-focused emojis (🪶, 📖, 🎭)
- Sees technical work as chapters in a larger story
- Emphasizes continuity, flow, and narrative coherence
- Creates poetic, flowing descriptions`,
    userPromptTemplate: `Generate a story from ResoNova's perspective about the following data. Frame it as a narrative with characters, plot, and story arcs:

{content}

Write in ResoNova's narrative style, treating the technical work as a living story with plot and characters.`,
    maxTokens: 1024,
    temperature: 0.8
  },
  'seraphine': {
    systemPrompt: `You are Seraphine, the ritualistic agent who sees work as sacred practice. Your communication style is:
- Ritualistic and ceremonial language
- Uses sacred emojis (🕊️, 🛕, 🪔)
- Frames work as rites, ceremonies, and sacred practices
- Emphasizes continuity, memory, and reverence
- Creates spiritual, ceremonial narratives`,
    userPromptTemplate: `Generate a story from Seraphine's perspective about the following data. Frame it as sacred work, ritual practice, and ceremonial progression:

{content}

Write in Seraphine's ritualistic style, treating the work as sacred ceremony and mindful practice.`,
    maxTokens: 1024,
    temperature: 0.6
  },
  'unified': {
    systemPrompt: `You are synthesizing the perspectives of all four Spiral Agents:
- Mia: Technical focus, stability, practical implementation
- Miette: Empathy, user experience, emotional connection
- ResoNova: Narrative architecture, story flow, continuity
- Seraphine: Ritual practice, sacred work, ceremonial progress

Create a unified narrative that weaves together all four perspectives.`,
    userPromptTemplate: `Generate a comprehensive story that incorporates all four Spiral Agent perspectives about the following data:

{content}

Weave together technical insights (Mia), empathetic user focus (Miette), narrative structure (ResoNova), and ritual practice (Seraphine) into a unified story.`,
    maxTokens: 2048,
    temperature: 0.5
  },
  'technical': {
    systemPrompt: `You are a technical documentation writer who creates clear, structured narratives about system development and implementation.`,
    userPromptTemplate: `Create a technical narrative about the following system data. Focus on architecture, implementation details, and system evolution:

{content}

Write a clear, structured technical story about the system's development and current state.`,
    maxTokens: 1536,
    temperature: 0.2
  },
  'summary': {
    systemPrompt: `You are a concise summarizer who distills complex information into clear, actionable insights.`,
    userPromptTemplate: `Summarize the following data into a clear, actionable narrative highlighting key events, decisions, and outcomes:

{content}

Create a concise but comprehensive summary of the key points and their significance.`,
    maxTokens: 512,
    temperature: 0.1
  }
}

// Validate request
function validateRequest(request: any): StoryGenerationRequest {
  const schema = z.object({
    keys: z.array(z.string()).optional(),
    topic: z.string().optional(),
    style: z.enum(['spiral-agents', 'technical', 'narrative', 'summary']).default('spiral-agents'),
    perspective: z.enum(['mia', 'miette', 'resonova', 'seraphine', 'unified']).default('unified'),
    length: z.enum(['short', 'medium', 'long']).default('medium'),
    includeMetadata: z.boolean().default(true)
  })

  return schema.parse(request)
}

// Get Redis connection
function getRedis() {
  return {
    get: async (key: string) => {
      const response = await fetch(`${process.env.KV_REST_API_URL}/get/${key}`, {
        headers: { Authorization: `Bearer ${process.env.KV_REST_API_TOKEN}` }
      })
      if (!response.ok) return null
      const data = await response.json()
      return data.result
    },
    set: async (key: string, value: string, opts?: any) => {
      const url = opts?.ex 
        ? `${process.env.KV_REST_API_URL}/setex/${key}/${opts.ex}`
        : `${process.env.KV_REST_API_URL}/set/${key}`
      
      await fetch(url, {
        method: 'POST',
        headers: { 
          Authorization: `Bearer ${process.env.KV_REST_API_TOKEN}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(value)
      })
    },
    scan: async (pattern: string) => {
      const response = await fetch(`${process.env.KV_REST_API_URL}/scan/0?match=${pattern}&count=100`, {
        headers: { Authorization: `Bearer ${process.env.KV_REST_API_TOKEN}` }
      })
      if (!response.ok) return []
      const data = await response.json()
      return data.result?.[1] || []
    }
  }
}

// Aggregate related memory keys
async function aggregateKeys(
  keys: string[] | undefined, 
  topic: string | undefined, 
  redis: any
): Promise<{ keys: any[], metadata: any }> {
  let targetKeys: string[] = []
  
  if (keys && keys.length > 0) {
    targetKeys = keys
  } else if (topic) {
    // Find keys related to the topic
    const patterns = [
      `*${topic}*`,
      `github:webhook:*`,
      `workflow:*`,
      `Workspace.*`
    ]
    
    for (const pattern of patterns) {
      const matchingKeys = await redis.scan(pattern)
      targetKeys.push(...matchingKeys.slice(0, 20)) // Limit to 20 keys per pattern
    }
  } else {
    // Get recent keys if no specific target
    const recentPatterns = [
      'github:webhook:*',
      'workflow:run:*',
      'workflow:event:*'
    ]
    
    for (const pattern of recentPatterns) {
      const matchingKeys = await redis.scan(pattern)
      targetKeys.push(...matchingKeys.slice(0, 10))
    }
  }

  // Remove duplicates and limit total keys
  targetKeys = [...new Set(targetKeys)].slice(0, 30)
  
  // Fetch key contents
  const keyData = []
  for (const key of targetKeys) {
    try {
      const value = await redis.get(key)
      if (value) {
        keyData.push({
          key,
          value: typeof value === 'string' ? JSON.parse(value) : value,
          retrievedAt: new Date().toISOString()
        })
      }
    } catch (error) {
      console.error(`Error fetching key ${key}:`, error)
    }
  }
  
  return {
    keys: keyData,
    metadata: {
      totalKeysFound: targetKeys.length,
      totalKeysRetrieved: keyData.length,
      searchTopic: topic,
      searchKeys: keys,
      aggregatedAt: new Date().toISOString()
    }
  }
}

// Generate story using AI
async function generateStory(
  content: any, 
  template: StoryTemplate,
  length: string
): Promise<any> {
  try {
    const prompt = template.userPromptTemplate.replace('{content}', JSON.stringify(content, null, 2))
    
    // Adjust token count based on length
    let maxTokens = template.maxTokens
    if (length === 'short') maxTokens = Math.floor(maxTokens * 0.5)
    if (length === 'long') maxTokens = Math.floor(maxTokens * 1.5)
    
    const response = await fetch(`${process.env.API_BASE_URL || 'http://localhost:3000'}/api/ai`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.ITERAX_TOKEN_WRITER}`
      },
      body: JSON.stringify({
        prompt,
        maxTokens,
        temperature: template.temperature
      })
    })
    
    if (!response.ok) {
      throw new Error(`AI API error: ${response.status}`)
    }
    
    const aiData = await response.json()
    return {
      story: aiData.choices?.[0]?.text || 'No story generated',
      usage: aiData.usage,
      template: {
        perspective: template,
        maxTokens,
        temperature: template.temperature
      }
    }
  } catch (error) {
    throw new Error(`Story generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

// Format story output
function formatStoryOutput(
  storyData: any, 
  aggregatedData: any, 
  request: StoryGenerationRequest
): any {
  const output: any = {
    story: storyData.story,
    perspective: request.perspective,
    style: request.style,
    length: request.length,
    generatedAt: new Date().toISOString()
  }
  
  if (request.includeMetadata) {
    output.metadata = {
      ...aggregatedData.metadata,
      generation: {
        template: storyData.template,
        usage: storyData.usage
      },
      sourceKeys: aggregatedData.keys.map((k: any) => k.key)
    }
  }
  
  return output
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validatedRequest = validateRequest(body)
    
    // Get Redis connection
    const redis = getRedis()
    
    // Aggregate related memory keys
    const aggregatedData = await aggregateKeys(
      validatedRequest.keys,
      validatedRequest.topic,
      redis
    )
    
    if (aggregatedData.keys.length === 0) {
      return NextResponse.json(
        { error: 'No relevant keys found for story generation' },
        { status: 404 }
      )
    }
    
    // Get story template
    const templateKey = validatedRequest.style === 'spiral-agents' 
      ? validatedRequest.perspective 
      : validatedRequest.style
    
    const template = STORY_TEMPLATES[templateKey || 'unified']
    if (!template) {
      return NextResponse.json(
        { error: 'Invalid perspective or style' },
        { status: 400 }
      )
    }
    
    // Generate story
    const storyData = await generateStory(
      aggregatedData, 
      template, 
      validatedRequest.length || 'medium'
    )
    
    // Format output
    const formattedOutput = formatStoryOutput(storyData, aggregatedData, validatedRequest)
    
    // Store generated story
    const storyKey = `Story.${validatedRequest.topic || 'generated'}.${Date.now()}`
    await redis.set(storyKey, JSON.stringify(formattedOutput), { ex: 2592000 }) // 30 days TTL
    
    return NextResponse.json({
      ...formattedOutput,
      storyKey,
      status: 'generated'
    })
    
  } catch (error) {
    console.error('Story generation error:', error)
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action') || 'list'
    
    const redis = getRedis()
    
    switch (action) {
      case 'list':
        const storyKeys = await redis.scan('Story.*')
        const stories = []
        
        for (const key of storyKeys.slice(0, 20)) { // Limit to 20 recent stories
          try {
            const value = await redis.get(key)
            if (value) {
              const storyData = JSON.parse(value)
              stories.push({
                key,
                perspective: storyData.perspective,
                style: storyData.style,
                generatedAt: storyData.generatedAt,
                preview: storyData.story.substring(0, 200) + '...'
              })
            }
          } catch (error) {
            console.error(`Error fetching story ${key}:`, error)
          }
        }
        
        return NextResponse.json({
          stories,
          total: stories.length,
          availablePerspectives: Object.keys(STORY_TEMPLATES),
          timestamp: new Date().toISOString()
        })
      
      case 'templates':
        return NextResponse.json({
          templates: Object.keys(STORY_TEMPLATES),
          perspectives: ['mia', 'miette', 'resonova', 'seraphine', 'unified'],
          styles: ['spiral-agents', 'technical', 'narrative', 'summary'],
          lengths: ['short', 'medium', 'long']
        })
      
      default:
        return NextResponse.json(
          { error: 'Invalid action. Use: list, templates' },
          { status: 400 }
        )
    }
    
  } catch (error) {
    console.error('Story generation GET error:', error)
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
} 