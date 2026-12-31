# 4 · E: for the session that takes phase 1

Read `plan.md`, then `STATUS.md` for the answers already given. Work in a worktree of jgwill/Miadi, and name jgwill/Miadi#1505 in each commit.

**A1, the change to `context7.json`:** add three entries, `"drop"` and `".agents/archived-skills"` in `excludeFolders`, `"_archived_*.md"` in `excludeFiles`. Then:

```bash
python3 rispecs/repository-housekeeping/research/index_weight.py --without app/drop drop   # expected on b0a334ac: 10,449,575 bytes
```

**A2:** `git status --short --ignored -- journal miadi-chronicle archives drop experiments stories plugins etc android mcp_server` in the canonical checkout. Names only, never contents.

**A3:** in the rehearsal, `cd packages/<pkg> && npm test` for the packages that cite a path, `node --test tests/` for the root, then the build. The branch is deleted afterwards.

**A6:** from 2027-01-20, read https://context7.com/jgwill/miadi without asking for a refresh. Near 2.6 million tokens, the low estimate is right. Near 3.4 million or more, the high one is, and D1 needs O1.

**Not in phase 1:** any `mv`, any `git rm` on `main`, a new repository, a rewrite of history.
