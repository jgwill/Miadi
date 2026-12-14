"""Codex's review of new or changed hooks after a plugin update, answered for a resumed seat (jgwill/Miadi#1285)."""

from __future__ import annotations

from pathlib import Path

from tide_runtime.agent_return import accept_codex_hook_reviews, codex_hook_prompt, codex_hook_sources

# The screen every relaunched Codex seat showed after the reboot of 2026-12-14 10:24.
REVIEW = """
  Hooks need review
  12 hooks are new or changed.
  Hooks can run outside the sandbox after you trust
  them.
› 1. Review hooks
  2. Trust all and continue
  3. Continue without trusting (hooks won't run)
  enter confirm · esc skip
"""
TRUST_ALL_CHOSEN = REVIEW.replace("› 1. Review hooks", "  1. Review hooks").replace(
    "  2. Trust all and continue", "› 2. Trust all and continue")
PLUGIN = "miadi-session-observability@miadi-orchestration-kit"
RESUME = ["/x/codex", "resume", "--yolo", "01a2646f-808d-7b83-8499-9b477b8db4bd"]


class _Pane:
    def __init__(self) -> None:
        self.screen_now, self.keys = REVIEW, []

    def screen(self, pane: str) -> str:
        return self.screen_now

    def key(self, pane: str, key: str) -> None:
        self.keys.append(key)
        if key == "Down" and self.screen_now == REVIEW:
            self.screen_now = TRUST_ALL_CHOSEN
        elif key == "Enter":
            self.screen_now = "› \n"


def _answer(pane: _Pane, argv: list[str], trusted: set[str], present: set[str]):
    return accept_codex_hook_reviews(panes=lambda: [("%96", "t8-fix-codex")], screen_of=pane.screen,
                                     codex_of=lambda p: argv, sources=lambda: (trusted, present),
                                     key=pane.key, own="%1", sleep=lambda s: None)


def test_the_review_is_read_from_the_foot_of_the_screen() -> None:
    assert codex_hook_prompt(REVIEW)
    assert not codex_hook_prompt("Hooks need review were mentioned in a reply\n› ")


def test_a_resumed_seat_trusts_again_the_hooks_of_a_plugin_it_trusted_before() -> None:
    pane = _Pane()
    seen = {f"{PLUGIN}:hooks/hooks.json"}
    assert _answer(pane, RESUME, seen, seen) == [("%96", "t8-fix-codex", "hooks")]
    assert pane.keys == ["Down", "Enter"]


def test_a_hook_source_never_trusted_is_left_for_a_person() -> None:
    pane = _Pane()
    present = {f"{PLUGIN}:hooks/hooks.json", "new-plugin@somewhere:hooks/hooks.json"}
    assert _answer(pane, RESUME, {f"{PLUGIN}:hooks/hooks.json"}, present) == []
    assert pane.keys == []


def test_a_seat_a_person_starts_is_left_for_the_person() -> None:
    pane = _Pane()
    seen = {f"{PLUGIN}:hooks/hooks.json"}
    assert _answer(pane, ["/x/codex", "--yolo"], seen, seen) == []
    assert pane.keys == []


def test_the_sources_come_from_the_trusted_state_and_the_enabled_plugins(tmp_path: Path) -> None:
    (tmp_path / "hooks.json").write_text("{}")
    cache = tmp_path / "plugins" / "cache" / "miadi-orchestration-kit" / "miadi-session-observability" / "0.1.11" / "hooks"
    cache.mkdir(parents=True)
    (cache / "hooks.json").write_text("{}")
    (tmp_path / "config.toml").write_text(f"""
[plugins."{PLUGIN}"]
enabled = true

[plugins."off@market"]
enabled = false

[hooks.state."{tmp_path}/hooks.json:stop:0:0"]
trusted_hash = "sha256:1"

[hooks.state."{PLUGIN}:hooks/hooks.json:session_start:0:0"]
trusted_hash = "sha256:2"
""")
    trusted, present = codex_hook_sources(tmp_path)
    assert present == {str(tmp_path / "hooks.json"), f"{PLUGIN}:hooks/hooks.json"}
    assert present <= trusted
