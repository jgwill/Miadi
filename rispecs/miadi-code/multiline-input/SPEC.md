# RISE Specification: Multiline Input Handler

## Status: IMPLEMENTED ✅

**Version**: 1.0.0
**Module**: `miadi-code/src/multiline-input.ts`
**Document ID**: miadi-code-multiline-input-rise-spec-v1
**Last Updated**: 2026-01-31

---

## Core Creative Intent

The Multiline Input Handler enables CLI agent developers to create **rich, multiline text input experiences** in interactive terminal applications. This pattern supports:

- **Ctrl+J** to add new lines without submitting
- **Enter** to submit the complete multiline input
- **Pasting** multiline content that gets properly collected
- **Cursor navigation** with arrow keys
- **TTY detection** with graceful fallback to readline

---

## R - Reverse Engineering

### Problem Statement

Standard Node.js `readline` fires on every line break, making it impossible to:
1. Compose multiline prompts interactively
2. Paste multiline content without immediate submission
3. Use Ctrl+J (like many chat interfaces) to add lines

### Solution Architecture

\`\`\`
User Types/Pastes
       ↓
┌──────────────────────────────────────────────────────────────────────┐
│                    MultilineInput (Raw Mode)                          │
├──────────────────────────────────────────────────────────────────────┤
│  process.stdin.setRawMode(true)                                       │
│                                                                       │
│  Character-by-character processing:                                   │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌────────────┐      │
│  │ Ctrl+J     │  │ Enter      │  │ Paste      │  │ Backspace  │      │
│  │ → addLine  │  │ → submit   │  │ → collect  │  │ → delete   │      │
│  └────────────┘  └────────────┘  └────────────┘  └────────────┘      │
│                                                                       │
│  Line Accumulator: ['line1', 'line2', ...] + currentLine              │
└──────────────────────────────────────────────────────────────────────┘
       ↓
  onSubmit(fullInput: string)  // All lines joined with \n
\`\`\`

### Core Dependencies

| Dependency | Purpose |
|------------|---------|
| Node.js TTY | Raw mode input processing |
| EventEmitter | State management |
| chalk | Visual prompt styling |

---

## I - Intent Extraction

### Primary Intent

Enable natural multiline input in terminal applications where:

1. Users compose complex prompts across multiple lines
2. Users paste code blocks or structured content
3. The interface feels like modern chat applications

### User Stories

1. **As a developer**, I want to write multiline prompts so I can provide detailed context to the AI.

2. **As a user pasting code**, I want pasted content to be collected properly so newlines don't trigger premature submission.

3. **As a power user**, I want Ctrl+J to add lines like in Slack/Discord so I can compose without reaching for the mouse.

### Success Criteria

- [x] Ctrl+J adds a new line without submitting
- [x] Enter submits the complete input
- [x] Pasted multiline content is collected properly
- [x] Arrow keys navigate within the current line
- [x] Backspace works across line boundaries
- [x] Non-TTY fallback to readline
- [x] Integration with CLI pause/resume for subcommands

---

## S - Specification

### Class: MultilineInput

\`\`\`typescript
interface MultilineInputOptions {
  prompt: string;                    // Main prompt (e.g., "🌌 you> ")
  continuationPrompt?: string;       // Continuation prompt (e.g., "... ")
  maxLines?: number;                 // Maximum allowed lines (default: 100)
  onSubmit: (input: string) => Promise<void>;  // Called with full input
  onClose?: () => void;              // Called on Ctrl+D/exit
}

class MultilineInput extends EventEmitter {
  // Lifecycle
  start(): void;       // Begin listening in raw mode
  stop(): void;        // Stop and cleanup
  reset(): void;       // Clear state, show prompt
  pause(): void;       // Pause for subcommands
  resume(): void;      // Resume after pause
}
\`\`\`

### Key Bindings

| Key | Char Code | Action |
|-----|-----------|--------|
| Enter | 13 | Submit all accumulated lines |
| Ctrl+J | 10 | Add new line, continue input |
| Ctrl+C | 3 | Cancel current input / Exit |
| Ctrl+D | 4 | Exit (if empty) |
| Ctrl+U | 21 | Clear current line |
| Ctrl+W | 23 | Delete previous word |
| Ctrl+L | 12 | Clear screen, redraw |
| Backspace | 127/8 | Delete character / merge lines |
| Arrow Left | \x1B[D | Move cursor left |
| Arrow Right | \x1B[C | Move cursor right |

### Paste Detection

Paste is detected by receiving multiple characters in a single `data` event:

\`\`\`typescript
private handleData = async (data: string): Promise<void> => {
  // Paste detection: multiple chars without escape sequence
  if (data.length > 1 && !data.startsWith('\x1B')) {
    this.handlePaste(data);
    return;
  }
  // Single character processing...
};
\`\`\`

### Visual Rendering

\`\`\`
🌌 you> First line of my prompt
... and this is a continuation
... with multiple lines
... [Enter to submit, Ctrl+J for more lines]
\`\`\`

---

## E - Export Optimization

### Integration Pattern

\`\`\`typescript
import { MultilineInput, supportsMultilineInput } from './multiline-input.js';

if (supportsMultilineInput()) {
  const input = new MultilineInput({
    prompt: chalk.yellow('> '),
    onSubmit: async (text) => {
      console.log('Received:', text);
    },
    onClose: () => process.exit(0),
  });
  input.start();
} else {
  // Fallback to readline
}
\`\`\`

### Pause/Resume for Subcommands

\`\`\`typescript
// Before launching dashboard or other interactive mode
multilineInput.pause();

await dashboard.start();

// After dashboard exits
multilineInput.resume();
\`\`\`

### TTY Detection

\`\`\`typescript
export function supportsMultilineInput(): boolean {
  return process.stdin.isTTY === true;
}
\`\`\`

---

## Testing

### Unit Tests

| Test | Description |
|------|-------------|
| Line accumulation | Combines lines with newlines |
| Paste handling | Splits by \n and \r\n |
| Cursor tracking | Insert/delete at position |
| Character codes | Detects control characters |
| Escape sequences | Detects arrow keys |

### Test Location

`miadi-code/src/multiline-input.test.ts` - 16 tests

---

## Known Limitations

1. **History**: Arrow up/down for command history not yet implemented
2. **Long lines**: No horizontal scrolling for lines exceeding terminal width
3. **Terminal compatibility**: Some terminal multiplexers may have raw mode issues

---

## References

- Implementation: `miadi-code/src/multiline-input.ts`
- Tests: `miadi-code/src/multiline-input.test.ts`
- CLI Integration: `miadi-code/src/cli.ts` (lines 198-354)
