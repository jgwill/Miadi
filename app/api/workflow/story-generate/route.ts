import { NextRequest, NextResponse } from "next/server"
import { requireApiAccess } from "@/lib/api-access"
import { buildStoryPrompt } from "./prompts"
import { readerToken, writerToken } from "@/lib/api-tokens"

export const dynamic = 'force-dynamic'

interface StoryRequest {
  keys?: string[]
  topic?: string
  perspective?: 'mia' | 'miette' | 'resonova' | 'seraphine' | 'unified'
  length?: 'short' | 'medium' | 'long'
}

function getRedis() {
  return {
    get: async (key: string) => {
      // Use the same endpoint as the memory API
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3335'}/api/memory?key=${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${readerToken() ?? ""}` }
      })
      if (!response.ok) return null
      const data = await response.json()
      return data.value // Return the actual value, not the result wrapper
    },
    set: async (key: string, value: string, opts?: any) => {
      // Use the same endpoint as the memory API
      const url = opts?.ex 
        ? `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3335'}/api/memory/setex/${key}/${opts.ex}`
        : `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3335'}/api/memory/set/${key}`
      
      await fetch(url, {
        method: 'POST',
        headers: { 
          Authorization: `Bearer ${readerToken() ?? ""}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(value)
      })
    },
    scan: async (pattern: string) => {
      // Use the same endpoint as the memory API
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3335'}/api/memory/scan?pattern=${encodeURIComponent(pattern)}&count=70`, {
        headers: { Authorization: `Bearer ${readerToken() ?? ""}` }
      })
      if (!response.ok) return []
      const data = await response.json()
      return data.keys || []
    }
  }
}

async function aggregateKeys(keys: string[] | undefined, topic: string | undefined, redis: any) {
  let targetKeys: string[] = []
  
  if (keys && keys.length > 0) {
    console.log('📚 Using provided keys:', keys)
    targetKeys = keys
  } else if (topic) {
    console.log('🔍 Scanning for topic:', topic)
    // Enhanced pattern scanning for subkeys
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
    
    // If topic contains '::' or '.', also scan for related patterns
    if (topic.includes('::') || topic.includes('.')) {
      const baseTopic = topic.split('::')[0] || topic.split('.')[0]
      const extraPatterns = [`*${baseTopic}*`, `${baseTopic}.*`]
      for (const pattern of extraPatterns) {
        const matchingKeys = await redis.scan(pattern)
        targetKeys.push(...matchingKeys.slice(0, 10))
      }
    }
  } else {
    console.log('📚 Using recent patterns for fallback')
    const recentPatterns = ['github:webhook:*', 'workflow:run:*', 'Workspace.*']
    for (const pattern of recentPatterns) {
      const matchingKeys = await redis.scan(pattern)
      targetKeys.push(...matchingKeys.slice(0, 5))
    }
  }

  targetKeys = [...new Set(targetKeys)].slice(0, 25)
  console.log('🎯 Final target keys:', targetKeys)
  
  const keyData = []
  for (const key of targetKeys) {
    try {
      const value = await redis.get(key)
      if (value) {
        // Handle both JSON and non-JSON content
        let parsedValue: any
        try {
          parsedValue = typeof value === 'string' ? JSON.parse(value) : value
        } catch (parseError) {
          // If JSON parsing fails, treat as text content
          parsedValue = {
            type: 'text',
            content: value,
            key: key
          }
        }
        
        keyData.push({
          key,
          value: parsedValue,
          source: 'selected_memory'
        })
        
        console.log(`✅ Loaded content from key: ${key} (${typeof parsedValue === 'string' ? parsedValue.length : JSON.stringify(parsedValue).length} chars)`)
      } else {
        console.log(`⚠️ No content found for key: ${key}`)
      }
    } catch (error) {
      console.error(`❌ Error fetching key ${key}:`, error)
      // Continue processing other keys instead of failing completely
    }
  }
  
  console.log(`📊 Total content items loaded: ${keyData.length}`)
  return keyData
}

async function generateStory(content: any, perspective: string, length: string) {
  // Validate that we have actual content
  if (!content || content.length === 0) {
    throw new Error('No content provided for story generation')
  }
  
  // Extract the actual text content from the provided data
  const contentTexts = content.map((item: any) => {
    if (typeof item.value === 'string') {
      return item.value
    } else if (item.value && typeof item.value === 'object') {
      // Handle different possible structures
      if (item.value.content) {
        return item.value.content
      } else if (item.value.value) {
        return item.value.value
      } else if (item.value.story) {
        return item.value.story
      } else {
        return JSON.stringify(item.value)
      }
    } else {
      return String(item.value)
    }
  }).join('\n\n---\n\n')
  
  console.log('📝 Content texts extracted:', {
    contentLength: contentTexts.length,
    preview: contentTexts.substring(0, 200) + '...'
  })
  
  // Build the prompt using the separated prompt builder
  const prompt = buildStoryPrompt(contentTexts, perspective, length)
  
  const maxTokens = length === 'short' ? 1024 : length === 'long' ? 4096 : 2048
  
  console.log('🤖 AI Request Details:', {
    contentItems: content.length,
    contentKeys: content.map((c: any) => c.key),
    contentTypes: content.map((c: any) => typeof c.value),
    perspective,
    length,
    maxTokens,
    promptLength: prompt.length
  })
  
  console.log('📝 Full prompt being sent to AI:', prompt.substring(0, 1000) + '...')
  
  try {
    // Use external API URL if available, fallback to internal
    const apiUrl = process.env.EH_API_URL || process.env.API_BASE_URL || 'http://localhost:3335'
    
    const modelId = "gemini-2.5-flash" //"ft:gpt-4.1-nano-2025-04-14:jgwill:coaia250709n1b3:BrWkpMDi"
    
    console.log(`🤖 Using model: ${modelId}`)
    
    const response = await fetch(`${apiUrl}/api/ai`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${writerToken() ?? ""}`
      },
      body: JSON.stringify({
        modelId,
        prompt,
        maxTokens,
        temperature: 0.4
      })
    })
    
    if (!response.ok) {
      throw new Error(`AI API error: ${response.status} - ${response.statusText}`)
    }
    
    const aiData = await response.json()
    const generatedText = aiData.choices?.[0]?.text || 'No story generated'
    
    console.log('✅ AI Response:', {
      model: modelId,
      responseLength: generatedText.length,
      first100Chars: generatedText.substring(0, 100),
      finishReason: aiData.choices?.[0]?.finish_reason
    })
    
    // Check if the AI actually used the content or generated something completely different
    const contentKeywords = ['Mia', 'Sanctuaire', 'Ludique', 'sanctuaire', 'ludique', 'bascule', 'géométriques', 'constellations']
    const hasContentKeywords = contentKeywords.some(keyword => 
      generatedText.toLowerCase().includes(keyword.toLowerCase())
    )
    
    // Also check if the response is too generic (contains business/strategy keywords)
    const genericKeywords = ['business', 'strategy', 'financial', 'crisis', 'startup', 'corporate', 'executive', 'industry']
    const hasGenericKeywords = genericKeywords.some(keyword => 
      generatedText.toLowerCase().includes(keyword.toLowerCase())
    )
    
    // Temporarily disable content detection to debug
    console.log('🔍 AI Response Analysis:', {
      responseLength: generatedText.length,
      hasContentKeywords,
      hasGenericKeywords,
      first200Chars: generatedText.substring(0, 200)
    })
    
    if (!hasContentKeywords || hasGenericKeywords) {
      console.log('⚠️ AI response does not contain expected content keywords or contains generic content, providing fallback')
      // Return a simple retelling of the content as fallback
      return `Generated story:

${contentTexts.substring(0, 1000)}${contentTexts.length > 1000 ? '...' : ''}

This is the actual content from your selected memory keys. The AI model generated a different story, so I'm showing you the original content instead.`
    }
    
    return generatedText
    
  } catch (error) {
    console.error('❌ Story generation failed:', error)
    throw new Error(`Story generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const body = await request.json()
    const { keys, topic, perspective = 'unified', length = 'medium' } = body as StoryRequest
    
    console.log('🎬 Story generation request:', {
      keys: keys?.length || 0,
      topic,
      perspective,
      length,
      selectedKeys: keys
    })
    
    const redis = getRedis()
    
    // Aggregate memory keys
    const keyData = await aggregateKeys(keys, topic, redis)
    
    if (keyData.length === 0) {
      console.log('❌ No relevant keys found for story generation')
      return NextResponse.json(
        { error: 'No relevant keys found for story generation' },
        { status: 404 }
      )
    }
    
    console.log('📖 Content summary for story generation:', {
      totalItems: keyData.length,
      keys: keyData.map(k => k.key),
      contentTypes: keyData.map(k => typeof k.value),
      contentLengths: keyData.map(k => {
        const content = typeof k.value === 'string' ? k.value : JSON.stringify(k.value)
        return content.length
      })
    })
    
    // Debug: Show actual content being sent
    console.log('🔍 Actual content being sent to AI:')
    keyData.forEach((item, index) => {
      console.log(`Item ${index + 1} (${item.key}):`)
      const content = typeof item.value === 'string' ? item.value : JSON.stringify(item.value)
      console.log(content.substring(0, 200) + '...')
    })
    
    // Generate story
    const story = await generateStory(keyData, perspective, length)
    
    console.log('✅ Story generated successfully:', {
      storyLength: story.length,
      perspective,
      length
    })
    
    // Store generated story
    const storyKey = `Story.${topic || 'generated'}.${Date.now()}`
    const storyData = {
      story,
      perspective,
      length,
      sourceKeys: keyData.map(k => k.key),
      generatedAt: new Date().toISOString()
    }
    
    await redis.set(storyKey, JSON.stringify(storyData), { ex: 2592000 }) // 30 days
    
    return NextResponse.json({
      ...storyData,
      storyKey,
      status: 'generated'
    })
    
  } catch (error) {
    console.error('❌ Story generation error:', error)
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
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const { searchParams } = new URL(request.url)
    const action = searchParams.get('action') || 'list'
    
    const redis = getRedis()
    
    if (action === 'list') {
      const storyKeys = await redis.scan('Story.*')
      const stories = []
      
      for (const key of storyKeys.slice(0, 10)) {
        try {
          const value = await redis.get(key)
          if (value) {
            const storyData = JSON.parse(value)
            stories.push({
              key,
              perspective: storyData.perspective,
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
        total: stories.length
      })
    }
    
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    
  } catch (error) {
    console.error('Story generation GET error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
