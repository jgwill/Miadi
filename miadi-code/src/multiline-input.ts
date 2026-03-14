/**
 * Multiline Input Handler for Interactive CLI
 *
 * Supports:
 * - Enter to send the full input
 * - Ctrl+J (or Ctrl+Enter in some terminals) to add a new line
 * - Pasting multiline content (collects all lines before processing)
 * - Visual line continuation indicator
 * - Interactive dropdown completion for / commands and @ file paths
 */

import chalk from 'chalk';
import { EventEmitter } from 'events';

export interface TabCompletion {
  matches: string[];
  /** Display labels (shown in dropdown). Falls back to matches if not provided. */
  labels?: string[];
  prefix: string;
  /** Position in the input line where the completable token starts */
  tokenStart: number;
  /** Character to prepend to each match for display (e.g. "/" or "@") */
  triggerChar: string;
  /** If true, append "/" to directories instead of " " */
  isFilePath?: boolean;
}

export interface MultilineInputOptions {
  prompt: string;
  continuationPrompt?: string;
  maxLines?: number;
  onSubmit: (input: string) => Promise<void>;
  onClose?: () => void;
  onTabComplete?: (input: string) => TabCompletion | null;
}

/**
 * Helper to check if terminal supports multiline input
 */
export function supportsMultilineInput(): boolean {
  return process.stdin.isTTY === true;
}

// ── Dropdown state ──────────────────────────────────────────────────
interface DropdownState {
  visible: boolean;
  items: string[];        // completion values
  labels: string[];       // display labels
  selectedIndex: number;
  completion: TabCompletion;
  renderedRows: number;   // how many rows the dropdown currently occupies on screen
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
  private readonly onTabComplete?: (input: string) => TabCompletion | null;

  // Dropdown
  private dropdown: DropdownState = {
    visible: false,
    items: [],
    labels: [],
    selectedIndex: 0,
    completion: { matches: [], prefix: '', tokenStart: 0, triggerChar: '' },
    renderedRows: 0,
  };
  private static readonly MAX_DROPDOWN_ITEMS = 10;

  // ── Helpers ─────────────────────────────────────────────────────
  private static stripAnsi(str: string): string {
    // eslint-disable-next-line no-control-regex
    return str.replace(/\x1B\[[0-9;]*[a-zA-Z]/g, '');
  }

  private visibleLength(str: string): number {
    return MultilineInput.stripAnsi(str).length;
  }

  private getColumns(): number {
    return process.stdout.columns || 80;
  }

  private getRows(): number {
    return process.stdout.rows || 24;
  }

  private wrappedRows(promptStr: string, text: string): number {
    const totalVisible = this.visibleLength(promptStr) + text.length;
    const cols = this.getColumns();
    if (cols <= 0) return 1;
    return Math.max(1, Math.ceil(totalVisible / cols));
  }

  constructor(options: MultilineInputOptions) {
    super();
    this.prompt = options.prompt;
    this.continuationPrompt = options.continuationPrompt || chalk.dim('... ');
    this.maxLines = options.maxLines || 100;
    this.onSubmit = options.onSubmit;
    this.onClose = options.onClose;
    this.onTabComplete = options.onTabComplete;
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

    this.clearDropdown();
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
    this.clearDropdown();
    this.showPrompt();
  }

  /**
   * Pause input temporarily (for subcommands like /dashboard)
   */
  public pause(): void {
    this.clearDropdown();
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
    this.redraw();
  }

  // ── Prompt / Redraw ─────────────────────────────────────────────

  private showPrompt(): void {
    const p = this.lines.length === 0 ? this.prompt : this.continuationPrompt;
    process.stdout.write(p + this.currentLine);
  }

  private redraw(): void {
    // First erase any visible dropdown so it doesn't leave ghosts
    this.eraseDropdownRows();

    const promptText = this.lines.length === 0 ? this.prompt : this.continuationPrompt;
    const cols = this.getColumns();
    const promptVisible = this.visibleLength(promptText);

    const totalVisible = promptVisible + this.currentLine.length;
    const totalRows = Math.max(1, Math.ceil(totalVisible / cols));

    const cursorAbsPos = promptVisible + this.cursorPosition;
    const cursorRow = Math.floor(cursorAbsPos / cols);

    // Move up to first row of current line
    if (cursorRow > 0) {
      process.stdout.write(`\x1B[${cursorRow}A`);
    }

    // Clear all rows occupied by the current line
    for (let i = 0; i < totalRows; i++) {
      process.stdout.write('\r\x1B[K');
      if (i < totalRows - 1) {
        process.stdout.write('\x1B[1B');
      }
    }

    // Move back to first row
    if (totalRows > 1) {
      process.stdout.write(`\x1B[${totalRows - 1}A`);
    }

    // Rewrite prompt + input
    process.stdout.write('\r');
    process.stdout.write(promptText);
    process.stdout.write(this.currentLine);

    // Reposition cursor if not at end
    if (this.cursorPosition < this.currentLine.length) {
      const newTotalRows = Math.max(1, Math.ceil((promptVisible + this.currentLine.length) / cols));
      const endRow = newTotalRows - 1;
      const targetAbsPos = promptVisible + this.cursorPosition;
      const targetRow = Math.floor(targetAbsPos / cols);
      const targetCol = targetAbsPos % cols;

      if (endRow > targetRow) {
        process.stdout.write(`\x1B[${endRow - targetRow}A`);
      }
      process.stdout.write(`\r\x1B[${targetCol}C`);
    }

    // Re-render dropdown if still active
    if (this.dropdown.visible) {
      this.renderDropdown();
    }
  }

  // ── Dropdown rendering ──────────────────────────────────────────
  //
  // We avoid \x1B[s / \x1B[u (save/restore cursor) because terminal
  // scrolling invalidates the saved position, causing ghost rows.
  // Instead we use explicit relative movement and always return the
  // cursor to the input position by counting rows moved.

  /**
   * Calculate how many rows down from the cursor to the start of the dropdown
   */
  private rowsFromCursorToDropdown(): number {
    const promptText = this.lines.length === 0 ? this.prompt : this.continuationPrompt;
    const promptVisible = this.visibleLength(promptText);
    const cols = this.getColumns();
    const inputRows = Math.max(1, Math.ceil((promptVisible + this.currentLine.length) / cols));
    const cursorAbsPos = promptVisible + this.cursorPosition;
    const cursorRow = Math.floor(cursorAbsPos / cols);
    return (inputRows - 1 - cursorRow) + 1;
  }

  /**
   * Reposition cursor back to the input editing position (absolute)
   */
  private repositionCursor(): void {
    const promptText = this.lines.length === 0 ? this.prompt : this.continuationPrompt;
    const promptVisible = this.visibleLength(promptText);
    const cols = this.getColumns();
    const cursorAbsPos = promptVisible + this.cursorPosition;
    const cursorCol = cursorAbsPos % cols;
    process.stdout.write('\r');
    if (cursorCol > 0) {
      process.stdout.write(`\x1B[${cursorCol}C`);
    }
  }

  private eraseDropdownRows(): void {
    if (this.dropdown.renderedRows <= 0) return;

    const down = this.rowsFromCursorToDropdown();

    // Move down from cursor to dropdown start
    if (down > 0) {
      process.stdout.write(`\x1B[${down}B`);
    }

    // Clear from here to end of screen (wipes all dropdown rows at once)
    process.stdout.write('\r\x1B[J');

    // Move back up to cursor row
    if (down > 0) {
      process.stdout.write(`\x1B[${down}A`);
    }

    // Restore column position
    this.repositionCursor();

    this.dropdown.renderedRows = 0;
  }

  private renderDropdown(): void {
    if (!this.dropdown.visible || this.dropdown.items.length === 0) return;

    const cols = this.getColumns();
    const promptText = this.lines.length === 0 ? this.prompt : this.continuationPrompt;
    const promptVisible = this.visibleLength(promptText);
    const inputRows = Math.max(1, Math.ceil((promptVisible + this.currentLine.length) / cols));

    const down = this.rowsFromCursorToDropdown();

    // Move down from cursor to dropdown area
    if (down > 0) {
      process.stdout.write(`\x1B[${down}B`);
    }

    // Clear everything below (any stale dropdown content)
    process.stdout.write('\r\x1B[J');

    // Determine how many items to show
    const maxVisible = Math.min(
      this.dropdown.items.length,
      MultilineInput.MAX_DROPDOWN_ITEMS,
      Math.max(1, this.getRows() - inputRows - 1),
    );

    // Scroll window around selected index
    let startIdx = 0;
    if (this.dropdown.selectedIndex >= maxVisible) {
      startIdx = this.dropdown.selectedIndex - maxVisible + 1;
    }

    const { triggerChar } = this.dropdown.completion;
    let rowsDrawn = 0;

    for (let i = 0; i < maxVisible; i++) {
      const idx = startIdx + i;
      if (idx >= this.dropdown.items.length) break;

      const label = this.dropdown.labels[idx] || (triggerChar + this.dropdown.items[idx]);
      const isSelected = idx === this.dropdown.selectedIndex;
      const truncated = label.length > cols - 4
        ? label.slice(0, cols - 7) + '...'
        : label;

      if (isSelected) {
        process.stdout.write(`\x1B[7m  ${truncated}  \x1B[0m`);
      } else {
        process.stdout.write(`\x1B[90m  ${truncated}\x1B[0m`);
      }

      rowsDrawn++;
      if (i < maxVisible - 1) {
        process.stdout.write('\n\r');
      }
    }

    // Scroll indicator
    if (this.dropdown.items.length > maxVisible) {
      const showing = `${startIdx + 1}-${Math.min(startIdx + maxVisible, this.dropdown.items.length)}`;
      process.stdout.write(`\n\r\x1B[90m  ↕ ${showing} of ${this.dropdown.items.length}\x1B[0m`);
      rowsDrawn++;
    }

    this.dropdown.renderedRows = rowsDrawn;

    // Move back up to cursor row: rowsDrawn lines back to dropdown start, then `down` back to cursor
    const totalUp = rowsDrawn + down - 1;
    if (totalUp > 0) {
      process.stdout.write(`\x1B[${totalUp}A`);
    }

    // Restore column position
    this.repositionCursor();
  }

  private clearDropdown(): void {
    this.eraseDropdownRows();
    this.dropdown.visible = false;
    this.dropdown.items = [];
    this.dropdown.labels = [];
    this.dropdown.selectedIndex = 0;
    this.dropdown.renderedRows = 0;
  }

  /**
   * Query the completion handler and update dropdown state
   */
  private updateDropdown(): void {
    if (!this.onTabComplete) {
      this.clearDropdown();
      return;
    }

    const result = this.onTabComplete(this.currentLine);
    if (!result || result.matches.length === 0) {
      this.clearDropdown();
      return;
    }

    this.dropdown.visible = true;
    this.dropdown.items = result.matches;
    this.dropdown.labels = result.labels || result.matches.map(m => result.triggerChar + m);
    this.dropdown.selectedIndex = 0;
    this.dropdown.completion = result;
  }

  /**
   * Accept the currently selected dropdown item
   */
  private acceptDropdownSelection(): void {
    if (!this.dropdown.visible || this.dropdown.items.length === 0) return;

    const { tokenStart, triggerChar, isFilePath } = this.dropdown.completion;
    const match = this.dropdown.items[this.dropdown.selectedIndex];
    const before = this.currentLine.slice(0, tokenStart);
    const suffix = (isFilePath && match.endsWith('/')) ? '' : ' ';
    const completed = before + triggerChar + match + suffix;

    this.currentLine = completed;
    this.cursorPosition = completed.length;

    // If it's a directory, keep dropdown open for deeper navigation
    if (isFilePath && match.endsWith('/')) {
      this.redraw();
      this.updateDropdown();
      this.renderDropdown();
    } else {
      this.clearDropdown();
      this.redraw();
    }
  }

  /**
   * Check if the current input context should trigger a live dropdown.
   * "/" commands: always live (few items, instant feedback).
   * "@" files: only update if dropdown is already open (Tab to initiate).
   */
  private maybeShowDropdown(): void {
    if (!this.onTabComplete) return;

    const textUpToCursor = this.currentLine.slice(0, this.cursorPosition);

    // "/" commands: live dropdown as you type
    if (textUpToCursor.startsWith('/') && !textUpToCursor.includes(' ')) {
      this.updateDropdown();
      if (this.dropdown.visible) {
        this.renderDropdown();
      }
      return;
    }

    // "@" files: if dropdown already open, update it as you type deeper
    if (this.dropdown.visible && this.isInAtContext(textUpToCursor)) {
      this.updateDropdown();
      if (this.dropdown.visible) {
        this.renderDropdown();
      }
      return;
    }

    // No trigger context — close dropdown
    if (this.dropdown.visible) {
      this.clearDropdown();
    }
  }

  /**
   * Check if text ends with an active @path context (no space after @)
   */
  private isInAtContext(text: string): boolean {
    const atIdx = text.lastIndexOf('@');
    if (atIdx < 0) return false;
    const afterAt = text.slice(atIdx + 1);
    return !afterAt.includes(' ');
  }

  // ── Input handling ──────────────────────────────────────────────

  private handleData = async (data: string): Promise<void> => {
    if (!this.isActive) return;

    // Handle paste detection - multiple characters at once usually means paste
    if (data.length > 1 && !data.startsWith('\x1B')) {
      this.clearDropdown();
      this.handlePaste(data);
      return;
    }

    const char = data;
    const charCode = char.charCodeAt(0);

    // ── Dropdown-aware escape sequence handling ──
    if (char.startsWith('\x1B') && this.dropdown.visible) {
      if (char === '\x1B[A') {
        // Arrow Up — move selection up
        if (this.dropdown.selectedIndex > 0) {
          this.dropdown.selectedIndex--;
          this.eraseDropdownRows();
          this.renderDropdown();
        }
        return;
      } else if (char === '\x1B[B') {
        // Arrow Down — move selection down
        if (this.dropdown.selectedIndex < this.dropdown.items.length - 1) {
          this.dropdown.selectedIndex++;
          this.eraseDropdownRows();
          this.renderDropdown();
        }
        return;
      } else if (char === '\x1B' || char === '\x1B[D' || char === '\x1B[C') {
        // Esc or horizontal arrows — close dropdown
        this.clearDropdown();
        if (char !== '\x1B') {
          this.handleEscapeSequence(char);
        }
        return;
      }
    }

    // Escape (standalone) to close dropdown
    if (charCode === 27 && char.length === 1 && this.dropdown.visible) {
      this.clearDropdown();
      return;
    }

    switch (charCode) {
      case 3: // Ctrl+C
        this.clearDropdown();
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
          this.clearDropdown();
          console.log('');
          this.stop();
          this.onClose?.();
        }
        break;

      case 10: // Ctrl+J (newline without submit)
        this.clearDropdown();
        this.addNewLine();
        break;

      case 9: // Tab — accept dropdown selection or trigger completion
        if (this.dropdown.visible) {
          this.acceptDropdownSelection();
        } else if (this.onTabComplete) {
          this.updateDropdown();
          if (this.dropdown.visible) {
            this.redraw();
          }
        }
        break;

      case 13: // Enter
        if (this.dropdown.visible) {
          // Accept selection instead of submitting
          this.acceptDropdownSelection();
        } else {
          await this.submit();
        }
        break;

      case 127: // Backspace
      case 8:   // Also backspace on some systems
        if (this.cursorPosition > 0) {
          this.currentLine =
            this.currentLine.slice(0, this.cursorPosition - 1) +
            this.currentLine.slice(this.cursorPosition);
          this.cursorPosition--;
          this.redraw();
          this.maybeShowDropdown();
        } else if (this.lines.length > 0) {
          // Backspace at start of line - merge with previous line
          const prevLine = this.lines.pop()!;
          this.cursorPosition = prevLine.length;
          this.currentLine = prevLine + this.currentLine;
          this.clearDropdown();
          process.stdout.write('\x1B[A'); // Move up
          this.redraw();
        }
        break;

      case 21: // Ctrl+U (clear line)
        this.currentLine = this.currentLine.slice(this.cursorPosition);
        this.cursorPosition = 0;
        this.clearDropdown();
        this.redraw();
        break;

      case 23: // Ctrl+W (delete word)
        if (this.cursorPosition > 0) {
          const before = this.currentLine.slice(0, this.cursorPosition);
          const after = this.currentLine.slice(this.cursorPosition);
          const lastSpace = before.trimEnd().lastIndexOf(' ');
          const newBefore = lastSpace >= 0 ? before.slice(0, lastSpace + 1) : '';
          this.currentLine = newBefore + after;
          this.cursorPosition = newBefore.length;
          this.redraw();
          this.maybeShowDropdown();
        }
        break;

      case 12: // Ctrl+L (clear screen)
        this.clearDropdown();
        console.clear();
        this.redrawAll();
        break;

      default:
        if (char.startsWith('\x1B')) {
          this.clearDropdown();
          this.handleEscapeSequence(char);
        } else if (charCode >= 32) {
          // Regular character
          this.currentLine =
            this.currentLine.slice(0, this.cursorPosition) +
            char +
            this.currentLine.slice(this.cursorPosition);
          this.cursorPosition++;
          this.redraw();
          this.maybeShowDropdown();
        }
        break;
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
      if (this.lines.length >= this.maxLines) break;
      this.lines.push(this.currentLine);
      this.currentLine = parts[i];
      this.cursorPosition = parts[i].length;
    }

    this.redrawAll();
  }

  private handleEscapeSequence(seq: string): void {
    if (seq === '\x1B[D') {
      // Left arrow
      if (this.cursorPosition > 0) {
        this.cursorPosition--;
        this.redraw();
      }
    } else if (seq === '\x1B[C') {
      // Right arrow
      if (this.cursorPosition < this.currentLine.length) {
        this.cursorPosition++;
        this.redraw();
      }
    } else if (seq === '\x1B[A') {
      // Up arrow — could implement history
    } else if (seq === '\x1B[B') {
      // Down arrow — could implement history
    } else if (seq === '\x1B[H' || seq === '\x1B[1~') {
      // Home
      this.cursorPosition = 0;
      this.redraw();
    } else if (seq === '\x1B[F' || seq === '\x1B[4~') {
      // End
      this.cursorPosition = this.currentLine.length;
      this.redraw();
    } else if (seq === '\x1B[3~') {
      // Delete
      if (this.cursorPosition < this.currentLine.length) {
        this.currentLine =
          this.currentLine.slice(0, this.cursorPosition) +
          this.currentLine.slice(this.cursorPosition + 1);
        this.redraw();
      }
    }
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
    this.clearDropdown();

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
    const cols = this.getColumns();

    let totalTermRows = 0;
    for (let i = 0; i < this.lines.length; i++) {
      const p = i === 0 ? this.prompt : this.continuationPrompt;
      totalTermRows += this.wrappedRows(p, this.lines[i]);
    }
    const currentPrompt = this.lines.length === 0 ? this.prompt : this.continuationPrompt;
    totalTermRows += this.wrappedRows(currentPrompt, this.currentLine);

    const currentLineRows = this.wrappedRows(currentPrompt, this.currentLine);
    const rowsAboveCurrent = totalTermRows - currentLineRows;
    const cursorRowInCurrent = currentLineRows - 1;
    const moveUp = rowsAboveCurrent + cursorRowInCurrent;
    if (moveUp > 0) {
      process.stdout.write(`\x1B[${moveUp}A`);
    }

    for (let i = 0; i < totalTermRows; i++) {
      process.stdout.write('\r\x1B[K');
      if (i < totalTermRows - 1) {
        process.stdout.write('\x1B[1B');
      }
    }

    if (totalTermRows > 1) {
      process.stdout.write(`\x1B[${totalTermRows - 1}A`);
    }
    process.stdout.write('\r');

    for (let i = 0; i < this.lines.length; i++) {
      const p = i === 0 ? this.prompt : this.continuationPrompt;
      process.stdout.write(p + this.lines[i] + '\n');
    }

    const promptText = this.lines.length === 0 ? this.prompt : this.continuationPrompt;
    const promptVisible = this.visibleLength(promptText);
    process.stdout.write(promptText);
    process.stdout.write(this.currentLine);

    if (this.cursorPosition < this.currentLine.length) {
      const newRows = this.wrappedRows(promptText, this.currentLine);
      const endRow = newRows - 1;
      const targetAbsPos = promptVisible + this.cursorPosition;
      const targetRow = Math.floor(targetAbsPos / cols);
      const targetCol = targetAbsPos % cols;

      if (endRow > targetRow) {
        process.stdout.write(`\x1B[${endRow - targetRow}A`);
      }
      process.stdout.write(`\r\x1B[${targetCol}C`);
    }
  }
}
