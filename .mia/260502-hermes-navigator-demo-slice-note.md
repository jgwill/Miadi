# Hermes Navigator demo-slice note

Date: 2026-05-02
Branch: `copilot/develop-multiverse-context-management`
Issues: `#250`, `#265`

## What changed
- added an isolated end-to-end smoke test for the branch demo slice:
  - `detect`
  - `context --format json`
  - `scene activate`
  - `scene list`
  - `scene snapshot`
  - `scene resume`
- hardened the `test_find_git_root_no_repo` case so it no longer depends on whether an unrelated ancestor directory is itself a git repo
- refreshed `rispecs/hermes-navigator/STATUS.md` to reflect the new demo-slice proof and current test count

## Verified now
- `python3 -m pytest runtime/hermes-navigator/tests -q` → `105 passed`
- `runtime/hermes-navigator/examples/demo-miadi-workspace.sh /usr/local/src/mightyeagle`
  completes successfully and exercises the isolated `HNAVIG_HOME` path end to end

## Runnable / tryable now
```bash
cd runtime/hermes-navigator
pip install -e .
./examples/demo-miadi-workspace.sh /usr/local/src/mightyeagle
```

## Top next step
Make the morning demo more informative by surfacing non-tmux workspace context in `hnavig context` / scene metadata, so the slice shows reusable project context even when tmux panes are absent.
