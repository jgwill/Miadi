export interface OpenAIModelConfig {
  id: string
  name: string
  apiKey: string
  baseUrl?: string
  organization?: string
  maxTokens?: number
  temperature?: number
  isDefault?: boolean
}

export interface OpenAIRequest {
  modelId: string
  prompt: string
  maxTokens?: number
  temperature?: number
  stream?: boolean
}

export interface OpenAIResponse {
  id: string
  model: string
  choices: {
    text: string
    index: number
    finish_reason: string
  }[]
  usage?: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
  }
  error?: {
    message: string
    type: string
    code?: string
  }
}
