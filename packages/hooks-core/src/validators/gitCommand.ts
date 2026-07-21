export const GIT_COMMAND_VETO_EXIT_CODE = 2 as const;

export type GitCommandVerdict = {
  allowed: boolean;
  exitCode: 0 | typeof GIT_COMMAND_VETO_EXIT_CODE;
};

const addForbiddenRegex = /git\s+add\s+(\.(\s|$)|-A(\s|$)|--all(\s|$))/;
const gitCommitRegex = /git\s+commit/;
const commitForbiddenRegex =
  /git\s+commit\s+(.*\s)?-a(m(\s|$)|\s|$)|git\s+commit\s+(.*\s)?--all(\s|$)/;

function stripQuotedCommitMessages(command: string): string {
  return command
    .replace(/-m\s*"[^"]*"/g, "")
    .replace(/-m\s*'[^']*'/g, "")
    .replace(/--message\s*"[^"]*"/g, "")
    .replace(/--message\s*'[^']*'/g, "");
}

export function validateGitCommand(command: string): GitCommandVerdict {
  if (addForbiddenRegex.test(command)) {
    return { allowed: false, exitCode: GIT_COMMAND_VETO_EXIT_CODE };
  }

  if (gitCommitRegex.test(command)) {
    const stripped = stripQuotedCommitMessages(command);
    if (commitForbiddenRegex.test(stripped)) {
      return { allowed: false, exitCode: GIT_COMMAND_VETO_EXIT_CODE };
    }
  }

  return { allowed: true, exitCode: 0 };
}
