/**
 * Command registry for miadi-code CLI
 * Provides metadata for slash commands including descriptions and argument specs
 */

export interface CommandArg {
  name: string;
  description: string;
  required: boolean;
}

export interface SlashCommand {
  name: string;
  aliases: string[];
  description: string;
  args: CommandArg[];
}

/**
 * Registry of all available slash commands
 */
export const SLASH_COMMANDS: SlashCommand[] = [
  {
    name: "exit",
    aliases: ["quit", "q"],
    description: "Exit the CLI",
    args: []
  },
  {
    name: "help",
    aliases: ["h", "?"],
    description: "Show this help message",
    args: []
  },
  {
    name: "session",
    aliases: [],
    description: "Show current session info",
    args: []
  },
  {
    name: "sessions",
    aliases: [],
    description: "List all saved sessions",
    args: []
  },
  {
    name: "perspective",
    aliases: ["universe"],
    description: "Set/show perspective focus (engineer, ceremony, story_engine)",
    args: [{ name: "name", description: "Perspective name to focus on", required: false }]
  },
  {
    name: "position",
    aliases: [],
    description: "Show narrative position",
    args: []
  },
  {
    name: "charts",
    aliases: [],
    description: "List active structural tension charts",
    args: []
  },
  {
    name: "web",
    aliases: [],
    description: "Launch chart visualizer",
    args: []
  },
  {
    name: "chart",
    aliases: [],
    description: "Chart operations (create, add-action, complete, telescope)",
    args: [{ name: "subcommand", description: "Chart subcommand to run", required: false }]
  },
  {
    name: "beat",
    aliases: [],
    description: "Create a story beat",
    args: [{ name: "text", description: "Story beat text", required: false }]
  },
  {
    name: "trace",
    aliases: [],
    description: "Show trace info",
    args: []
  },
  {
    name: "contexts",
    aliases: [],
    description: "Show multi-chart context",
    args: []
  },
  {
    name: "focus",
    aliases: [],
    description: "Focus on a specific chart",
    args: [{ name: "chartId", description: "Chart ID to focus on", required: false }]
  },
  {
    name: "registry",
    aliases: [],
    description: "Show chart registry",
    args: []
  },
  {
    name: "link",
    aliases: [],
    description: "Link two charts",
    args: [
      { name: "from", description: "Source chart ID", required: false },
      { name: "to", description: "Target chart ID", required: false }
    ]
  },
  {
    name: "progress",
    aliases: [],
    description: "Show overall progress",
    args: []
  },
  {
    name: "move",
    aliases: [],
    description: "Move narrative phase",
    args: [{ name: "phase", description: "Target phase to move to", required: false }]
  },
  {
    name: "merge",
    aliases: [],
    description: "Merge charts",
    args: [{ name: "chartId", description: "Chart ID to merge", required: false }]
  },
  {
    name: "deps",
    aliases: ["dependencies"],
    description: "Show chart dependencies",
    args: []
  },
  {
    name: "config",
    aliases: [],
    description: "Show configuration",
    args: []
  },
  {
    name: "stc",
    aliases: [],
    description: "Structural tension chart commands",
    args: []
  },
  {
    name: "dashboard",
    aliases: ["ui"],
    description: "Open STC dashboard",
    args: []
  },
  {
    name: "pde",
    aliases: ["decompose"],
    description: "Prompt decomposition",
    args: []
  },
  {
    name: "clear",
    aliases: [],
    description: "Clear sessions",
    args: []
  },
  {
    name: "history",
    aliases: [],
    description: "Show/clear chat history",
    args: []
  },
  {
    name: "add-dir",
    aliases: [],
    description: "Add directory for tool access",
    args: [{ name: "path", description: "Directory path to add", required: true }]
  }
];

/**
 * Get all command names including aliases (without the leading /)
 */
export function getAllCommandNames(): string[] {
  const names: string[] = [];
  for (const cmd of SLASH_COMMANDS) {
    names.push(cmd.name);
    names.push(...cmd.aliases);
  }
  return names;
}

/**
 * Find commands that match a partial input (for tab completion)
 * @param partial The partial command (without leading /)
 * @returns Array of matching command names
 */
export function findMatchingCommands(partial: string): string[] {
  const lowerPartial = partial.toLowerCase();
  const allNames = getAllCommandNames();
  return allNames.filter(name => name.toLowerCase().startsWith(lowerPartial));
}

/**
 * Get the longest common prefix of matching commands
 * @param matches Array of matching command names
 * @returns The longest common prefix
 */
export function getLongestCommonPrefix(matches: string[]): string {
  if (matches.length === 0) return "";
  if (matches.length === 1) return matches[0];

  let prefix = matches[0];
  for (let i = 1; i < matches.length; i++) {
    while (!matches[i].toLowerCase().startsWith(prefix.toLowerCase())) {
      prefix = prefix.slice(0, -1);
      if (prefix === "") return "";
    }
  }
  return prefix;
}

/**
 * Get command by name or alias
 */
export function getCommand(name: string): SlashCommand | undefined {
  const lowerName = name.toLowerCase();
  return SLASH_COMMANDS.find(cmd =>
    cmd.name === lowerName || cmd.aliases.includes(lowerName)
  );
}

/**
 * Format command for display in tab completion hints
 */
export function formatCommandHint(cmd: SlashCommand): string {
  const aliasStr = cmd.aliases.length > 0
    ? ` (aliases: ${cmd.aliases.map(a => "/" + a).join(", ")})`
    : "";
  return `/${cmd.name}${aliasStr} - ${cmd.description}`;
}
