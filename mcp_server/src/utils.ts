import { ErrorResponse } from './types';

/**
 * Utility functions for the Miadi MCP Server
 */

/**
 * Standardized error handler for MCP tools
 */
export function handleMCPError(error: any, operation: string): never {
  const message = error.message || error.toString();
  console.error(`MCP Tool Error [${operation}]:`, message);
  throw new Error(`${operation} failed: ${message}`);
}

/**
 * Validate required parameters for MCP tools
 */
export function validateRequired(params: Record<string, any>, requiredFields: string[]): void {
  const missing = requiredFields.filter(field => !params[field]);
  if (missing.length > 0) {
    throw new Error(`Required parameters missing: ${missing.join(', ')}`);
  }
}

/**
 * Sanitize input parameters to prevent injection
 */
export function sanitizeInput(input: string): string {
  if (typeof input !== 'string') return input;
  
  // Basic sanitization - remove potentially dangerous characters
  return input
    .replace(/[<>]/g, '') // Remove HTML tags
    .replace(/['"]/g, '') // Remove quotes
    .trim();
}

/**
 * Format timestamp for consistent output
 */
export function formatTimestamp(date?: Date): string {
  return (date || new Date()).toISOString();
}

/**
 * Check if a value is a valid UUID
 */
export function isValidUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

/**
 * Validate session ID format
 */
export function validateSessionId(sessionId: string): void {
  if (!sessionId) {
    throw new Error('Session ID is required');
  }
  if (!isValidUUID(sessionId)) {
    throw new Error('Session ID must be a valid UUID');
  }
}

/**
 * Parse environment variables with defaults
 */
export function getEnvVar(name: string, defaultValue?: string): string {
  const value = process.env[name];
  if (!value && !defaultValue) {
    throw new Error(`Environment variable ${name} is required`);
  }
  return value || defaultValue!;
}

/**
 * Safe JSON parsing with error handling
 */
export function safeJsonParse(jsonString: string): any {
  try {
    return JSON.parse(jsonString);
  } catch (error) {
    throw new Error(`Invalid JSON format: ${error}`);
  }
}

/**
 * Format API error response for MCP tools
 */
export function formatApiError(error: any): ErrorResponse {
  return {
    error: error.name || 'API Error',
    message: error.message || 'Unknown error occurred',
    code: error.status || error.code || 500
  };
}

/**
 * Validate context variables array
 */
export function validateContextVariables(contextOverrides?: any[]): void {
  if (!contextOverrides) return;
  
  if (!Array.isArray(contextOverrides)) {
    throw new Error('contextOverrides must be an array');
  }
  
  const validTypes = ['location', 'device', 'activity', 'time', 'custom'];
  
  contextOverrides.forEach((context, index) => {
    if (!context.name || !context.type) {
      throw new Error(`Context variable at index ${index} must have 'name' and 'type' properties`);
    }
    
    if (!validTypes.includes(context.type)) {
      throw new Error(`Context variable '${context.name}' has invalid type. Must be one of: ${validTypes.join(', ')}`);
    }
  });
}

/**
 * Log tool usage for debugging
 */
export function logToolUsage(toolName: string, parameters: any): void {
  const logLevel = process.env.LOG_LEVEL || 'info';
  
  if (logLevel === 'debug') {
    console.log(`[MCP Tool] ${toolName}:`, JSON.stringify(parameters, null, 2));
  } else if (logLevel === 'info') {
    console.log(`[MCP Tool] ${toolName} called`);
  }
}

/**
 * Create consistent response format for MCP tools
 */
export function createMCPResponse<T>(data: T, toolName: string): { content: Array<{ type: "text"; text: string }>; _meta?: { tool: string; timestamp: string } } {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(data, null, 2)
      }
    ],
    _meta: {
      tool: toolName,
      timestamp: formatTimestamp()
    }
  };
}

/**
 * Rate limiting helper (simple in-memory implementation)
 */
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

export function checkRateLimit(identifier: string, maxRequests: number = 100, windowMs: number = 60000): void {
  const now = Date.now();
  const entry = rateLimitMap.get(identifier);
  
  if (!entry || now > entry.resetTime) {
    rateLimitMap.set(identifier, { count: 1, resetTime: now + windowMs });
    return;
  }
  
  if (entry.count >= maxRequests) {
    throw new Error(`Rate limit exceeded for ${identifier}. Try again later.`);
  }
  
  entry.count++;
}