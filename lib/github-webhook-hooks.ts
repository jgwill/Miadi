/**
 * GitHub Webhook Local Hooks System
 * Executes local bash scripts in response to GitHub webhook events
 * Analogous to .git/hooks for GitHub webhooks
 */

import { exec } from 'child_process';
import { promises as fs } from 'fs';
import { join } from 'path';
import { trace } from '@/lib/tracer';
import type { AgentFriendlyGitHubEvent } from '@/lib/github-webhook-etl';
import { getTimeoutForEvent } from './github-webhook-timeouts';

export interface HookExecutionResult {
  hook: string;
  eventType: string;
  executed: boolean;
  success: boolean;
  output?: string;
  error?: string;
  executionTime: number;
}

export class GitHubWebhookHooks {
  /** Read when a hook runs, not when this file is loaded: a test that leaves the repository leaves its hooks too (#1516). */
  private static get HOOKS_DIR(): string {
    return join(process.cwd(), '.github-hooks');
  }

  /**
   * Execute hooks for a given GitHub webhook event
   */
  static async executeHooks(
    eventType: string,
    eventId: string,
    structuredKey: string,
    agentData: AgentFriendlyGitHubEvent,
    customEnv: { [key: string]: string } = {} // New parameter
  ): Promise<HookExecutionResult[]> {
    const startTime = Date.now();
    trace('hooks.execute.start', { eventType, eventId });

    try {
      // Check if hooks directory exists
      const hooksExist = await this.hooksDirectoryExists();
      if (!hooksExist) {
        trace('hooks.directory.missing', { path: this.HOOKS_DIR });
        return [];
      }

      // Find applicable hooks
      const hooks = await this.findApplicableHooks(eventType);
      if (hooks.length === 0) {
        trace('hooks.none.found', { eventType });
        return [];
      }

      trace('hooks.found', { eventType, count: hooks.length, hooks });

      // Execute each hook
      const results = await Promise.all(
        hooks.map(hook => this.executeHook(hook, eventType, eventId, structuredKey, agentData, customEnv)) // Pass customEnv
      );

      const totalTime = Date.now() - startTime;
      trace('hooks.execute.complete', {
        eventType,
        totalHooks: results.length,
        successful: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length,
        totalTime,
      });

      return results;
    } catch (error) {
      trace('hooks.execute.error', { eventType, error: String(error) });
      return [];
    }
  }

  /**
   * Return the exec timeout (ms) for the given event type.
   * Delegates to the per-event timeout table so callers and tests can verify
   * the mapping without triggering the full hook execution path.
   */
  static getTimeoutForEvent(eventType: string): number {
    return getTimeoutForEvent(eventType);
  }

  /**
   * Check if hooks directory exists
   */
  private static async hooksDirectoryExists(): Promise<boolean> {
    try {
      await fs.access(this.HOOKS_DIR);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Find hooks applicable to the given event type
   * Returns hooks in priority order:
   * 1. Exact match (e.g., "push")
   * 2. Wildcard hook ("*")
   */
  private static async findApplicableHooks(eventType: string): Promise<string[]> {
    try {
      const files = await fs.readdir(this.HOOKS_DIR);
      const hooks: string[] = [];

      // Check for exact match
      if (files.includes(eventType)) {
        const hookPath = join(this.HOOKS_DIR, eventType);
        if (await this.isExecutable(hookPath)) {
          hooks.push(eventType);
        }
      }

      // Check for wildcard hook
      if (files.includes('*')) {
        const wildcardPath = join(this.HOOKS_DIR, '*');
        if (await this.isExecutable(wildcardPath)) {
          hooks.push('*');
        }
      }

      return hooks;
    } catch (error) {
      trace('hooks.find.error', { error: String(error) });
      return [];
    }
  }

  /**
   * Check if a file is executable
   */
  private static async isExecutable(path: string): Promise<boolean> {
    try {
      const stats = await fs.stat(path);
      // Check if file is executable (mode & 0o111)
      const isExec = (stats.mode & 0o111) !== 0;
      return stats.isFile() && isExec;
    } catch {
      return false;
    }
  }

  /**
   * Execute a single hook script
   */
  private static async executeHook(
    hookName: string,
    eventType: string,
    eventId: string,
    structuredKey: string,
    agentData: AgentFriendlyGitHubEvent,
    customEnv: { [key: string]: string } // New parameter
  ): Promise<HookExecutionResult> {
    const hookPath = join(this.HOOKS_DIR, hookName);
    const startTime = Date.now();

    trace('hook.execute.start', { hook: hookName, eventType, hookPath });

    try {
      // Prepare environment variables
      const env = {
        ...process.env,
        WEBHOOK_EVENT_TYPE: eventType,
        WEBHOOK_EVENT_ID: eventId,
        WEBHOOK_STRUCTURED_KEY: structuredKey,
        WEBHOOK_REPOSITORY: agentData.repository.fullName,
        WEBHOOK_REPOSITORY_DESCRIPTION: agentData.repository.description || '',
        WEBHOOK_TIMESTAMP: agentData.timestamp,
        WEBHOOK_SENDER: agentData.sender.login,
        WEBHOOK_ACTION: agentData.action || '',
        ...customEnv, // Merge customEnv
      };

      // Prepare payload (full agent-friendly data)
      const payload = JSON.stringify(agentData, null, 2);

      // Execute hook with payload via stdin
      const result = await new Promise<{ stdout: string; stderr: string }>((resolve, reject) => {
        const child = exec(
          hookPath,
          {
            env,
            cwd: process.cwd(),
            timeout: getTimeoutForEvent(eventType), // per-event timeout
            maxBuffer: 1024 * 1024, // 1MB buffer
          },
          (error, stdout, stderr) => {
            if (error) {
              reject(error);
            } else {
              resolve({ stdout, stderr });
            }
          }
        );

        // Send payload to stdin
        if (child.stdin) {
          child.stdin.write(payload);
          child.stdin.end();
        }
      });

      const executionTime = Date.now() - startTime;

      trace('hook.execute.success', {
        hook: hookName,
        eventType,
        executionTime,
        outputLength: result.stdout.length,
      });

      return {
        hook: hookName,
        eventType,
        executed: true,
        success: true,
        output: result.stdout,
        error: result.stderr || undefined,
        executionTime,
      };
    } catch (error: any) {
      const executionTime = Date.now() - startTime;

      trace('hook.execute.failed', {
        hook: hookName,
        eventType,
        error: error.message,
        executionTime,
      });

      return {
        hook: hookName,
        eventType,
        executed: true,
        success: false,
        error: error.message || String(error),
        executionTime,
      };
    }
  }

  /**
   * Get list of installed hooks
   */
  static async listHooks(): Promise<string[]> {
    try {
      const exists = await this.hooksDirectoryExists();
      if (!exists) {
        return [];
      }

      const files = await fs.readdir(this.HOOKS_DIR);
      const hooks: string[] = [];

      for (const file of files) {
        // Skip README and hidden files
        if (file.startsWith('.') || file === 'README.md') {
          continue;
        }

        const hookPath = join(this.HOOKS_DIR, file);
        if (await this.isExecutable(hookPath)) {
          hooks.push(file);
        }
      }

      return hooks.sort();
    } catch (error) {
      trace('hooks.list.error', { error: String(error) });
      return [];
    }
  }

  /**
   * Get hooks directory path
   */
  static getHooksDirectory(): string {
    return this.HOOKS_DIR;
  }
}
