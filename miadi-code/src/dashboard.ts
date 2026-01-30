/**
 * Structural Tension Interface (STI) Dashboard
 * A TUI for visualizing and managing Structural Tension Charts.
 */

import chalk from 'chalk';
import { getSTCClient } from './stc/workspace-client.js';
import { STCChart, STCWorkspace } from './stc/stc-types.js';

export class StructuralTensionDashboard {
  private client = getSTCClient();
  private currentChart: STCChart | null = null;
  private currentRepo: string | null = null;
  private refreshInterval: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;

  constructor(repo?: string) {
    this.currentRepo = repo || null; // Auto-detection logic to be added if null
  }

  /**
   * Starts the dashboard loop.
   */
  public async start(): Promise<void> {
    this.isRunning = true;
    console.clear();
    console.log(chalk.cyan('Initializing Structural Tension Interface...'));

    // Initial fetch
    if (this.currentRepo) {
        await this.refreshData();
    } else {
        // TODO: Auto-detect repo
        console.log(chalk.yellow('No repository specified. Auto-detection not yet implemented in Dashboard.'));
        this.stop();
        return;
    }
    
    this.render();

    // Input loop (placeholder for Enquirer)
    this.handleInput();
  }

  public stop(): void {
    this.isRunning = false;
    if (this.refreshInterval) clearInterval(this.refreshInterval);
  }

  private async refreshData(): Promise<void> {
    if (!this.currentRepo) return;
    
    // Mocking fetch for scaffold - will replace with real client call
    // const result = await this.client.getWorkspace(this.currentRepo);
    // if (result.success && result.data?.chart) {
    //   this.currentChart = result.data.chart;
    // }
    
    // TEMPORARY MOCK DATA
    this.currentChart = {
        id: 'mock-chart-123',
        desiredOutcome: 'A Unified Dashboard for Structural Tension',
        currentReality: [
            'Basic scaffold created',
            'Dependencies checked',
            'Client logic imports ready'
        ],
        actionSteps: [
            { id: '1', description: 'Integrate STCWorkspaceClient', completed: false, createdAt: new Date().toISOString() },
            { id: '2', description: 'Implement PDE Visualization', completed: false, createdAt: new Date().toISOString() }
        ],
        narrativeBeats: [],
        progress: 0.1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
  }

  private render(): void {
    if (!this.isRunning) return;
    console.clear();

    this.renderHeader();
    this.renderTensionField();
    this.renderFooter();
  }

  private renderHeader(): void {
    const title = this.currentChart?.desiredOutcome || 'No Active Goal';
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
    if (this.currentChart?.actionSteps) {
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
        this.currentChart.currentReality.slice(-3).forEach(obs => {
             console.log(`   👁️  ${obs}`);
        });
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
