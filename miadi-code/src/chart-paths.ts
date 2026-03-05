/**
 * Chart File Path Resolution
 * Discovers and resolves coaia-narrative chart file paths
 */

import { existsSync, readdirSync, statSync } from 'fs';
import { join, resolve } from 'path';
import { homedir } from 'os';

/**
 * Resolve chart file path with fallback strategy:
 * 1. Explicit config.coaiaMemoryPath
 * 2. Session-specific: .miadi/sessions/{sessionId}/chart.jsonl
 * 3. Project default: .miadi/chart.jsonl
 * 4. User home: ~/.config/miadi-code/chart.jsonl
 * 5. Auto-detect in project (search for *.jsonl files)
 */
export function resolveChartPath(options: {
  explicitPath?: string;
  sessionId?: string;
  projectRoot?: string;
}): string {
  const { explicitPath, sessionId, projectRoot } = options;

  // 1. Explicit path from config
  if (explicitPath) {
    return resolve(explicitPath);
  }

  const cwd = projectRoot || process.cwd();

  // 2. Session-specific chart
  if (sessionId) {
    const sessionPath = join(cwd, '.miadi', 'sessions', sessionId, 'chart.jsonl');
    if (existsSync(sessionPath)) {
      return sessionPath;
    }
  }

  // 3. Project default
  const projectPath = join(cwd, '.miadi', 'chart.jsonl');
  if (existsSync(projectPath)) {
    return projectPath;
  }

  // 4. User home
  const homePath = join(homedir(), '.config', 'miadi-code', 'chart.jsonl');
  if (existsSync(homePath)) {
    return homePath;
  }

  // 5. Auto-detect in project
  const detected = detectChartInProject(cwd);
  if (detected) {
    return detected;
  }

  // Default: create at project .miadi/chart.jsonl
  return projectPath;
}

/**
 * Detect chart files in project (search for *.jsonl)
 */
function detectChartInProject(projectRoot: string): string | null {
  const searchPaths = [
    join(projectRoot, '.miadi'),
    join(projectRoot, 'charts'),
    join(projectRoot, 'memories'),
    projectRoot,
  ];

  for (const searchPath of searchPaths) {
    if (!existsSync(searchPath)) continue;

    try {
      const files = readdirSync(searchPath);
      const jsonlFiles = files
        .filter(f => f.endsWith('.jsonl'))
        .filter(f => {
          const fullPath = join(searchPath, f);
          return statSync(fullPath).isFile();
        });

      if (jsonlFiles.length > 0) {
        // Prefer files with 'chart' in name
        const chartFile = jsonlFiles.find(f => f.includes('chart'));
        return join(searchPath, chartFile || jsonlFiles[0]);
      }
    } catch {
      // Skip directories we can't read
      continue;
    }
  }

  return null;
}

/**
 * Get session-specific chart path (creates directory structure if needed)
 */
export function getSessionChartPath(sessionId: string, projectRoot?: string): string {
  const cwd = projectRoot || process.cwd();
  return join(cwd, '.miadi', 'sessions', sessionId, 'chart.jsonl');
}

/**
 * List all chart files in project
 */
export function listChartFiles(projectRoot?: string): string[] {
  const cwd = projectRoot || process.cwd();
  const charts: string[] = [];

  const searchPaths = [
    join(cwd, '.miadi'),
    join(cwd, '.miadi', 'sessions'),
    join(cwd, 'charts'),
    join(cwd, 'memories'),
  ];

  for (const searchPath of searchPaths) {
    if (!existsSync(searchPath)) continue;

    try {
      const files = readdirSync(searchPath, { recursive: true, withFileTypes: true });
      for (const file of files) {
        if (file.isFile() && file.name.endsWith('.jsonl')) {
          const fullPath = join(file.path || searchPath, file.name);
          charts.push(fullPath);
        }
      }
    } catch {
      // Skip directories we can't read
      continue;
    }
  }

  return charts;
}
