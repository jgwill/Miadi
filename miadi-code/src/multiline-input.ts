/**
 * Multiline Input Handler for Interactive CLI
 * 
 * Supports:
 * - Enter to send the full input
 * - Ctrl+J (or Ctrl+Enter in some terminals) to add a new line
 * - Pasting multiline content (collects all lines before processing)
 * - Visual line continuation indicator
 */

import chalk from 'chalk';
import { EventEmitter } from 'events';

export interface MultilineInputOptions {
  prompt: string;
  continuationPrompt?: string;
  maxLines?: number;
  onSubmit: (input: string) => Promise<void>;
  onClose?: () => void;
}

export class MultilineInput extends EventEmitter {
  private lines: string[] = [];
  private currentLine: string = '';
  private cursorPosition: number = 0;
  private isActive: boolean = false;
  private isPasting: boolean = false;
  private pasteTimeout: NodeJS.Timeout | null = null;
  private pasteBuffer: string[] = [];
  
  private readonly prompt: string;
  private readonly continuationPrompt: string;
  private readonly maxLines: number;
  private readonly onSubmit: (input: string) => Promise<void>;
  private readonly onClose?: () => void;
  
  constructor(options: MultilineInputOptions) {
    super();
    this.prompt = options.prompt;
    this.continuationPrompt = options.continuationPrompt || chalk.dim('... ');
    this.maxLines = options.maxLines || 100;
    this.onSubmit = options.onSubmit;
    this.onClose = options.onClose;
  }

  /**
   * Start listening for input
   */
  public start(): void {
    if (this.isActive) return;
    this.isActive = true;
    
    // Enable raw mode for character-by-character input
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(true);
    }
    process.stdin.resume();
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', this.handleData);
    
    this.showPrompt();
  }

  /**
   * Stop listening and cleanup
   */
  public stop(): void {
    if (!this.isActive) return;
    this.isActive = false;
    
    process.stdin.removeListener('data', this.handleData);
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(false);
    }
  }

  /**
   * Reset input state and show prompt again
   */
  public reset(): void {
    this.lines = [];
    this.currentLine = '';
    this.cursorPosition = 0;
    this.showPrompt();
  }

  /**
   * Pause input temporarily (for subcommands like /dashboard)
   */
  public pause(): void {
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(false);
    }
    process.stdin.removeListener('data', this.handleData);
  }

  /**
   * Resume input after pause
   */
  public resume(): void {
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(true);
    }
    process.stdin.on('data', this.handleData);
    this.showPrompt();
  }

  private showPrompt(): void {
    const p = this.lines.length === 0 ? this.prompt : this.continuationPrompt;
    process.stdout.write(p + this.currentLine);
  }

  private refreshLine(): void {
    // Clear current line and rewrite
    const p = this.lines.length === 0 ? this.prompt : this.continuationPrompt;
    process.stdout.write('\r\x1B[K' + p + this.currentLine);
    
    // Position cursor correctly
    const cursorOffset = this.currentLine.length - this.cursorPosition;
    if (cursorOffset > 0) {
      process.stdout.write(`\x1B[${cursorOffset}D`);
    }
  }

  private handleData = async (data: string): Promise<void> => {
    if (!this.isActive) return;

    // Handle paste detection - multiple characters at once usually means paste
    if (data.length > 1 && !data.startsWith('\x1B')) {
      // This is likely a paste - collect it
      this.handlePaste(data);
      return;
    }

    for (let i = 0; i < data.length; i++) {
      const char = data[i];
      const charCode = char.charCodeAt(0);

      // Handle escape sequences (arrow keys, etc.)
      if (char === '\x1B' && i + 2 < data.length) {
        const seq = data.slice(i, i + 3);
        this.handleEscapeSequence(seq);
        i += 2;
        continue;
      }

      switch (charCode) {
        case 3: // Ctrl+C
          console.log('^C');
          if (this.lines.length > 0 || this.currentLine.length > 0) {
            // Cancel current multiline input
            this.lines = [];
            this.currentLine = '';
            this.cursorPosition = 0;
            console.log(chalk.dim('(input cancelled)'));
            this.showPrompt();
          } else {
            // Exit
            this.stop();
            this.onClose?.();
          }
          break;

        case 4: // Ctrl+D
          if (this.currentLine.length === 0 && this.lines.length === 0) {
            console.log('');
            this.stop();
            this.onClose?.();
          }
          break;

        case 10: // Ctrl+J (newline without submit)
          this.addNewLine();
          break;

        case 13: // Enter (submit)
          await this.submit();
          break;

        case 127: // Backspace
        case 8:   // Also backspace on some systems
          this.handleBackspace();
          break;

        case 21: // Ctrl+U (clear line)
          this.currentLine = '';
          this.cursorPosition = 0;
          this.refreshLine();
          break;

        case 23: // Ctrl+W (delete word)
          this.deleteWord();
          break;

        case 12: // Ctrl+L (clear screen)
          console.clear();
          this.redrawAll();
          break;

        default:
          // Regular character
          if (charCode >= 32) {
            this.insertChar(char);
          }
          break;
      }
    }
  };

  private handlePaste(data: string): void {
    // Split by newlines
    const parts = data.split(/\r?\n/);
    
    // First part appends to current line
    this.currentLine = this.currentLine.slice(0, this.cursorPosition) + 
                       parts[0] + 
                       this.currentLine.slice(this.cursorPosition);
    this.cursorPosition += parts[0].length;
    
    // Middle parts become complete lines
    for (let i = 1; i < parts.length; i++) {
      // Commit current line
      this.lines.push(this.currentLine);
      process.stdout.write('\n');
      this.currentLine = parts[i];
      this.cursorPosition = parts[i].length;
    }
    
    this.refreshLine();
  }

  private handleEscapeSequence(seq: string): void {
    switch (seq) {
      case '\x1B[A': // Up arrow
        // Could implement history here
        break;
      case '\x1B[B': // Down arrow
        break;
      case '\x1B[C': // Right arrow
        if (this.cursorPosition < this.currentLine.length) {
          this.cursorPosition++;
          process.stdout.write('\x1B[C');
        }
        break;
      case '\x1B[D': // Left arrow
        if (this.cursorPosition > 0) {
          this.cursorPosition--;
          process.stdout.write('\x1B[D');
        }
        break;
    }
  }

  private insertChar(char: string): void {
    this.currentLine = this.currentLine.slice(0, this.cursorPosition) + 
                       char + 
                       this.currentLine.slice(this.cursorPosition);
    this.cursorPosition++;
    this.refreshLine();
  }

  private handleBackspace(): void {
    if (this.cursorPosition > 0) {
      this.currentLine = this.currentLine.slice(0, this.cursorPosition - 1) + 
                         this.currentLine.slice(this.cursorPosition);
      this.cursorPosition--;
      this.refreshLine();
    } else if (this.lines.length > 0) {
      // Backspace at start of line - merge with previous line
      const prevLine = this.lines.pop()!;
      this.currentLine = prevLine + this.currentLine;
      this.cursorPosition = prevLine.length;
      // Move cursor up and redraw
      process.stdout.write('\x1B[A'); // Move up
      this.refreshLine();
    }
  }

  private deleteWord(): void {
    if (this.cursorPosition === 0) return;
    
    // Find start of word
    let pos = this.cursorPosition - 1;
    while (pos > 0 && this.currentLine[pos] === ' ') pos--;
    while (pos > 0 && this.currentLine[pos - 1] !== ' ') pos--;
    
    this.currentLine = this.currentLine.slice(0, pos) + 
                       this.currentLine.slice(this.cursorPosition);
    this.cursorPosition = pos;
    this.refreshLine();
  }

  private addNewLine(): void {
    if (this.lines.length >= this.maxLines) {
      return; // Max lines reached
    }
    
    // Commit current line and start new one
    this.lines.push(this.currentLine);
    this.currentLine = '';
    this.cursorPosition = 0;
    process.stdout.write('\n');
    this.showPrompt();
  }

  private async submit(): Promise<void> {
    // Combine all lines
    const allLines = [...this.lines, this.currentLine];
    const fullInput = allLines.join('\n').trim();
    
    // Reset state
    this.lines = [];
    this.currentLine = '';
    this.cursorPosition = 0;
    
    console.log(''); // Newline after input
    
    if (fullInput) {
      // Temporarily disable raw mode during processing
      if (process.stdin.isTTY) {
        process.stdin.setRawMode(false);
      }
      
      await this.onSubmit(fullInput);
      
      // Re-enable raw mode
      if (process.stdin.isTTY && this.isActive) {
        process.stdin.setRawMode(true);
      }
    }
    
    if (this.isActive) {
      this.showPrompt();
    }
  }

  private redrawAll(): void {
    // Redraw all accumulated lines plus current
    for (let i = 0; i < this.lines.length; i++) {
      const p = i === 0 ? this.prompt : this.continuationPrompt;
      console.log(p + this.lines[i]);
    }
    this.showPrompt();
  }
}

/**
 * Helper to check if terminal supports multiline input
 */
export function supportsMultilineInput(): boolean {
  return process.stdin.isTTY === true;
}
