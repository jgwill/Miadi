# Miadi Prompt CLI Enhancements

## Current State
- Basic prompt execution with engine selection
- Session management
- YOLO mode for aggressive execution

## Proposed Improvements

### 1. Output Control
\`\`\`
--output <format>    Output format: json, markdown, yaml, text (default: text)
-o, --save <path>    Save output directly to file
\`\`\`

### 2. Configuration & Parameters
\`\`\`
--temp <float>       Set temperature (0.0-2.0)
--tokens <int>       Max tokens for response
--context <level>    Context level: minimal, standard, full
\`\`\`

### 3. Input & Batch Processing
\`\`\`
-i, --input <file>   Read prompt from file
--batch <file>       Batch prompts from JSON file
\`\`\`

### 4. Debugging & Visibility
\`\`\`
-v, --verbose        Verbose output (can stack: -vvv for max)
--dry-run            Preview without execution
--show-config        Display effective configuration
\`\`\`

### 5. Advanced
\`\`\`
--memory <key>       Load prompt from memory key
--recall <pattern>   Search previous responses
-t, --timeout <ms>   Command timeout
\`\`\`

## Priority Order
1. **High**: `-o/--save`, `--output`, `--dry-run`
2. **Medium**: `--temp`, `--tokens`, `-i/--input`, `-v/--verbose`
3. **Low**: `--batch`, `--memory`, `--recall`

## Rationale
- **Save output**: Workflow automation (direct integration without copy-paste)
- **Format options**: Tool chaining and data processing
- **Dry-run**: Safety for production-adjacent operations
- **Verbose**: Debugging and transparency
