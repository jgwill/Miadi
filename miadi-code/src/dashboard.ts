/**
 * Structural Tension Interface (STI) Dashboard
 * A TUI for visualizing and managing Structural Tension Charts.
 */

import chalk from 'chalk';
import Enquirer from 'enquirer';
import { getSTCClient } from './stc/workspace-client.js';
import { STCChart, STCActionStep } from './stc/stc-types.js';
import { execSync } from 'child_process';

// Enquirer types
const { prompt } = Enquirer;

export class StructuralTensionDashboard {
  private client = getSTCClient();
  private currentChart: STCChart | null = null;
  private currentRepo: string | null = null;
  private refreshInterval: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;
  private isPrompting: boolean = false;

  constructor(repo?: string) {
    this.currentRepo = repo || null;
  }

  /**
   * Starts the dashboard loop.
   */
  public async start(): Promise<void> {
    this.isRunning = true;
    console.clear();
    
    // Auto-detect repo if not provided
    if (!this.currentRepo) {
        this.currentRepo = this.detectRepositoryFromPath(process.cwd()) ?? null;
    }

    if (!this.currentRepo) {
        console.log(chalk.yellow('No repository specified and auto-detection failed.'));
        console.log(chalk.dim('Please run in a git repository with a GitHub remote.'));
        this.stop();
        return;
    }
    
    console.log(chalk.cyan(`Connecting to Miadi Platform for ${this.currentRepo}...`));

    // Initial fetch
    await this.refreshData();
    
    if (!this.currentChart) {
        console.log(chalk.yellow('\nNo active chart found for this repository.'));
        console.log(chalk.dim('Initialize one with: /stc sync'));
        this.stop();
        return;
    }

    this.render();

    // Start refresh loop
    this.scheduleRefresh();

    // Input loop
    await this.inputLoop();
  }

  private scheduleRefresh(): void {
    if (this.refreshInterval) clearTimeout(this.refreshInterval);
    
    this.refreshInterval = setTimeout(() => {
        if (this.isRunning && !this.isPrompting) {
            this.refreshData().then(() => {
                this.render();
                this.scheduleRefresh();
            });
        } else if (this.isRunning) {
            // Try again later if prompting
            this.scheduleRefresh();
        }
    }, 30000);
  }

  public stop(): void {
    this.isRunning = false;
    if (this.refreshInterval) clearTimeout(this.refreshInterval);
    process.stdin.setRawMode(false);
    process.stdin.pause();
  }

  private async refreshData(): Promise<void> {
    if (!this.currentRepo) return;
    
    try {
        const result = await this.client.listCharts(this.currentRepo);
        if (result.success && result.data?.charts && result.data.charts.length > 0) {
            this.currentChart = result.data.charts[0];
        }
    } catch (error) {
        // Keep previous chart if fetch fails
    }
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
    } catch {
      // Ignore errors
    }
    return undefined;
  }

  private render(): void {
    if (!this.isRunning || this.isPrompting) return;
    console.clear();

    this.renderHeader();
    this.renderTensionField();
    this.renderFooter();
  }

  private renderHeader(): void {
    let title = 'No Active Goal';
    if (this.currentChart?.desiredOutcome) {
        const outcome = this.currentChart.desiredOutcome as any;
        
        if (typeof outcome === 'string') {
            try {
                // Try to parse if it looks like JSON
                if (outcome.trim().startsWith('{')) {
                    const parsed = JSON.parse(outcome);
                    title = parsed.observations?.[0] || parsed.name || outcome;
                } else {
                    title = outcome;
                }
            } catch {
                title = outcome;
            }
        } else {
            // Handle object directly
            title = outcome.observations?.[0] || 
                   outcome.name || 
                   outcome.text || 
                   outcome.content || 
                   JSON.stringify(outcome);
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
    
    // Progress Bar
    const progress = this.currentChart?.progress || 0;
    const barWidth = 40;
    const filled = Math.round(progress * barWidth);
    const empty = barWidth - filled;
    const bar = '█'.repeat(filled) + chalk.gray('░'.repeat(empty));
    
    console.log(` 🚀 PATH PROGRESS: [${chalk.cyan(bar)}] ${Math.round(progress * 100)}%`);
    console.log('\n');

    // Action Steps (The Path)
    console.log(chalk.bold(' 🗺️  PATH OF LEAST RESISTANCE (Action Steps):'));
    if (this.currentChart?.actionSteps && Array.isArray(this.currentChart.actionSteps)) {
        this.currentChart.actionSteps.forEach(step => {
            const icon = step.completed ? '✅' : '⏳';
            console.log(`   ${icon} ${step.description}`);
        });
    }
    console.log('\n');
  }

  private renderFooter(): void {
    const width = process.stdout.columns || 80;
    console.log(chalk.gray('━'.repeat(width)));
    
    // Current Reality
    console.log(chalk.bold.yellow(' 🧱 CURRENT REALITY:'));
    if (this.currentChart?.currentReality) {
        let reality = this.currentChart.currentReality;
        if (typeof reality === 'string') {
            reality = (reality as string).split('\n').filter(Boolean);
        }
        
        if (Array.isArray(reality)) {
            reality.slice(-3).forEach(obs => {
                 console.log(`   👁️  ${obs}`);
            });
        }
    }
    console.log(chalk.gray('━'.repeat(width)));
    console.log(chalk.dim(' [q]uit | [r]efresh | [o]bserve | [a]ction | [c]omplete | [h]elp'));
  }

  private centerText(text: string, width: number): string {
    const padding = Math.max(0, Math.floor((width - text.length) / 2));
    return ' '.repeat(padding) + text + ' '.repeat(padding);
  }

  private async inputLoop(): Promise<void> {
    const { stdin } = process;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    return new Promise<void>((resolve) => {
        stdin.on('data', async (key: string) => {
            if (this.isPrompting) return; // Ignore input while prompting

            // Quit
            if (key === 'q' || key === '\u0003') { 
                this.stop();
                resolve();
                return;
            }

            // Refresh
            if (key === 'r') {
                await this.refreshData();
                this.render();
                return;
            }

            // Commands requiring prompts
            if (['o', 'a', 'c', 'h'].includes(key)) {
                this.isPrompting = true;
                if (this.refreshInterval) clearTimeout(this.refreshInterval); // Pause auto-refresh
                
                stdin.setRawMode(false); // Disable raw mode for Enquirer
                
                try {
                    console.clear(); // Clear screen for clean prompt
                    if (key === 'o') await this.promptObserve();
                    if (key === 'a') await this.promptAction();
                    if (key === 'c') await this.promptComplete();
                    if (key === 'h') this.showHelp();
                } catch (e) {
                    // Ignore prompt cancellations
                }
                
                // Resume
                this.isPrompting = false;
                stdin.setRawMode(true);
                stdin.resume();
                this.render();
                this.scheduleRefresh(); // Restart auto-refresh
            }
        });
    });
  }

  private showHelp(): void {
      console.clear();
      console.log(chalk.bold.cyan('\n STI Dashboard Help'));
      console.log(' ──────────────────');
      console.log(' q - Quit the dashboard');
      console.log(' r - Refresh data from server');
      console.log(' o - Add an Observation to Current Reality');
      console.log(' a - Add a new Action Step');
      console.log(' c - Mark an Action Step as Complete');
      console.log('\n Press any key to return...');
      
      // Wait for keypress logic would go here, but for simplicity relying on next render
      // For now, just a pause
      execSync('sleep 2'); 
  }

  private async promptObserve(): Promise<void> {
    if (!this.currentRepo) return;

    const response = await prompt<{
        observation: string;
    }>({
        type: 'input',
        name: 'observation',
        message: '👁️  What do you observe in current reality?'
    });

    if (response.observation) {
        console.log(chalk.dim('Saving...'));
        await this.client.addObservation({
            repository: this.currentRepo,
            observation: response.observation,
            autoCommit: true
        });
        await this.refreshData();
    }
  }

  private async promptAction(): Promise<void> {
    if (!this.currentRepo) return;

    const response = await prompt<{
        description: string;
    }>({
        type: 'input',
        name: 'description',
        message: '⚡ What is the next action step?'
    });

    if (response.description) {
        console.log(chalk.dim('Saving...'));
        await this.client.addAction({
            repository: this.currentRepo,
            actionDescription: response.description,
            autoCommit: true
        });
        await this.refreshData();
    }
  }

  private async promptComplete(): Promise<void> {
    if (!this.currentRepo || !this.currentChart?.actionSteps?.length) {
        console.log(chalk.yellow('No actions available to complete.'));
        execSync('sleep 1');
        return;
    }

    const incomplete = this.currentChart.actionSteps.filter(s => !s.completed);
    
    if (incomplete.length === 0) {
         console.log(chalk.green('All actions completed! 🎉'));
         execSync('sleep 1');
         return;
    }

    const response = await prompt<{
        actionId: string;
    }>({
        type: 'select',
        name: 'actionId',
        message: '✅ Select action to complete:',
        choices: incomplete.map(s => ({
            name: s.id, // Use ID as value
            message: s.description, // Show description
            value: s.id
        }))
    });

    // Enquirer select returns the name (ID in our case)
    if (response.actionId) {
        const step = incomplete.find(s => s.id === response.actionId);
        if (step) {
            console.log(chalk.dim('Updating...'));
            await this.client.completeAction(this.currentRepo, step.description, true);
            await this.refreshData();
        }
    }
  }
}