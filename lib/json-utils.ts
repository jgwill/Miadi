/**
 * JSON utilities for enhanced JSON display and editing
 */

export interface JsonValidationResult {
  isValid: boolean
  parsed?: any
  error?: string
  canAutoFix?: boolean
  autoFixed?: string
}

/**
 * Detect if content is JSON
 */
export function isJsonContent(content: string): boolean {
  if (!content || typeof content !== 'string') return false
  
  const trimmed = content.trim()
  return (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
         (trimmed.startsWith('[') && trimmed.endsWith(']'))
}

/**
 * Extract JSON from markdown-wrapped content
 * Handles legacy API clients that store JSON inside markdown value property
 */
export function extractJsonFromMarkdown(content: string): string | null {
  if (!content) return null
  
  try {
    // Try to parse as JSON first
    const parsed = JSON.parse(content)
    
    // Check if it has a 'value' property that might contain the real JSON
    if (parsed && typeof parsed === 'object' && parsed.value) {
      if (typeof parsed.value === 'string') {
        // Try to parse the value as JSON
        try {
          JSON.parse(parsed.value)
          return parsed.value
        } catch {
          // If value is not JSON, return the original
          return content
        }
      } else if (typeof parsed.value === 'object') {
        // Value is already an object, stringify it
        return JSON.stringify(parsed.value, null, 2)
      }
    }
    
    return content
  } catch {
    return null
  }
}

/**
 * Validate and attempt to auto-fix JSON
 */
export function validateAndFixJson(content: string): JsonValidationResult {
  if (!content || typeof content !== 'string') {
    return { isValid: false, error: 'Empty content' }
  }
  
  const trimmed = content.trim()
  
  try {
    const parsed = JSON.parse(trimmed)
    return { isValid: true, parsed }
  } catch (error) {
    // Attempt auto-fixes
    const autoFixAttempts = [
      // Fix trailing commas
      () => trimmed.replace(/,(\s*[}\]])/g, '$1'),
      // Fix single quotes to double quotes
      () => trimmed.replace(/'/g, '"'),
      // Fix unquoted keys
      () => trimmed.replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":'),
      // Fix missing quotes around string values
      () => trimmed.replace(/:\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*([,}])/g, ': "$1"$2'),
    ]
    
    for (const fix of autoFixAttempts) {
      try {
        const fixed = fix()
        const parsed = JSON.parse(fixed)
        return {
          isValid: true,
          parsed,
          canAutoFix: true,
          autoFixed: fixed
        }
      } catch {
        continue
      }
    }
    
    return {
      isValid: false,
      error: error instanceof Error ? error.message : 'Invalid JSON',
      canAutoFix: false
    }
  }
}

/**
 * Format JSON with proper indentation and syntax highlighting classes
 */
export function formatJsonWithHighlighting(obj: any): string {
  return JSON.stringify(obj, null, 2)
}

/**
 * Clean up legacy JSON format (extract from markdown wrapper)
 */
export function cleanupLegacyJson(content: string): string {
  const extracted = extractJsonFromMarkdown(content)
  if (extracted && extracted !== content) {
    return extracted
  }
  return content
}

/**
 * Detect JSON content type and structure
 */
export function analyzeJsonContent(content: string): {
  isJson: boolean
  isWrappedInMarkdown: boolean
  hasValueProperty: boolean
  structure: 'object' | 'array' | 'primitive' | 'unknown'
  depth: number
} {
  const isJson = isJsonContent(content)
  let isWrappedInMarkdown = false
  let hasValueProperty = false
  let structure: 'object' | 'array' | 'primitive' | 'unknown' = 'unknown'
  let depth = 0
  
  if (isJson) {
    try {
      const parsed = JSON.parse(content)
      
      if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed)) {
          structure = 'array'
        } else {
          structure = 'object'
          hasValueProperty = 'value' in parsed
          
          // Check if this might be a markdown wrapper
          if (hasValueProperty && typeof parsed.value === 'string') {
            try {
              JSON.parse(parsed.value)
              isWrappedInMarkdown = true
            } catch {
              // Not wrapped
            }
          }
        }
        
        depth = calculateJsonDepth(parsed)
      } else {
        structure = 'primitive'
      }
    } catch {
      // Not valid JSON
    }
  }
  
  return {
    isJson,
    isWrappedInMarkdown,
    hasValueProperty,
    structure,
    depth
  }
}

/**
 * Calculate the depth of a JSON object
 */
function calculateJsonDepth(obj: any): number {
  if (obj === null || typeof obj !== 'object') return 0
  
  if (Array.isArray(obj)) {
    return obj.length > 0 ? 1 + Math.max(...obj.map(calculateJsonDepth)) : 1
  }
  
  const keys = Object.keys(obj)
  if (keys.length === 0) return 1
  
  return 1 + Math.max(...keys.map(key => calculateJsonDepth(obj[key])))
} 