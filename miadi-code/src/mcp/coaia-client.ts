/**
 * COAIA-Narrative MCP Client for Miadi-Code
 * Provides structural tension charts and narrative beat functionality
 */

import {
  CoaiaChart,
  CoaiaActionStep,
  NarrativeBeat,
  Universe
} from '../types.js';
import { Client } from '@modelcontextprotocol/sdk';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { spawn } from 'child_process';
import path from 'path';

// ═══════════════════════════════════════════════════════════════════
// COAIA Memory Interface (works with coaia-narrative MCP)
// ═══════════════════════════════════════════════════════════════════

export interface CoaiaClient {
  // Chart operations
  listActiveCharts(): Promise<any[]>;
  createChart(name: string, desiredOutcome: string, currentReality: string): Promise<any>;
  getChart(chartId: string): Promise<any | null>;

  // Action step operations
  addActionStep(chartId: string, description: string, dueDate?: string): Promise<any>;
  markActionComplete(chartId: string, stepId: string): Promise<void>;
  telescopeActionStep(chartId: string, stepId: string): Promise<any>;

  // Narrative beat operations
  createNarrativeBeat(params: CreateBeatParams): Promise<any>;
  listNarrativeBeats(chartId?: string): Promise<any[]>;
  disconnect(): void;
}

export interface CreateBeatParams {
  chartId: string;
  description: string;
  act: number;
  drammaticType: string;
  universes: Universe[];
  fourDirections?: {
    north_vision?: string;
    east_intention?: string;
    south_emotion?: string;
    west_introspection?: string;
  };
}

// ═══════════════════════════════════════════════════════════════════
// Remote MCP COAIA Client
// ═══════════════════════════════════════════════════════════════════

export class RemoteCoaiaClient implements CoaiaClient {
    private client: Client;
    private serverProcess: import('child_process').ChildProcess;

    constructor(serverCommand: string, serverArgs: string[], serverCwd: string) {
        this.serverProcess = spawn(serverCommand, serverArgs, {
            stdio: ['pipe', 'pipe', 'pipe'],
            cwd: serverCwd,
            shell: true // Use shell to handle npx correctly on different systems
        });

        const transport = new StdioClientTransport(this.serverProcess);
        this.client = new Client({
            transport,
            serverInfo: {
                name: 'coaia-narrative',
                version: '0.10.1', // This can be updated on handshake
            }
        });

        this.serverProcess.stderr?.on('data', (data) => {
            // console.error(`coaia-narrative server stderr: ${data}`);
        });

        this.serverProcess.on('exit', (code) => {
            // console.log(`coaia-narrative server exited with code ${code}`);
        });
    }

    private async callTool(name: string, args: Record<string, any>): Promise<any> {
        const response = await this.client.tools.call(name, args);
        if (response.isError || !response.content || response.content.length === 0 || response.content[0].type !== 'text') {
            const errorText = (response.content && response.content[0]?.type === 'text') ? response.content[0].text : `Failed to call tool: ${name}`;
            throw new Error(errorText);
        }
        try {
            return JSON.parse(response.content[0].text);
        } catch (e) {
            // If it's not JSON, return the raw text.
            return response.content[0].text;
        }
    }

    async listActiveCharts(): Promise<any[]> {
        return this.callTool('list_active_charts', {});
    }

    disconnect() {
        this.serverProcess.kill();
    }

    // Implement other methods as needed, following the pattern above.
    async createChart(name: string, desiredOutcome: string, currentReality: string): Promise<any> { throw new Error("Method not implemented."); }
    async getChart(chartId: string): Promise<any | null> { throw new Error("Method not implemented."); }
    async addActionStep(chartId: string, description: string, dueDate?: string): Promise<any> { throw new Error("Method not implemented."); }
    async markActionComplete(chartId: string, stepId: string): Promise<void> { throw new Error("Method not implemented."); }
    async telescopeActionStep(chartId: string, stepId: string): Promise<any> { throw new Error("Method not implemented."); }
    async createNarrativeBeat(params: CreateBeatParams): Promise<any> { throw new Error("Method not implemented."); }
    async listNarrativeBeats(chartId?: string): Promise<any[]> { throw new Error("Method not implemented."); }
}


// ═══════════════════════════════════════════════════════════════════
// Global Client Instance
// ═══════════════════════════════════════════════════════════════════

let globalClient: CoaiaClient | null = null;

export function getCoaiaClient(): CoaiaClient {
  if (!globalClient) {
    // This command is based on the coaia-narrative/.gemini/settings.json file
    const serverCommand = 'npx';
    // Resolve the path relative to the script's location
    const serverPath = path.resolve('/a/src/coaia-narrative');
    const memoryPath = path.resolve(serverPath, 'samples/kotd-251001a.jsonl');
    
    const serverArgs = [
        'coaia-narrative',
        '--memory-path',
        memoryPath
    ];

    globalClient = new RemoteCoaiaClient(serverCommand, serverArgs, serverPath);
  }
  return globalClient;
}

export function setCoaiaClient(client: CoaiaClient): void {
  globalClient = client;
}