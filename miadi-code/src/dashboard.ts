/**
 * Structural Tension Interface (STI) Dashboard
 * A TUI for visualizing and managing Structural Tension Charts.
 */

import chalk from 'chalk';
import { getSTCClient } from './stc/workspace-client.js';
import { STCChart, STCWorkspace } from './stc/stc-types.js';
import { execSync } from 'child_process';

export class StructuralTensionDashboard {
  private client = getSTCClient();
  private currentChart: STCChart | null = null;
  private currentRepo: string | null = null;
  private refreshInterval: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;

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

    // Refresh every 30 seconds
    this.refreshInterval = setInterval(() => {
        this.refreshData().then(() => this.render());
    }, 30000);

    // Input loop
    this.handleInput();
  }

  public stop(): void {
    this.isRunning = false;
    if (this.refreshInterval) clearInterval(this.refreshInterval);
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
    if (!this.isRunning) return;
    console.clear();

    this.renderHeader();
    this.renderTensionField();
    this.renderFooter();
  }

  private renderHeader(): void {
    let title = 'No Active Goal';
    if (this.currentChart?.desiredOutcome) {
        const outcome = this.currentChart.desiredOutcome as any;
        title = typeof outcome === 'string' ? outcome : 
               (outcome.text || outcome.content || JSON.stringify(outcome));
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
    console.log(chalk.dim(' Press [q] to quit, [r] to refresh'));
  }

  private centerText(text: string, width: number): string {
    const padding = Math.max(0, Math.floor((width - text.length) / 2));
    return ' '.repeat(padding) + text + ' '.repeat(padding);
  }

  private handleInput(): void {
      // Basic mock input loop for testing render
      // In production, use readline/enquirer
      const { stdin } = process;
      stdin.setRawMode(true);
      stdin.resume();
      stdin.setEncoding('utf8');
      
      stdin.on('data', (key: string) => {
          if (key === 'q' || key === '\u0003') { // q or Ctrl+C
              this.stop();
              process.exit(0);
          } else if (key === 'r') {
              this.refreshData().then(() => this.render());
          }
      });
  }
}
