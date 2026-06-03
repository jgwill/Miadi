import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { test } from "node:test";

import { validateGitCommand } from "../src/validators/gitCommand";

const legacyValidator =
  process.env.LEGACY_GIT_COMMAND_VALIDATOR ?? "/a/src/scripts/git_command_validator.sh";

type Fixture = {
  name: string;
  command: string;
};

const fixtures: Fixture[] = [
  { name: "forbids full add -A", command: "git add -A" },
  { name: "forbids dot add", command: "git add ." },
  { name: "forbids full add --all", command: "git add --all" },
  { name: "forbids add with extra spacing", command: "  git   add    .  " },
  { name: "allows targeted add", command: "git add src/main.js" },
  { name: "allows dotfile add", command: "git add .gitignore" },
  { name: "allows add path below dot", command: "git add ./src/main.js" },
  { name: "allows add flag prefix that is not -A", command: "git add -Av" },
  { name: "allows status", command: "git status" },
  { name: "allows non-git command", command: "ls -la" },
  { name: "forbids commit -a", command: "git commit -a -m 'test'" },
  { name: "forbids commit -am", command: "git commit -am 'test'" },
  { name: "forbids commit --all", command: "git commit --all -m 'test'" },
  { name: "allows ordinary commit", command: "git commit -m 'targeted'" },
  { name: "allows --amend", command: "git commit --amend -m 'targeted'" },
  { name: "allows message containing -a", command: "git commit -m \"contains -a here\"" },
  { name: "allows message containing --all", command: "git commit --message 'contains --all here'" },
  {
    name: "forbids --all after stripped message",
    command: "git commit -m \"message first\" --all"
  },
  {
    name: "allows targeted commit with message text",
    command: "git commit package.json rispecs/doc.spec.md -m \"add new docs\""
  }
];

function runLegacy(command: string): number {
  const result = spawnSync(legacyValidator, [command], { encoding: "utf8" });

  if (result.status === null) {
    throw new Error(
      `legacy validator did not exit for ${JSON.stringify(command)}: ${result.error?.message ?? ""}`
    );
  }

  return result.status;
}

test("TypeScript git validator matches legacy shell verdicts", (t) => {
  if (!existsSync(legacyValidator)) {
    t.skip(
      `legacy validator not found at ${legacyValidator}; set LEGACY_GIT_COMMAND_VALIDATOR to run parity check`
    );
    return;
  }

  for (const fixture of fixtures) {
    const legacyExitCode = runLegacy(fixture.command);
    const tsVerdict = validateGitCommand(fixture.command);

    assert.equal(
      tsVerdict.exitCode,
      legacyExitCode,
      `${fixture.name}: ${fixture.command}`
    );
    assert.equal(tsVerdict.allowed, legacyExitCode === 0, `${fixture.name}: allowed`);
  }
});
