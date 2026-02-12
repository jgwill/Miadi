/**
 * Structural Tension Interface (STI) Dashboard
 * A TUI for visualizing and managing Structural Tension Charts.
 */

import chalk from 'chalk';
import Enquirer from 'enquirer';
import { getSTCClient } from './stc/workspace-client.js';
import { STCChart } from './stc/stc-types.js';
import { execSync } from 'child_process';
import { createInterface } from 'readline';

const { prompt } = Enquirer;

export class StructuralTensionDashboard {
  private client = getSTCClient();
  private currentChart: STCChart | null = null;
  private currentRepo: string | null = null;
  private isRunning: boolean = false;
  private errorMessage: string | null = null;
  private statusMessage: string | null = null;
  private isTTY: boolean = process.stdin.isTTY ?? false;

  constructor(repo?: string) {
    this.currentRepo = repo || null;
  }

  /**
   * Starts the dashboard loop.
   */
  public async start(): Promise<void> {
    this.isRunning = true;
    
    // Auto-detect repo if not provided
    if (!this.currentRepo) {
        this.currentRepo = this.detectRepositoryFromPath(process.cwd()) ?? null;
    }

    if (!this.currentRepo) {
        console.log(chalk.red('\n❌ Auto-detection failed.'));
        console.log(chalk.dim('Please run in a git repository with a GitHub remote.'));
        return;
    }

    // Health Check
    const isHealthy = await this.client.healthCheck();
    if (!isHealthy) {
        console.log(chalk.red(`\n❌ Miadi Platform not reachable at ${this.client.getBaseUrl()}`));
        console.log(chalk.dim('Please ensure "npm run dev" is running in the background.'));
        return;
    }

    // Check for TTY
    if (!this.isTTY) {
        console.log(chalk.yellow('\n⚠️  Dashboard requires an interactive terminal.'));
        console.log(chalk.dim('The /dashboard command uses interactive menus that need a TTY.'));
        console.log(chalk.dim('Run miadi-code directly (not through a pipe) to use the dashboard.'));
        console.log('');
        // Show a read-only view instead
        await this.refreshData();
        this.renderReadOnly();
        return;
    }

    // Initial fetch
    await this.refreshData();
    
    // Main Loop
    while (this.isRunning) {
        try {
            this.render();
            await this.showMenu();
        } catch (e: any) {
            // Handle cancellations or interrupts
            if (!this.isRunning) break;
            if (e.message?.includes('prompt') || e.message?.includes('cancelled')) {
                this.isRunning = false;
                break;
            }
            this.statusMessage = chalk.yellow('Action cancelled.');
        }
    }

    console.clear();
    console.log(chalk.dim('Exiting Structural Tension Interface...'));
  }

  /**
   * Render a read-only view when not in TTY mode
   */
  private renderReadOnly(): void {
    this.renderHeader();
    
    if (this.errorMessage) {
        console.log('\n' + chalk.bgRed.white.bold(` ERROR: ${this.errorMessage} `));
    } else {
        this.renderTensionField();
        this.renderFooter();
    }
    console.log('\n' + chalk.dim('Use /stc commands to interact with charts in non-TTY mode.'));
  }

  private async refreshData(): Promise<void> {
    if (!this.currentRepo) return;
    
    try {
        const result = await this.client.listCharts(this.currentRepo);
        if (result.success && result.data?.charts && result.data.charts.length > 0) {
            const rawChart = result.data.charts[0] as any;
            
            // DATA ADAPTER: Map FullWorkspaceChart (server) to STCChart (UI)
            this.currentChart = {
                id: rawChart.chartId || 'unknown',
                desiredOutcome: rawChart.desiredOutcome?.observations?.[0] || 'No Goal Set',
                currentReality: rawChart.currentReality?.observations || [],
                actionSteps: (rawChart.actions || []).map((a: any) => ({
                    id: a.name,
                    description: a.observations?.[0] || 'No description',
                    completed: !!a.metadata?.completionStatus,
                    createdAt: a.metadata?.createdAt || new Date().toISOString()
                })),
                narrativeBeats: (rawChart.narrativeBeats || []).map((b: any) => ({
                    id: b.name,
                    description: b.metadata?.narrative?.description || b.observations?.[0] || 'No description',
                    act: b.metadata?.act,
                    drammaticType: b.metadata?.type_dramatic,
                    createdAt: b.metadata?.createdAt || new Date().toISOString()
                })),
                progress: this.calculateProgress(rawChart.actions || []),
                createdAt: rawChart.chartEntity?.metadata?.createdAt || new Date().toISOString(),
                updatedAt: rawChart.chartEntity?.metadata?.updatedAt || new Date().toISOString()
            };
            
            this.errorMessage = null;
        } else if (!result.success) {
            this.errorMessage = `Server Error: ${result.error}`;
        } else {
            this.errorMessage = 'No active chart found. Run /stc sync first.';
        }
    } catch (error: any) {
        this.errorMessage = `Connection Error: ${error.message}`;
    }
  }

  private calculateProgress(actions: any[]): number {
      if (!actions || actions.length === 0) return 0;
      const completed = actions.filter(a => a.metadata?.completionStatus).length;
      return completed / actions.length;
  }

  private detectRepositoryFromPath(projectRoot: string): string | undefined {
    try {
      const remote = execSync('git remote get-url origin', {
        cwd: projectRoot,
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe'],
      }).trim();

      const match = remote.match(/github\.com[:/]([^/]+\/[^/.]+)/);
      if (match) {
        return match[1].replace(/\.git$/, '');
      }
    } catch { /* ignore */ }
    return undefined;
  }

  private render(): void {
    console.clear();
    this.renderHeader();
    
    if (this.errorMessage) {
        console.log('\n' + chalk.bgRed.white.bold(` ERROR: ${this.errorMessage} `));
    } else {
        this.renderTensionField();
        this.renderFooter();
    }

    if (this.statusMessage) {
        console.log('\n' + chalk.cyan(` ✨ ${this.statusMessage}`));
        this.statusMessage = null; // Clear after render
    }
    console.log('\n');
  }

  private renderHeader(): void {
    let title = 'No Active Goal';
    if (this.currentChart?.desiredOutcome) {
        const outcome = this.currentChart.desiredOutcome as any;
        if (typeof outcome === 'string') {
            try {
                if (outcome.trim().startsWith('{')) {
                    const parsed = JSON.parse(outcome);
                    title = parsed.observations?.[0] || parsed.name || outcome;
                } else { title = outcome; }
            } catch { title = outcome; }
        } else {
            title = outcome.observations?.[0] || outcome.name || outcome.text || JSON.stringify(outcome);
        }
    }
    const width = process.stdout.columns || 80;
    console.log(chalk.bgCyan.black.bold(this.centerText(' STRUCTURAL TENSION INTERFACE ', width)));
    console.log(chalk.gray('━'.repeat(width)));
    console.log(chalk.bold.green(` 🎯 DESIRED OUTCOME: ${title}`));
    console.log(chalk.gray('━'.repeat(width)));
  }

  private renderTensionField(): void {
    console.log('\n');
    const progress = this.currentChart?.progress || 0;
    const barWidth = 40;
    const filled = Math.round(progress * barWidth);
    const empty = barWidth - filled;
    const bar = '█'.repeat(filled) + chalk.gray('░'.repeat(empty));
    
    console.log(` 🚀 PATH PROGRESS: [${chalk.cyan(bar)}] ${Math.round(progress * 100)}%`);
    console.log('\n');

    console.log(chalk.bold(' 🗺️  PATH OF LEAST RESISTANCE (Latest Action Steps):'));
    if (this.currentChart?.actionSteps && Array.isArray(this.currentChart.actionSteps) && this.currentChart.actionSteps.length > 0) {
        // Show latest 10 actions, newest first
        const latestActions = [...this.currentChart.actionSteps].reverse().slice(0, 10);
        latestActions.forEach(step => {
            const icon = step.completed ? chalk.green('✅') : chalk.yellow('⏳');
            const desc = step.completed ? chalk.dim(step.description) : step.description;
            console.log(`   ${icon} ${desc}`);
        });
        if (this.currentChart.actionSteps.length > 10) console.log(chalk.dim('   ... (and ' + (this.currentChart.actionSteps.length - 10) + ' more)'));
    } else {
        console.log(chalk.dim('   No action steps defined.'));
    }

    if (this.currentChart?.narrativeBeats && Array.isArray(this.currentChart.narrativeBeats) && this.currentChart.narrativeBeats.length > 0) {
        console.log('\n' + chalk.bold(' 🎭 NARRATIVE BEATS (Latest):'));
        [...this.currentChart.narrativeBeats].reverse().slice(0, 3).forEach(beat => {
            console.log(chalk.dim(`   ✨ [Act ${beat.act || '?'}] ${beat.description}`));
        });
    }
    console.log('\n');
  }

  private renderFooter(): void {
    const width = process.stdout.columns || 80;
    console.log(chalk.gray('━'.repeat(width)));
    console.log(chalk.bold.yellow(' 🧱 CURRENT REALITY (Latest):'));
    if (this.currentChart?.currentReality) {
        let reality = this.currentChart.currentReality;
        if (typeof reality === 'string') reality = (reality as string).split('\n').filter(Boolean);
        if (Array.isArray(reality)) {
            reality.slice(-5).reverse().forEach(obs => {
                 console.log(`   👁️  ${obs}`);
            });
        }
    } else {
        console.log(chalk.dim('   No observations recorded.'));
    }
    console.log(chalk.gray('━'.repeat(width)));
  }

  private async showMenu(): Promise<void> {
    const hasChart = !!this.currentChart;
    const hasIncompleteActions = hasChart && 
      this.currentChart!.actionSteps?.some(s => !s.completed);
    
    const choices = [
      { 
        name: 'observe', 
        message: '👁️  Add Observation', 
        hint: hasChart ? 'Add to current reality' : '(no chart loaded)'
      },
      { 
        name: 'action', 
        message: '⚡ Add Action Step', 
        hint: hasChart ? 'Add to path' : '(no chart loaded)'
      },
      { 
        name: 'complete', 
        message: '✅ Complete Action', 
        hint: hasIncompleteActions ? 'Mark step done' : '(no incomplete actions)'
      },
      { name: 'sync', message: '🔄 Sync & Refresh', hint: 'Force file sync' },
      { name: 'quit', message: '❌ Quit Dashboard', hint: 'Return to chat' }
    ];

    const response = await prompt<{ choice: string }>({
        type: 'select',
        name: 'choice',
        message: 'Actions:',
        choices
    });

    switch (response.choice) {
        case 'observe': await this.promptObserve(); break;
        case 'action': await this.promptAction(); break;
        case 'complete': await this.promptComplete(); break;
        case 'sync': 
            this.statusMessage = 'Syncing...';
            this.render();
            await this.client.syncChartWithFiles(this.currentRepo!);
            await this.refreshData(); 
            this.statusMessage = 'Synced.';
            break;
        case 'quit': this.isRunning = false; break;
    }
  }

  private async promptObserve(): Promise<void> {
    // Check prerequisites first
    if (!this.currentChart) {
      this.statusMessage = chalk.yellow('No chart loaded. Run /stc config add first to configure workspace.');
      return;
    }

    const response = await prompt<{ text: string }>({
        type: 'input',
        name: 'text',
        message: 'What do you observe?'
    });
    
    if (response.text && this.currentRepo) {
        this.statusMessage = 'Saving observation...';
        this.render();
        const res = await this.client.addObservation({ repository: this.currentRepo, observation: response.text });
        if (res.success) {
            await this.client.syncChartWithFiles(this.currentRepo);
            await new Promise(r => setTimeout(r, 1500));
            await this.refreshData();
            this.statusMessage = 'Observation recorded.';
        } else {
            this.errorMessage = `Failed to save: ${res.error}`;
        }
    }
  }

  private async promptAction(): Promise<void> {
    // Check prerequisites first
    if (!this.currentChart) {
      this.statusMessage = chalk.yellow('No chart loaded. Run /stc config add first to configure workspace.');
      return;
    }

    const response = await prompt<{ text: string }>({
        type: 'input',
        name: 'text',
        message: 'Next action step?'
    });
    
    if (response.text && this.currentRepo) {
        this.statusMessage = 'Adding action step...';
        this.render();
        const res = await this.client.addAction({ repository: this.currentRepo, actionDescription: response.text });
        if (res.success) {
            await this.client.syncChartWithFiles(this.currentRepo);
            await new Promise(r => setTimeout(r, 1500));
            await this.refreshData();
            this.statusMessage = 'Action step added.';
        } else {
            this.errorMessage = `Failed to add action: ${res.error}`;
        }
    }
  }

  private async promptComplete(): Promise<void> {
    if (!this.currentRepo || !this.currentChart?.actionSteps?.length) return;
    const incomplete = this.currentChart.actionSteps.filter(s => !s.completed);
    if (incomplete.length === 0) return;

    const response = await prompt<{ actionDesc: string }>({
        type: 'select',
        name: 'actionDesc',
        message: 'Mark complete:',
        choices: incomplete.map(s => s.description)
    });

    if (response.actionDesc) {
        this.statusMessage = 'Completing action...';
        this.render();
        const res = await this.client.completeAction(this.currentRepo, response.actionDesc);
        if (res.success) {
            await this.client.syncChartWithFiles(this.currentRepo);
            await new Promise(r => setTimeout(r, 1500));
            await this.refreshData();
            this.statusMessage = 'Action completed.';
        } else {
            this.errorMessage = `Failed to complete: ${res.error}`;
        }
    }
  }

  private centerText(text: string, width: number): string {
    const padding = Math.max(0, Math.floor((width - text.length) / 2));
    return ' '.repeat(padding) + text + ' '.repeat(padding);
  }
}
