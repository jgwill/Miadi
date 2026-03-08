/**
 * Host Configuration for MiaDi Platform
 * 
 * Detects and provides configuration based on MIADI_HOST_TYPE environment variable.
 * Supports 'cloud' (Vercel deployment) and 'local' (developer machine) modes.
 */

export type HostType = 'cloud' | 'local';

/**
 * Get the current host type from environment
 */
export function getHostType(): HostType {
  const hostType = process.env.MIADI_HOST_TYPE;
  if (hostType === 'cloud') return 'cloud';
  return 'local'; // default to local for safety
}

/**
 * Check if running in cloud mode
 */
export function isCloud(): boolean {
  return getHostType() === 'cloud';
}

/**
 * Check if running in local mode
 */
export function isLocal(): boolean {
  return getHostType() === 'local';
}

/**
 * Host-specific behavioral defaults
 */
export interface HostDefaults {
  /** Whether to log verbose debug information */
  verboseLogging: boolean;
  /** Whether to write logs to filesystem (only local) */
  filesystemLogging: boolean;
  /** Whether to store full webhook payloads in Redis */
  storeFullWebhookPayloads: boolean;
  /** Whether .githook/ triggers execute locally */
  executeGithooks: boolean;
  /** Base URL for the service */
  baseUrl: string;
  /** Redis key TTL multiplier (cloud may want longer retention) */
  ttlMultiplier: number;
}

/**
 * Get host-specific defaults
 */
export function getHostDefaults(): HostDefaults {
  const hostType = getHostType();
  
  if (hostType === 'cloud') {
    return {
      verboseLogging: false,
      filesystemLogging: false,
      storeFullWebhookPayloads: true,
      executeGithooks: false, // cloud doesn't run local scripts
      baseUrl: process.env.VERCEL_URL 
        ? `https://${process.env.VERCEL_URL}` 
        : process.env.BASE_URL || 'https://miadi.vercel.app',
      ttlMultiplier: 1.0,
    };
  }
  
  // Local defaults
  return {
    verboseLogging: true,
    filesystemLogging: true,
    storeFullWebhookPayloads: true,
    executeGithooks: true,
    baseUrl: process.env.BASE_URL || 'http://localhost:3000',
    ttlMultiplier: 0.5, // shorter TTLs locally for dev iteration
  };
}

/**
 * Conditional execution helper - only runs callback in specified host mode
 */
export function whenHost<T>(
  mode: HostType,
  callback: () => T,
  fallback?: T
): T | undefined {
  if (getHostType() === mode) {
    return callback();
  }
  return fallback;
}

/**
 * Log only when verbose logging is enabled for current host
 */
export function hostLog(message: string, ...args: unknown[]): void {
  if (getHostDefaults().verboseLogging) {
    console.log(`[MiaDi:${getHostType()}] ${message}`, ...args);
  }
}
