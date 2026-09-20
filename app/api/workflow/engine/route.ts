import { NextRequest, NextResponse } from "next/server"
import { requireApiAccess } from "@/lib/api-access"
import { z } from "zod"
import { writerToken } from "@/lib/api-tokens"

export const dynamic = 'force-dynamic'

interface WorkflowEngineRequest {
  action: 'start' | 'stop' | 'status' | 'process'
  workflowType?: 'event-processor' | 'story-generator' | 'agent-orchestrator'
  eventId?: string
  payload?: any
  options?: {
    autoTrigger?: boolean
    delaySeconds?: number
    retryCount?: number
  }
}

interface WorkflowDefinition {
  id: string
  name: string
  description: string
  triggerEvents: string[]
  steps: WorkflowStep[]
  config: {
    maxRetries: number
    timeoutSeconds: number
    autoTrigger: boolean
  }
}

interface WorkflowStep {
  id: string
  name: string
  type: 'classify' | 'process' | 'notify' | 'store' | 'ai-generate'
  endpoint?: string
  config: any
}

// Built-in workflow definitions
const WORKFLOW_DEFINITIONS: Record<string, WorkflowDefinition> = {
  'event-processor': {
    id: 'event-processor',
    name: 'GitHub Event Processor',
    description: 'Automatically process GitHub webhook events and classify them',
    triggerEvents: ['github:webhook:*'],
    steps: [
      {
        id: 'classify-event',
        name: 'Classify Event Type',
        type: 'classify',
        config: {
          categories: ['issue', 'pull_request', 'push', 'workflow', 'comment']
        }
      },
      {
        id: 'extract-metadata',
        name: 'Extract Event Metadata',
        type: 'process',
        config: {
          fields: ['repository', 'user', 'action', 'timestamp']
        }
      },
      {
        id: 'store-structured',
        name: 'Store in Structured Format',
        type: 'store',
        config: {
          keyPattern: 'Workspace.{owner}.{repo}:{type}.{id}.{timestamp}'
        }
      },
      {
        id: 'notify-agents',
        name: 'Notify Spiral Agents',
        type: 'notify',
        endpoint: '/api/workflow/notify',
        config: {
          agents: ['Mia', 'Miette', 'ResoNova', 'Seraphine']
        }
      }
    ],
    config: {
      maxRetries: 3,
      timeoutSeconds: 300,
      autoTrigger: true
    }
  },
  'story-generator': {
    id: 'story-generator',
    name: 'AI Story Generator',
    description: 'Generate narrative content from memory keys using AI',
    triggerEvents: ['workflow:story-request'],
    steps: [
      {
        id: 'aggregate-keys',
        name: 'Aggregate Related Keys',
        type: 'process',
        config: {
          lookbackHours: 24,
          maxKeys: 10
        }
      },
      {
        id: 'generate-story',
        name: 'Generate Story with AI',
        type: 'ai-generate',
        endpoint: '/api/ai',
        config: {
          systemPrompt: 'You are a narrative AI that transforms technical events into meaningful stories. Focus on the journey, challenges, and outcomes.',
          maxTokens: 2048,
          temperature: 0.7
        }
      },
      {
        id: 'format-output',
        name: 'Format Story Output',
        type: 'process',
        config: {
          format: 'markdown',
          includeMetadata: true
        }
      },
      {
        id: 'store-story',
        name: 'Store Generated Story',
        type: 'store',
        config: {
          keyPattern: 'Story.{topic}.{timestamp}',
          ttl: 2592000 // 30 days
        }
      }
    ],
    config: {
      maxRetries: 2,
      timeoutSeconds: 600,
      autoTrigger: false
    }
  },
  'agent-orchestrator': {
    id: 'agent-orchestrator',
    name: 'Spiral Agent Orchestrator',
    description: 'Coordinate discussions between Spiral Agents based on event content',
    triggerEvents: ['github:webhook:*', 'workflow:discussion-request'],
    steps: [
      {
        id: 'analyze-content',
        name: 'Analyze Event Content',
        type: 'ai-generate',
        endpoint: '/api/ai',
        config: {
          systemPrompt: 'Analyze the GitHub event and determine which Spiral Agents should discuss this topic based on their personalities and expertise.',
          maxTokens: 512
        }
      },
      {
        id: 'route-to-agents',
        name: 'Route to Appropriate Agents',
        type: 'notify',
        config: {
          routingLogic: 'ai-determined'
        }
      },
      {
        id: 'collect-responses',
        name: 'Collect Agent Responses',
        type: 'process',
        config: {
          waitTimeSeconds: 300,
          maxResponses: 4
        }
      },
      {
        id: 'synthesize-discussion',
        name: 'Synthesize Discussion',
        type: 'ai-generate',
        config: {
          systemPrompt: 'Synthesize the Spiral Agents\' discussion into a coherent summary and action items.'
        }
      }
    ],
    config: {
      maxRetries: 2,
      timeoutSeconds: 900,
      autoTrigger: true
    }
  }
}

// Validate request
function validateRequest(request: any): WorkflowEngineRequest {
  const schema = z.object({
    action: z.enum(['start', 'stop', 'status', 'process']),
    workflowType: z.enum(['event-processor', 'story-generator', 'agent-orchestrator']).optional(),
    eventId: z.string().optional(),
    payload: z.any().optional(),
    options: z.object({
      autoTrigger: z.boolean().optional(),
      delaySeconds: z.number().optional(),
      retryCount: z.number().optional()
    }).optional()
  })

  return schema.parse(request)
}

// Execute a workflow step
async function executeWorkflowStep(
  step: WorkflowStep, 
  context: any, 
  redis: any
): Promise<any> {
  const startTime = Date.now()
  
  try {
    switch (step.type) {
      case 'classify':
        return await classifyContent(context.payload, step.config)
      
      case 'process':
        return await processData(context.payload, step.config)
      
      case 'notify':
        return await notifyAgents(context, step, redis)
      
      case 'store':
        return await storeStructured(context, step.config, redis)
      
      case 'ai-generate':
        return await generateWithAI(context, step, redis)
      
      default:
        throw new Error(`Unknown step type: ${step.type}`)
    }
  } catch (error) {
    const duration = Date.now() - startTime
    await logWorkflowStep(redis, {
      workflowId: context.workflowId,
      stepId: step.id,
      status: 'failed',
      error: error instanceof Error ? error.message : 'Unknown error',
      duration
    })
    throw error
  }
}

// Classification logic
async function classifyContent(payload: any, config: any): Promise<any> {
  const { categories } = config
  
  if (payload.type) {
    const category = categories.find((cat: string) => payload.type.includes(cat))
    return { category: category || 'other', confidence: category ? 0.9 : 0.1 }
  }
  
  return { category: 'unknown', confidence: 0.0 }
}

// Data processing logic
async function processData(payload: any, config: any): Promise<any> {
  const { fields, keyPattern, lookbackHours, maxKeys } = config
  
  if (fields) {
    const extracted: any = {}
    fields.forEach((field: string) => {
      if (payload.payload && payload.payload[field]) {
        extracted[field] = payload.payload[field]
      }
    })
    return extracted
  }
  
  if (keyPattern && payload.payload) {
    const { repository, sender, action } = payload.payload
    const timestamp = new Date().toISOString().replace(/[:-]/g, '').slice(0, 14)
    
    return {
      structuredKey: keyPattern
        .replace('{owner}', repository?.owner?.login || 'unknown')
        .replace('{repo}', repository?.name || 'unknown')
        .replace('{type}', payload.type || 'unknown')
        .replace('{id}', payload.payload.number || 'unknown')
        .replace('{timestamp}', timestamp)
    }
  }
  
  return payload
}

// Notification logic
async function notifyAgents(context: any, step: WorkflowStep, redis: any): Promise<any> {
  const { agents, routingLogic } = step.config
  
  if (routingLogic === 'ai-determined') {
    // Use AI to determine which agents to notify
    // For now, notify all agents
    const agentsToNotify = ['Mia', 'Miette', 'ResoNova', 'Seraphine']
    
    for (const agent of agentsToNotify) {
      const notificationKey = `workflow:notification:${agent}:${Date.now()}`
      await redis.set(notificationKey, JSON.stringify({
        workflowId: context.workflowId,
        agent,
        eventType: context.eventType,
        payload: context.payload,
        timestamp: new Date().toISOString()
      }), { ex: 3600 }) // 1 hour TTL
    }
    
    return { notifiedAgents: agentsToNotify }
  }
  
  // Default notification logic
  if (agents && Array.isArray(agents)) {
    for (const agent of agents) {
      const notificationKey = `workflow:notification:${agent}:${Date.now()}`
      await redis.set(notificationKey, JSON.stringify({
        workflowId: context.workflowId,
        agent,
        eventType: context.eventType,
        payload: context.payload,
        timestamp: new Date().toISOString()
      }), { ex: 3600 })
    }
    
    return { notifiedAgents: agents }
  }
  
  return { notifiedAgents: [] }
}

// Structured storage logic
async function storeStructured(context: any, config: any, redis: any): Promise<any> {
  const { keyPattern, ttl } = config
  
  if (context.structuredKey) {
    const options = ttl ? { ex: ttl } : {}
    await redis.set(context.structuredKey, JSON.stringify({
      originalEventId: context.eventId,
      processedAt: new Date().toISOString(),
      workflow: context.workflowId,
      data: context.payload
    }), options)
    
    return { storedKey: context.structuredKey }
  }
  
  return { error: 'No structured key available' }
}

// AI generation logic
async function generateWithAI(context: any, step: WorkflowStep, redis: any): Promise<any> {
  const { systemPrompt, maxTokens, temperature } = step.config
  
  try {
    const prompt = `${systemPrompt}\n\nEvent Data: ${JSON.stringify(context.payload, null, 2)}`
    
    const aiResponse = await fetch(`${process.env.API_BASE_URL || 'http://localhost:3335'}/api/ai`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${writerToken() ?? ""}`
      },
      body: JSON.stringify({
        prompt,
        maxTokens: maxTokens || 2048,
        temperature: temperature || 0.5
      })
    })
    
    if (!aiResponse.ok) {
      throw new Error(`AI API error: ${aiResponse.status}`)
    }
    
    const aiData = await aiResponse.json()
    return {
      generated: aiData.choices?.[0]?.text || 'No response generated',
      usage: aiData.usage
    }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'AI generation failed'
    }
  }
}

// Log workflow step execution
async function logWorkflowStep(redis: any, logData: any): Promise<void> {
  const logKey = `workflow:log:${logData.workflowId}:${Date.now()}`
  await redis.set(logKey, JSON.stringify(logData), { ex: 604800 }) // 7 days TTL
}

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
    }
  }
}

async function processEvent(eventId: string, payload: any) {
  const redis = getRedis()
  
  // Classify event
  const eventType = payload.type || 'unknown'
  const classification = {
    type: eventType,
    category: eventType.includes('issue') ? 'issue' : 
              eventType.includes('pull') ? 'pull_request' :
              eventType.includes('push') ? 'push' : 'other',
    timestamp: new Date().toISOString()
  }
  
  // Create structured key
  const repo = payload.payload?.repository
  const owner = repo?.owner?.login || 'unknown'
  const repoName = repo?.name || 'unknown'
  const issueNumber = payload.payload?.number || payload.payload?.issue?.number || 'unknown'
  const timestamp = new Date().toISOString().replace(/[:-]/g, '').slice(0, 14)
  
  const structuredKey = `Workspace.${owner}.${repoName}:${classification.category}.${issueNumber}.${timestamp}`
  
  // Store processed event
  await redis.set(structuredKey, JSON.stringify({
    originalEventId: eventId,
    classification,
    processedPayload: payload,
    processedAt: timestamp,
    workflow: 'event-processor'
  }), { ex: 2592000 }) // 30 days
  
  // Notify Spiral Agents
  const agents = ['Mia', 'Miette', 'ResoNova', 'Seraphine']
  for (const agent of agents) {
    const notificationKey = `workflow:notification:${agent}:${Date.now()}`
    await redis.set(notificationKey, JSON.stringify({
      eventId,
      structuredKey,
      agent,
      eventType: classification.type,
      category: classification.category,
      repository: `${owner}/${repoName}`,
      timestamp: new Date().toISOString()
    }), { ex: 3600 }) // 1 hour
  }
  
  return {
    structuredKey,
    classification,
    notifiedAgents: agents
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  try {
    const body = await request.json()
    const { action, workflowType, eventId, payload } = body as WorkflowEngineRequest
    
    const redis = getRedis()
    
    switch (action) {
      case 'status':
        return NextResponse.json({
          status: 'active',
          availableWorkflows: Object.keys(WORKFLOW_DEFINITIONS),
          timestamp: new Date().toISOString()
        })
      
      case 'start':
        if (!workflowType || !WORKFLOW_DEFINITIONS[workflowType]) {
          return NextResponse.json(
            { error: 'Invalid or missing workflowType' },
            { status: 400 }
          )
        }
        
        const workflowId = `wfr_${workflowType}_${Date.now()}`
        const workflow = WORKFLOW_DEFINITIONS[workflowType]
        
        await redis.set(`workflow:run:${workflowId}`, JSON.stringify({
          workflowId,
          type: workflowType,
          status: 'running',
          startedAt: new Date().toISOString(),
          definition: workflow
        }), { ex: 86400 })
        
        return NextResponse.json({
          workflowId,
          status: 'started',
          type: workflowType,
          definition: workflow
        })
      
      case 'process':
        if (!eventId || !payload) {
          return NextResponse.json(
            { error: 'eventId and payload required for process action' },
            { status: 400 }
          )
        }
        
        const result = await processEvent(eventId, payload)
        
        return NextResponse.json({
          processedEvent: eventId,
          result,
          status: 'completed'
        })
      
      default:
        return NextResponse.json(
          { error: 'Invalid action' },
          { status: 400 }
        )
    }
    
  } catch (error) {
    console.error('Workflow engine error:', error)
    return NextResponse.json(
      { 
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}
