# Ref: jgwill/Miadi#691, jgwill/gaia#90
"""The unsent line at a shell prompt: read from the screen, kept, typed back after a restore."""

from __future__ import annotations

import dataclasses

import hashlib
import json
import os
import stat

import pytest

from tide_runtime import pane_drafts
from tide_runtime.agent_restore import PaneNow, execute, plan_drafts, shown
from tide_runtime.pane_drafts import (DraftStore, PaneView, _names_session, complete_line, dismiss, draft_from_screen,
                                      draft_capabilities, draft_labels, in_view, machine_lines, run,
                                      claim, due, mark_restored, observe, public, ready, release, reopen, unready,
                                      withdraw,
                                      line_that_ran, prompt_pattern, ran_on_screen, team_target, wait_for_prompt,
                                      waiting)

PROMPT = prompt_pattern()
P = "(base) mia@gaia:/a/src/Miadi-18$ "


@pytest.fixture(autouse=True)
def _no_capability_map_of_this_host(monkeypatch, tmp_path_factory) -> None:
    """These tests name folders that exist on gaia (/a/src/Miadi-18). Only a capability map a
    test wrote under its own temporary folder is read, so a result never depends on the host."""
    base = os.path.realpath(str(tmp_path_factory.getbasetemp()))
    real_root = pane_drafts._capability_root
    monkeypatch.setattr(pane_drafts, "_capability_root",
                        lambda path: real_root(path) if os.path.realpath(path).startswith(base + os.sep) else "")
    pane_drafts._capability_maps.clear()
MCTGO = " mctgo T5 t5-tide-multi-user-support-registration-in miadi-factory-$(tlid min) '@packages/tide @app/tide/"
STARTED = 1793000000.0


def _view(pane_id: str = "%1", command: str = "bash", in_view: bool = True, session: str = "mctgo-2610300833") -> PaneView:
    return PaneView(session, 0, 0, pane_id, command, "/a/src/Miadi-18", in_view)


def _observe(store: DraftStore, screens: dict[str, str], panes: dict[str, PaneView], now: float, **kw) -> list[dict]:
    kw.setdefault("waiting_of", lambda pid: True)  # every shell here waits at its prompt
    return observe(store, server_started=kw.pop("started", STARTED), panes=panes,
                   read_screen=lambda pane_id, lines: screens[pane_id], now=now, prompt=PROMPT,
                   session_id_of=kw.pop("session_id_of", lambda view: ""), **kw)


def test_the_draft_is_the_text_after_the_last_prompt() -> None:
    screen = f"banner\n{P}ls\nfile\n{P}{MCTGO}\n\n\n"
    assert draft_from_screen(screen, PROMPT) == MCTGO


def test_an_empty_prompt_is_an_empty_draft_and_output_after_a_prompt_is_no_prompt() -> None:
    assert draft_from_screen(f"{P}ls\nfile\n{P}\n", PROMPT) == ""
    assert draft_from_screen(f"{P}sleep 9\nstill running\n", PROMPT) is None
    assert draft_from_screen("no prompt here\n", PROMPT) is None


def test_continuation_lines_from_an_open_quote_join_the_draft() -> None:
    screen = f"{P}mctgo T1 t1-x 'first line\n> second line\n> \n"
    assert draft_from_screen(screen, PROMPT) == "mctgo T1 t1-x 'first line\nsecond line\n"


def test_a_root_prompt_and_a_plain_one_match() -> None:
    assert draft_from_screen("root@gaia:/etc# vi hosts\n", PROMPT) == "vi hosts"
    assert draft_from_screen("jgi@hu:~$ git push\n", PROMPT) == "git push"


def test_mctgo_names_its_team_and_session_past_its_options() -> None:
    assert team_target(MCTGO) == {"command": "mctgo", "team": "T5",
                                  "session": "t5-tide-multi-user-support-registration-in"}
    assert team_target("mctgo -a --mission p.v2 --authorized-by G T1 t1-x 'go'")["session"] == "t1-x"
    # --model and --env take a value (mct new, chronicle-tui 0.27.0): it is never read as the team.
    assert team_target("mctgo --model claude-fable-5-2 --env CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 T8 t8-x")["team"] == "T8"
    assert team_target("mctgo --code --fable T8 t8-x-2611231400")["session"] == "t8-x-2611231400"
    # mctdraftcm types the model after the session; the Code Mode wrappers name their team too.
    assert team_target("mctgo --code T8 t8-x-2611251200 --model claude-opus-5-5") == {
        "command": "mctgo", "team": "T8", "session": "t8-x-2611251200"}
    assert team_target("mctgocm --model sonnet T8 t8-y")["team"] == "T8"
    assert team_target("mctshcm -d T2 t2-sh")["session"] == "t2-sh"
    assert team_target("git status") is None


def test_a_draft_opens_typing_then_parks_when_idle_or_out_of_view(tmp_path) -> None:
    store = DraftStore(tmp_path, instance="gaia")
    screens = {"%1": f"{P}{MCTGO}\n"}
    events = _observe(store, screens, {"%1": _view()}, now=1000.0)
    assert [e["event_type"] for e in events] == ["tide.draft.opened"]
    (draft,) = store.read()
    assert draft.state == "typing" and draft.text == MCTGO and draft.kind == "mctgo"

    screens["%1"] = f"{P}{MCTGO} more\n"
    assert _observe(store, screens, {"%1": _view()}, now=1060.0) == []
    assert _observe(store, screens, {"%1": _view()}, now=1300.0) == []  # 240 s: under the 300 s default
    events = _observe(store, screens, {"%1": _view()}, now=1360.0)
    assert [(e["event_type"], e["payload"].get("reason")) for e in events] == [
        ("tide.draft.parked", "idle"), ("tide.draft.versioned", "idle")]

    screens["%1"] = f"{P}{MCTGO} more words\n"
    assert [e["event_type"] for e in _observe(store, screens, {"%1": _view()}, now=1370.0)] == ["tide.draft.resumed"]
    events = _observe(store, screens, {"%1": _view(in_view=False)}, now=1380.0)
    assert [(e["event_type"], e["payload"].get("reason")) for e in events] == [
        ("tide.draft.parked", "out of view"), ("tide.draft.versioned", "out of view")]
    assert events[1]["payload"]["version"] == 2


def test_events_carry_labels_and_never_the_words(tmp_path, monkeypatch) -> None:
    monkeypatch.delenv("MIADI_ACCOUNT_PERSON", raising=False)
    store = DraftStore(tmp_path, instance="gaia")
    (event,) = _observe(store, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=1000.0)
    line = (tmp_path / "drafts" / "events.jsonl").read_text()
    assert "tlid" not in line and "@packages" not in line
    assert event["privacy"] == {"classification": "internal", "content_included": False}
    assert event["source"]["kind"] == "terminal" and event["actor"]["kind"] == "local-user"
    assert event["payload"]["target_team"] == "T5" and event["payload"]["chars"] == len(MCTGO)
    assert event["payload"]["labels"] == {"paths": ["packages/tide", "app/tide/"], "team": "T5"}
    assert event["subject"]["id"] == event["correlation_id"]
    for name in ("drafts.json", "events.jsonl"):
        assert stat.S_IMODE((tmp_path / "drafts" / name).stat().st_mode) == 0o600


def test_enter_closes_the_draft_as_sent_and_erasing_it_as_cleared(tmp_path) -> None:
    store = DraftStore(tmp_path)
    panes = {"%1": _view("%1", session="work"), "%2": _view("%2", session="work")}
    _observe(store, {"%1": f"{P}echo hi\n", "%2": f"{P}rm -rf build\n"}, panes, now=1.0)
    events = _observe(store, {"%1": f"{P}echo hi\nhi\n{P}\n", "%2": f"{P}\n"}, panes, now=2.0)
    assert sorted(e["event_type"] for e in events) == ["tide.draft.cleared", "tide.draft.sent"]
    assert waiting(store, STARTED + 1) == []


def test_a_program_in_the_foreground_leaves_the_draft_open_until_the_prompt_says(tmp_path) -> None:
    # 2026-10-31: a bin-scripts reload ran npm in the foreground while readline kept the draft.
    store = DraftStore(tmp_path)
    draft = f"{P}mctgo T2 t2-x 'the primer'\n"
    _observe(store, {"%1": draft, "%2": f"{P}draft\n"},
             {"%1": _view("%1", session="work"), "%2": _view("%2", session="work")}, now=1.0)
    events = _observe(store, {}, {"%1": _view("%1", command="npm", session="work")}, now=2.0)
    assert [(e["event_type"], e["payload"].get("reason")) for e in events] == [("tide.draft.abandoned", "its pane closed")]
    (kept,) = [d for d in store.read() if d.state in {"typing", "parked"}]
    # The prompt comes back holding the same line: still a draft, same id.
    back = f"{P}mctgo T2 t2-x 'the primer'\nchanged 12 packages\nbin scripts Upgraded, reloading...Reloaded\n{draft}"
    assert all(e["event_type"] not in {"tide.draft.sent", "tide.draft.cleared"}
               for e in _observe(store, {"%1": back}, {"%1": _view("%1", session="work")}, now=3.0))
    assert [d.id for d in store.read() if d.state in {"typing", "parked"}] == [kept.id]
    # Enter: the line is on the screen as a command that ran, then an empty prompt.
    ran = f"{draft}starting t2-x\n{P}\n"
    events = _observe(store, {"%1": ran}, {"%1": _view("%1", session="work")}, now=4.0)
    assert [e["event_type"] for e in events] == ["tide.draft.versioned", "tide.draft.sent"]
    assert [d.state for d in store.read() if d.id == kept.id] == ["launching"]  # not done until it starts


def test_drafts_of_an_earlier_server_wait_untouched_for_the_restore(tmp_path) -> None:
    store = DraftStore(tmp_path)
    _observe(store, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=1.0)
    later = STARTED + 500
    # After the reboot the pane at that address shows an empty prompt: the old draft is not closed.
    assert _observe(store, {"%9": f"{P}\n"}, {"%9": _view("%9")}, now=2.0, started=later) == []
    (draft,) = waiting(store, later)
    events = mark_restored(store, [(draft.id, "%9", "mctgo-2610300833", 0, 0)], later, now=3.0)
    assert events[0]["event_type"] == "tide.draft.restored" and events[0]["subject"]["id"] == f"draft:{draft.id}"
    assert waiting(store, later) == []
    (moved,) = store.read()
    assert (moved.id, moved.pane_id, moved.server_started, moved.restores) == (draft.id, "%9", later, 1)


def test_the_restore_types_drafts_without_enter_and_never_logs_their_words(tmp_path) -> None:
    store = DraftStore(tmp_path)
    panes_before = {"%1": _view("%1", session="here"), "%2": _view("%2", session="gone"),
                    "%3": PaneView("gone", 1, 0, "%3", "bash", "/w", True), "%4": _view("%4", session="busy")}
    _observe(store, {p: f"{P}draft {p}\n" for p in panes_before}, panes_before, now=1.0)
    drafts = waiting(store, STARTED + 1)
    panes_now = {("here", 0, 0): PaneNow("here", 0, 0, "%11", "bash", "/w"),
                 ("busy", 0, 0): PaneNow("busy", 0, 0, "%14", "claude", "/w")}
    steps = {s.command: s for s in plan_drafts(drafts, panes_now)}
    assert steps["draft %1"].pane_id == "%11"
    assert {steps["draft %2"].create, steps["draft %3"].create} == {"session", "window"}
    assert steps["draft %4"].action == "skip"
    assert "draft %1" not in json.dumps(shown(steps["draft %1"]))

    sent: list[tuple[str, str, bool]] = []
    done = execute([steps["draft %1"]], send=lambda pane, text, enter: sent.append((pane, text, enter)),
                   current_command=lambda pane: "bash", prompt_ready=lambda pane: True, sleep=lambda s: None)
    assert sent == [("%11", "draft %1", False)] and done[0].done == "typed: draft"


def test_typing_waits_for_an_empty_prompt_past_the_saved_screen() -> None:
    screens = iter([f"{P}{MCTGO}\n", "banner\n", f"{P}{MCTGO}\nbanner\n{P}\n"])
    ticks = iter(range(100))
    assert wait_for_prompt("%1", read_screen=lambda pane, lines: next(screens), prompt=PROMPT,
                           sleep=lambda s: None, clock=lambda: next(ticks))
    assert not wait_for_prompt("%1", timeout=3, read_screen=lambda pane, lines: "banner\n", prompt=PROMPT,
                               sleep=lambda s: None, clock=lambda: next(ticks))


def test_the_digest_is_keyed_with_a_secret_of_this_host(tmp_path) -> None:
    store = DraftStore(tmp_path)
    assert store.digest("mctgo T1 x") == DraftStore(tmp_path).digest("mctgo T1 x")
    assert store.digest("mctgo T1 x") != hashlib.sha256(b"mctgo T1 x").hexdigest()[:16]
    assert store.digest("mctgo T1 x") != DraftStore(tmp_path / "other").digest("mctgo T1 x")
    assert stat.S_IMODE((tmp_path / "drafts" / ".key").stat().st_mode) == 0o600


def test_a_sent_mctgo_draft_is_started_once_its_session_runs_an_agent(tmp_path) -> None:
    store = DraftStore(tmp_path)
    _observe(store, {"%1": f"{P}{MCTGO}'\n"}, {"%1": _view()}, now=1.0)
    versioned, sent = _observe(store, {"%1": f"{P}{MCTGO}'\nstarting\n{P}\n"}, {"%1": _view()}, now=2.0,
                               agent_for=lambda view: None)
    assert (versioned["event_type"], sent["event_type"]) == ("tide.draft.versioned", "tide.draft.sent")
    target = "t5-tide-multi-user-support-registration-in"
    seat = PaneView(target, 0, 0, "%7", "claude", "/w", False, pane_pid=42)
    agents = {"%7": {"kind": "claude", "state": "running", "session_id": "abc-123"}}
    panes = {"%1": _view(), "%7": seat}
    screens = {"%1": f"{P}\n", "%7": f"{P}\n"}
    assert _observe(store, screens, {"%1": _view(), "%7": PaneView(target, 0, 0, "%7", "bash", "/w", False)},
                    now=3.0, agent_for=lambda view: None) == []
    (started,) = _observe(store, screens, panes, now=4.0, agent_for=lambda view: agents.get(view.pane_id))
    assert started["event_type"] == "tide.draft.started"
    assert started["causation_id"] == sent["id"] and started["payload"]["session_id"] == "abc-123"
    assert started["subject"] == sent["subject"]
    assert _observe(store, screens, panes, now=5.0, agent_for=lambda view: agents.get(view.pane_id)) == []


def test_a_mctgo_draft_is_labelled_by_what_it_names_never_by_its_sentences() -> None:
    text = ("mctgo T5 t5-x '@packages/tide @app/api/tide/ /workspace/repos/jgwill/miadi-orchestration-kit/packages/miadi/deb/"
            " see https://miadi-review-service.vercel.app/review/d04556fd-b698-447e-95d2-7db2d03a379d and"
            " miadi-chronicle://548, @miadi/game, jgwill/Miadi#691; mail ava@jgwill.com")
    assert draft_labels(text, "T5") == {
        "paths": ["packages/tide", "app/api/tide/", "/workspace/repos/jgwill/miadi-orchestration-kit/packages/miadi/deb/"],
        "packages": ["@miadi/game"],
        "repositories": ["jgwill/Miadi", "jgwill/miadi-orchestration-kit"],
        "addresses": ["miadi-review://d04556fd-b698-447e-95d2-7db2d03a379d", "miadi-chronicle://548"],
        "issues": ["jgwill/Miadi#691"],
        "team": "T5",
    }
    assert draft_labels("mctgo T1 t1-x '@app/tide/ … jgwill/Miadi#691'", "T1") == {
        "paths": ["app/tide/"], "repositories": ["jgwill/Miadi"], "issues": ["jgwill/Miadi#691"], "team": "T1"}


def _capability_repo(root, repository: str = "jgwill/Example"):
    """A repository with a capability map: two packages, a skill inside one, a command, the
    repository's own package, and three lines that are not entries."""
    address = f"miadi-capability://{repository}"
    rows = [
        {"schema": "medicine-wheel/repository-capabilities", "version": 1, "repository": repository},
        {"kind": "package", "name": "@miadi/episode-ui", "address": f"{address}/package/@miadi/episode-ui", "grounding": ["packages/episode-ui/package.json"]},
        {"kind": "package", "name": "@miadi/chronicle-tui", "address": f"{address}/package/@miadi/chronicle-tui", "grounding": ["packages/chronicle-tui/package.json"]},
        {"kind": "cli", "name": "mct", "package": "@miadi/chronicle-tui", "address": f"{address}/cli/mct", "grounding": ["packages/chronicle-tui/package.json"]},
        {"kind": "package", "name": "@miadi/review-service", "address": f"{address}/package/@miadi/review-service", "grounding": ["packages/review-service/package.json"]},
        {"kind": "skill", "name": "miadi-review", "address": f"{address}/skill/miadi-review", "grounding": ["packages/review-service/skills/miadi-review/SKILL.md"]},
        {"kind": "package", "name": "@miadi/app", "address": f"{address}/package/@miadi/app", "grounding": ["package.json"]},
        {"kind": "package", "name": "@miadi/elsewhere", "address": "https://example.com/not-a-capability", "grounding": ["packages/elsewhere/package.json"]},
        {"kind": "package", "name": "@miadi/spaced", "address": f"{address}/package/a b", "grounding": ["packages/spaced/package.json"]},
    ]
    (root / ".miadi").mkdir(parents=True)
    (root / ".miadi" / "capabilities.jsonl").write_text("\n".join(json.dumps(row) for row in rows) + "\nnot json\n")
    for folder in ("packages/episode-ui", "packages/chronicle-tui/src", "packages/review-service/skills/miadi-review", "app/chronicle"):
        (root / folder).mkdir(parents=True)
    return address


def test_a_draft_names_the_capabilities_its_paths_and_packages_name(tmp_path) -> None:
    repo = tmp_path / "repo"
    address = _capability_repo(repo)
    text = (f"mctgo T8 t8-x '{repo}/packages/episode-ui {repo}/packages/review-service/skills/miadi-review/SKILL.md"
            f" {repo}/ {repo}/app/chronicle/ {repo}/packages/elsewhere {repo}/packages/spaced"
            " @packages/chronicle-tui/src and @miadi/review-service")
    labels = draft_labels(text, "T8", str(repo))
    assert labels["capabilities"] == [
        f"{address}/package/@miadi/episode-ui",  # the folder a package is grounded in
        f"{address}/skill/miadi-review",  # the deepest folder wins: the skill, not the package that holds it
        f"{address}/package/@miadi/chronicle-tui",  # a path with no leading slash, in the pane's repository; never its command
        f"{address}/package/@miadi/review-service",  # by its package name
    ]
    # The repository's own folder and a folder with no capability name none, and an address that
    # is not a capability address never becomes a label.
    assert all("@miadi/app" not in c and "example.com" not in c and " " not in c for c in labels["capabilities"])
    # Labels, never sentences: every one is an address.
    assert all(c.startswith("miadi-capability://jgwill/Example/") for c in labels["capabilities"])


def test_a_capability_is_found_through_a_link_and_from_another_repository(tmp_path) -> None:
    repo, other = tmp_path / "repo", tmp_path / "other"
    address = _capability_repo(repo)
    other_address = _capability_repo(other, "jgwill/Other")
    (tmp_path / "link").symlink_to(repo)  # /a/src/Miadi is /a/src/Miadi-18
    # The pane is in no repository: each absolute path finds its own.
    assert draft_capabilities([f"{tmp_path}/link/packages/episode-ui/", f"{other}/packages/chronicle-tui"], [], str(tmp_path)) == [
        f"{address}/package/@miadi/episode-ui", f"{other_address}/package/@miadi/chronicle-tui"]
    # A package is looked up in every repository the draft touches, and nowhere else.
    assert draft_capabilities([f"{other}/app/chronicle"], ["@miadi/episode-ui"], str(repo)) == [
        f"{address}/package/@miadi/episode-ui", f"{other_address}/package/@miadi/episode-ui"]
    assert draft_capabilities([], ["@miadi/episode-ui"], str(tmp_path)) == []


def test_a_draft_that_touches_no_mapped_repository_has_no_capability_label(tmp_path) -> None:
    assert "capabilities" not in draft_labels("mctgo T1 t1-x '@packages/tide @miadi/tide /nowhere/packages/tide'", "T1", str(tmp_path))
    assert "capabilities" not in draft_labels("mctgo T1 t1-x '@packages/tide'", "T1")
    assert draft_capabilities(["../../etc", "$UNSET_HERE/packages/x", "~nobody-here/x"], [], "relative/cwd") == []


def test_the_capability_map_is_read_again_when_it_changes(tmp_path) -> None:
    repo = tmp_path / "repo"
    address = _capability_repo(repo)
    path = [f"{repo}/packages/new-one"]
    assert draft_capabilities(path, [], "") == []
    map_file = repo / ".miadi" / "capabilities.jsonl"
    map_file.write_text(map_file.read_text() + json.dumps(
        {"kind": "package", "name": "@miadi/new-one", "address": f"{address}/package/@miadi/new-one", "grounding": ["packages/new-one/package.json"]}) + "\n")
    os.utime(map_file, (STARTED, STARTED))
    assert draft_capabilities(path, [], "") == [f"{address}/package/@miadi/new-one"]


def test_events_and_the_list_carry_the_capabilities_and_never_the_words(tmp_path) -> None:
    repo = tmp_path / "repo"
    address = _capability_repo(repo)
    store = DraftStore(tmp_path / "state", instance="gaia")
    view = PaneView("mctgo-2611130417", 0, 0, "%1", "bash", str(repo), False)
    events = _observe(store, {"%1": f"{P}mctgo T8 t8-x 'look at @packages/episode-ui before anything\n"}, {"%1": view}, now=1000.0)
    assert events and all(e["payload"]["labels"]["capabilities"] == [f"{address}/package/@miadi/episode-ui"] for e in events)
    (draft,) = store.read()
    assert public(draft)["labels"] == {"paths": ["packages/episode-ui"], "capabilities": [f"{address}/package/@miadi/episode-ui"], "team": "T8"}
    labelled = [e for e in events if not e["privacy"]["content_included"]]
    assert labelled and all("before anything" not in json.dumps(e) for e in labelled)


def test_a_review_as_the_connector_writes_it_is_labelled_in_the_reference_form() -> None:
    uuid = "d04556fd-b698-447e-95d2-7db2d03a379d"
    assert draft_labels(f"mctgo T6 t6-x 'read miadi-review:{uuid} and miadi-review://{uuid}'", "T6")["addresses"] == [f"miadi-review://{uuid}"]
    assert "addresses" not in draft_labels("mctgo T6 t6-x 'the miadi-review:skill and a-miadi-review:d04556fd'", "T6")


def test_only_a_mctgo_draft_versions_its_words_and_only_when_they_changed(tmp_path) -> None:
    store = DraftStore(tmp_path)
    panes = {"%1": _view("%1", in_view=False), "%2": _view("%2", in_view=False, session="work")}
    screens = {"%1": f"{P}{MCTGO}\n", "%2": f"{P}git status\n"}
    events = _observe(store, screens, panes, now=1.0)
    versions = [e for e in events if e["event_type"] == "tide.draft.versioned"]
    assert [e["payload"]["pane"] for e in versions] == ["mctgo-2610300833:0.0"]
    assert versions[0]["privacy"]["content_included"] is True
    assert (versions[0]["payload"]["text"], versions[0]["payload"]["version"]) == (MCTGO, 1)
    assert all("labels" not in e["payload"] for e in events if e["payload"]["kind"] == "shell")
    assert "git status" not in (tmp_path / "drafts" / "events.jsonl").read_text()
    assert _observe(store, screens, panes, now=2.0) == []  # unchanged: no second version


def test_the_actor_is_the_bound_person_when_the_account_has_one(tmp_path, monkeypatch) -> None:
    monkeypatch.setenv("MIADI_ACCOUNT_PERSON", "person-123")
    (event,) = _observe(DraftStore(tmp_path), {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=1.0)
    assert event["actor"] == {"kind": "person", "id": "person-123"}


def test_a_draft_is_versioned_only_once_it_names_its_session(tmp_path) -> None:
    store = DraftStore(tmp_path)
    away = {"%1": _view(in_view=False)}
    for text in ("mctgo ", "mctgo T1", "git status"):  # the mctdraft prefill, a team alone, no mctgo
        events = _observe(store, {"%1": f"{P}{text}\n"}, away, now=1.0)
        assert "tide.draft.versioned" not in [e["event_type"] for e in events], text
    events = _observe(store, {"%1": f"{P}mctgo T1 t1-x 'go\n"}, away, now=2.0)
    assert [e["payload"]["version"] for e in events if e["event_type"] == "tide.draft.versioned"] == [1]


def test_an_attached_pane_no_focused_client_shows_is_out_of_view_and_its_draft_versions(tmp_path) -> None:
    # Ten clients attached, one terminal focused: only that client's session is in view.
    assert in_view(True, True, 1, "$7", {"$7"}) and not in_view(True, True, 1, "$3", {"$7"})
    assert not in_view(True, True, 1, "$3", set())  # focus was reported once: another application has it
    assert in_view(True, True, 1, "$3", None) and not in_view(True, True, 0, "$3", None)  # never reported
    assert not in_view(False, True, 1, "$7", {"$7"})
    store = DraftStore(tmp_path)
    draft = f"{P}mctgo T1 t8-t1-miadi-attention-stateloom-integration-$(tlid min) 'the primer\n"
    _observe(store, {"%1": draft}, {"%1": _view(in_view=in_view(True, True, 1, "$7", {"$7"}))}, now=1.0)
    events = _observe(store, {"%1": draft}, {"%1": _view(in_view=in_view(True, True, 1, "$7", {"$2"}))}, now=5.0)
    assert [(e["event_type"], e["payload"].get("reason")) for e in events] == [
        ("tide.draft.parked", "out of view"), ("tide.draft.versioned", "out of view")]


def test_a_session_named_with_tlid_is_matched_by_its_prefix_once_made_after_the_send() -> None:
    target = "t8-t1-miadi-attention-stateloom-integration-$(tlid"
    made = PaneView("t8-t1-miadi-attention-stateloom-integration-2610310455", 0, 0, "%5", "claude", "/w", False,
                    session_created=1000.0)
    assert _names_session(target, made, sent_at=998.0)
    assert not _names_session(target, made, sent_at=1100.0)  # older than the send: another session
    assert not _names_session("t1-x", made, sent_at=998.0)
    assert _names_session("t1-x", PaneView("t1-x", 0, 0, "%6", "claude", "/w", False), sent_at=0.0)


def test_a_draft_being_typed_back_is_not_opened_twice_and_an_old_pair_keeps_the_carried_draft(tmp_path) -> None:
    store = DraftStore(tmp_path)
    _observe(store, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=1.0)
    later = STARTED + 500
    (draft,) = waiting(store, later)
    before = claim(store, draft.id, "%9", later, now=10.0)
    # The restore has typed it, the observer looks before mark_restored: no second draft.
    assert _observe(store, {"%9": f"{P}{MCTGO}\n"}, {"%9": _view("%9")}, now=11.0, started=later) == []
    assert _observe(store, {"%9": f"{P}\n"}, {"%9": _view("%9")}, now=12.0, started=later) == []  # nor closed
    mark_restored(store, [(draft.id, "%9", "mctgo-2610300833", 0, 0)], later, now=13.0)
    assert [d.id for d in store.read() if d.state in {"restored", "typing", "parked"}] == [draft.id]

    # A failed type gives it back to the next restore.
    other = DraftStore(tmp_path / "b")
    _observe(other, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=1.0)
    (lost,) = waiting(other, later)
    release(other, lost.id, claim(other, lost.id, "%9", later, now=10.0))
    assert [d.id for d in waiting(other, later)] == [lost.id]

    # A pair opened before this fix: the newer one closes, naming the draft that stays.
    pair = DraftStore(tmp_path / "c")
    _observe(pair, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=1.0)
    (carried,) = waiting(pair, later)
    # The screen tmux restored shows the carried draft: no second draft opens from it (#1285).
    assert _observe(pair, {"%9": f"{P}{MCTGO}\n"}, {"%9": _view("%9")}, now=2.0, started=later) == []
    with pair.locked() as drafts:  # the pair an observer before #1285 opened
        drafts.append(dataclasses.replace(carried, id="0d0735e6ee8e", server_started=later, pane_id="%9",
                                          opened_at=2.0, changed_at=2.0, seen_at=2.0))
    mark_restored(pair, [(carried.id, "%9", "mctgo-2610300833", 0, 0)], later, now=3.0)
    events = _observe(pair, {"%9": f"{P}{MCTGO}\n"}, {"%9": _view("%9", in_view=False)}, now=4.0, started=later)
    closed = [e for e in events if e["event_type"] == "tide.draft.abandoned"]
    assert len(closed) == 1 and closed[0]["payload"]["reason"] == f"a duplicate of draft:{carried.id}"
    assert [d.id for d in pair.read() if d.state in {"restored", "typing", "parked"}] == [carried.id]


def test_a_draft_opened_by_mctdraft_carries_its_session_id_and_started_finds_the_agent_by_it(tmp_path) -> None:
    store = DraftStore(tmp_path)
    sid = "0f4c9a2e-7b1d-4e8a-9c3f-2a6b8d1e5f70"
    given = lambda view: sid if view.session == "mctgo-2610310527" else ""  # noqa: E731
    draft = f"{P}mctgo T8 t8-topic-2610310527 'go\n"
    panes = {"%1": _view(session="mctgo-2610310527")}
    events = _observe(store, {"%1": draft}, panes, now=1.0, session_id_of=given)
    events += _observe(store, {"%1": f"{draft}ok\n{P}\n"}, {"%1": _view(session="mctgo-2610310527")}, now=2.0,
                       session_id_of=given, agent_for=lambda view: None)
    assert [e["event_type"] for e in events] == ["tide.draft.opened", "tide.draft.versioned", "tide.draft.sent"]
    assert {e["payload"]["session_id"] for e in events} == {sid}
    # The agent runs in a session of another name: the id finds it, the name would not.
    seat = PaneView("t8-renamed", 0, 0, "%7", "claude", "/w", False, pane_pid=42, session_created=1.5)
    agents = {"%7": {"kind": "claude", "state": "running", "session_id": sid}}
    (started,) = _observe(store, {"%1": f"{P}\n"}, {"%1": _view(session="mctgo-2610310527"), "%7": seat}, now=3.0,
                          session_id_of=given, agent_for=lambda view: agents.get(view.pane_id))
    assert (started["event_type"], started["payload"]["session_id"], started["payload"]["matched_by"]) == (
        "tide.draft.started", sid, "session_id")
    assert "planned_session_id" not in started["payload"]


def test_started_falls_back_to_the_name_and_says_which_id_was_planned(tmp_path) -> None:
    store = DraftStore(tmp_path)
    sid = "0f4c9a2e-7b1d-4e8a-9c3f-2a6b8d1e5f70"
    _observe(store, {"%1": f"{P}mctgo T1 t1-x 'go\n"}, {"%1": _view()}, now=1.0, session_id_of=lambda view: sid)
    _observe(store, {"%1": f"{P}mctgo T1 t1-x 'go\nok\n{P}\n"}, {"%1": _view()}, now=2.0, agent_for=lambda view: None)
    seat = PaneView("t1-x", 0, 0, "%7", "claude", "/w", False, pane_pid=42)
    other = {"%7": {"kind": "claude", "state": "running", "session_id": "another-id"}}
    (started,) = _observe(store, {"%1": f"{P}\n"}, {"%1": _view(), "%7": seat}, now=3.0,
                          agent_for=lambda view: other.get(view.pane_id))
    assert started["payload"]["matched_by"] == "name" and started["payload"]["session_id"] == "another-id"
    assert started["payload"]["planned_session_id"] == sid


def test_the_restore_gives_a_draft_its_session_id_back(tmp_path) -> None:
    store = DraftStore(tmp_path)
    sid = "0f4c9a2e-7b1d-4e8a-9c3f-2a6b8d1e5f70"
    _observe(store, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=1.0, session_id_of=lambda view: sid)
    (step,) = plan_drafts(waiting(store, STARTED + 1), {("mctgo-2610300833", 0, 0): PaneNow("mctgo-2610300833", 0, 0, "%9", "bash", "/w")})
    assert step.draft_session_id == sid


def test_a_ceremony_or_circle_as_typed_is_labelled_in_the_reference_form() -> None:
    text = ("mctgo T2 t2-x 'you would be joining ceremony:cbb43f10-d71e-491d-bcf9-af7fb1141c79 which was opened"
            " for miadi-chronicle://1002, also miadi-ceremony:2391ad4f-6dbb-4823-bcda-a784c3dae857 and"
            " miadi-circle://circle:1791110394383:jj1ql8, seen in circle:1791110394383:jj1ql8 and"
            " miadi-staging-episodes-circle:1791110394384:abc123'")
    assert draft_labels(text, "T2")["addresses"] == [
        "miadi-chronicle://1002",
        "miadi-circle://circle:1791110394383:jj1ql8",
        "miadi-ceremony://cbb43f10-d71e-491d-bcf9-af7fb1141c79",
        "miadi-ceremony://2391ad4f-6dbb-4823-bcda-a784c3dae857",
    ]


def test_a_withdrawn_draft_is_never_restored_nor_reopened_from_the_same_words(tmp_path) -> None:
    store = DraftStore(tmp_path)
    _observe(store, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=1.0)
    (draft,) = store.read()
    event = withdraw(store, draft.id[:6], "another session took this work", now=2.0)
    assert (event["event_type"], event["payload"]["reason"]) == ("tide.draft.withdrawn", "another session took this work")
    assert event["subject"]["id"] == f"draft:{draft.id}"
    assert _observe(store, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=3.0) == []  # still on the screen
    assert waiting(store, STARTED + 1) == [] and plan_drafts(waiting(store, STARTED + 1), {}) == []
    try:
        withdraw(store, draft.id)
        raise AssertionError("withdrew a closed draft")
    except LookupError as error:
        assert "withdrawn, not open" in str(error)
    events = _observe(store, {"%1": f"{P}{MCTGO} changed\n"}, {"%1": _view()}, now=4.0)
    assert [e["event_type"] for e in events] == ["tide.draft.opened"] and events[0]["subject"]["id"] != f"draft:{draft.id}"


def test_the_list_gives_tide_what_it_shows_without_the_words(tmp_path) -> None:
    store = DraftStore(tmp_path)
    sid = "0f4c9a2e-7b1d-4e8a-9c3f-2a6b8d1e5f70"
    _observe(store, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view(in_view=False)}, now=1.0, session_id_of=lambda view: sid)
    (draft,) = store.read()
    view = public(draft)
    assert set(view) == {"id", "subject", "state", "kind", "pane", "team", "target_session", "session_id", "labels", "completion",
                         "version", "chars", "in_view", "reason", "send_at", "scheduler", "window_seconds",
                         "opened_at", "changed_at", "closed_at", "sent_at", "started_at", "started_session",
                         "started_session_id"}
    assert (view["team"], view["target_session"], view["session_id"], view["version"]) == (
        "T5", "t5-tide-multi-user-support-registration-in", sid, 1)
    assert "tlid" not in json.dumps(view) and view["labels"]["team"] == "T5"


READY = f"{P}mctgo T2 t2-x 'the primer, complete'\n"


def _ready_store(tmp_path, in_view: bool = False) -> tuple[DraftStore, str]:
    store = DraftStore(tmp_path)
    _observe(store, {"%1": READY}, {"%1": _view(in_view=in_view)}, now=1.0)
    (draft,) = store.read()
    return store, draft.id


def _due(store, screen=READY, in_view=False, guard=0, now=200.0, pressed=None, command="bash"):
    pressed = [] if pressed is None else pressed
    events = due(store, server_started=STARTED, panes={"%1": _view(in_view=in_view, command=command)},
                 read_screen=lambda pane, lines: screen, guard=lambda pane: guard,
                 press=pressed.append, now=now, prompt=PROMPT)
    return events, pressed


def test_a_flag_is_consent_for_one_complete_mctgo_text_and_its_words_become_a_version(tmp_path) -> None:
    store, draft_id = _ready_store(tmp_path, in_view=True)
    events = ready(store, draft_id, send_at=100.0, now=2.0)
    assert [e["event_type"] for e in events] == ["tide.draft.versioned", "tide.draft.readied"]
    flagged = events[1]["payload"]
    assert flagged["send_at"].startswith("1970-01-01T00:01:40") and flagged["window_seconds"] == 3600
    assert flagged["digest"] == events[0]["payload"]["digest"]
    (draft,) = store.read()
    assert draft.state == "ready" and public(draft)["send_at"] == flagged["send_at"]
    # Nothing moves while the flagged text holds, in view or out of it.
    assert _observe(store, {"%1": READY}, {"%1": _view(in_view=False)}, now=500.0) == []
    other = DraftStore(tmp_path / "b")
    for text, why in ((f"{P}git status\n", "not a mctgo line"), (f"{P}mctgo T2\n", "not a mctgo line")):
        _observe(other, {"%2": text}, {"%2": _view("%2", session="work")}, now=1.0)
        (open_one,) = [d for d in other.read() if d.state in {"typing", "parked"}]
        try:
            ready(other, open_one.id, send_at=100.0, now=2.0)
            raise AssertionError(f"flagged {text!r}")
        except LookupError as error:
            assert why in str(error)
        withdraw(other, open_one.id)
    try:
        ready(store, draft_id, send_at=300.0, now=2.0)
        raise AssertionError("flagged twice")
    except LookupError as error:
        assert "ready" in str(error)


def test_a_changed_text_ends_the_flag_and_the_person_can_end_it_too(tmp_path) -> None:
    store, draft_id = _ready_store(tmp_path)
    ready(store, draft_id, send_at=100.0, now=2.0)
    events = _observe(store, {"%1": READY.replace("complete", "complete, and more")}, {"%1": _view()}, now=3.0)
    assert [(e["event_type"], e["payload"].get("reason")) for e in events][0] == ("tide.draft.unreadied", "the text changed")
    (draft,) = store.read()
    assert draft.state != "ready" and not draft.ready_digest and public(draft)["send_at"] is None
    store2, id2 = _ready_store(tmp_path / "b")
    ready(store2, id2, judged=True, now=2.0)
    (event,) = unready(store2, id2, now=3.0)
    assert (event["event_type"], event["payload"]["reason"]) == ("tide.draft.unreadied", "unflagged by the person")


def test_at_its_moment_tide_presses_enter_once_when_the_three_checks_hold(tmp_path) -> None:
    store, draft_id = _ready_store(tmp_path)
    ready(store, draft_id, send_at=100.0, now=2.0)
    assert _due(store, now=50.0) == ([], [])  # not yet
    events, pressed = _due(store)
    assert pressed == ["%1"] and [(e["event_type"], e["payload"]["sent"]) for e in events] == [("tide.draft.due", True)]
    assert _due(store, now=210.0) == ([], [])  # once


def test_a_timed_send_holds_when_the_text_differs_the_guard_objects_or_the_person_looks(tmp_path) -> None:
    for name, kwargs, reason in (
        ("a", {"screen": READY.replace("complete", "changed")}, "does not show the flagged text"),
        ("b", {"guard": 1}, "pane-write-guard did not say clear (1)"),
        ("c", {"in_view": True}, "a focused terminal shows the pane"),
        ("d", {"command": "node"}, "the pane runs node"),
    ):
        store, draft_id = _ready_store(tmp_path / name)
        ready(store, draft_id, send_at=100.0, now=2.0)
        events, pressed = _due(store, **kwargs)
        assert pressed == [] and len(events) == 1, name
        assert events[0]["payload"]["sent"] is False and reason in events[0]["payload"]["reason"], name
        assert _due(store, now=260.0, **kwargs) == ([], []), name  # the same hold is written once
    # The person looked away: the next look sends it.
    store, draft_id = _ready_store(tmp_path / "e")
    ready(store, draft_id, send_at=100.0, now=2.0)
    _due(store, in_view=True)
    events, pressed = _due(store, now=300.0)
    assert pressed == ["%1"] and events[0]["payload"]["sent"] is True


def test_a_send_not_made_within_its_window_ends_the_flag(tmp_path) -> None:
    store, draft_id = _ready_store(tmp_path)
    ready(store, draft_id, send_at=100.0, window=600.0, now=2.0)
    events, pressed = _due(store, in_view=True, now=800.0)
    assert pressed == [] and [(e["event_type"], e["payload"].get("reason")) for e in events] == [
        ("tide.draft.due", "its window closed"), ("tide.draft.unreadied", "its window closed")]


def test_a_restore_keeps_the_flag_of_an_unchanged_text(tmp_path) -> None:
    store, draft_id = _ready_store(tmp_path)
    ready(store, draft_id, send_at=100.0, now=2.0)
    later = STARTED + 500
    (waiting_draft,) = waiting(store, later)
    (event,) = mark_restored(store, [(waiting_draft.id, "%9", "mctgo-2610300833", 0, 0)], later, now=3.0)
    assert event["payload"]["ready"] is True and store.read()[0].state == "ready"


def test_a_door_acting_for_a_person_names_them_as_the_actor_of_their_decision(tmp_path, monkeypatch) -> None:
    monkeypatch.delenv("MIADI_ACCOUNT_PERSON", raising=False)
    store, draft_id = _ready_store(tmp_path)
    events = ready(store, draft_id, send_at=100.0, now=2.0, by="person-guillaume")
    assert events[-1]["actor"] == {"kind": "person", "id": "person-guillaume"}
    assert [e["event_type"] for e in events] == ["tide.draft.readied"]  # already versioned when it parked
    sent, _ = _due(store)
    assert sent[0]["payload"]["flagged_by"] == "person-guillaume"
    store2, id2 = _ready_store(tmp_path / "b")
    ready(store2, id2, judged=True, now=2.0)
    (event,) = unready(store2, id2, now=3.0, by="person-ava")
    assert event["actor"] == {"kind": "person", "id": "person-ava"}
    assert withdraw(store2, id2, now=4.0, by="person-ava")["actor"]["id"] == "person-ava"
    assert withdraw(store, draft_id, now=5.0)["actor"]["kind"] == "local-user"  # without --by, as before
    try:
        ready(DraftStore(tmp_path / "c"), "x", judged=True, by="a person; rm")
        raise AssertionError("took a malformed id")
    except LookupError as error:
        assert "not a person id" in str(error)


def test_a_wrong_closure_is_reopened_under_its_own_id_and_waits_for_the_restore(tmp_path) -> None:
    store = DraftStore(tmp_path)
    sid = "0f4c9a2e-7b1d-4e8a-9c3f-2a6b8d1e5f70"
    _observe(store, {"%1": READY}, {"%1": _view(in_view=False)}, now=1.0, session_id_of=lambda view: sid)
    _observe(store, {"%1": f"{P}\n"}, {"%1": _view()}, now=2.0)  # erased: cleared
    (draft,) = store.read()
    assert draft.state == "cleared"
    event = reopen(store, draft.id, "the closure was wrong", now=3.0, by="person-guillaume", locate=lambda d: None)
    assert (event["event_type"], event["payload"]["closed_as"], event["actor"]["id"]) == (
        "tide.draft.reopened", "cleared", "person-guillaume")
    assert event["payload"]["session_id"] == sid and event["subject"]["id"] == f"draft:{draft.id}"
    (back,) = waiting(store, STARTED + 1)
    assert back.id == draft.id and back.version == draft.version
    try:
        reopen(store, draft.id, locate=lambda d: None)
        raise AssertionError("reopened an open draft")
    except LookupError as error:
        assert "only a closed draft" in str(error)


def test_the_restore_never_types_over_text_already_at_a_prompt() -> None:
    ticks = iter(range(100))
    assert wait_for_prompt("%1", timeout=3, read_screen=lambda pane, lines: f"{P}someone typing\n", prompt=PROMPT,
                           sleep=lambda s: None, clock=lambda: next(ticks)) is False
    assert wait_for_prompt("%1", timeout=3, read_screen=lambda pane, lines: "another shell> \n", prompt=PROMPT,
                           sleep=lambda s: None, clock=lambda: next(ticks)) is None
    step = plan_drafts([], {})
    assert step == []
    sent: list = []
    from tide_runtime.agent_restore import RestoreStep
    draft_step = RestoreStep(action="draft", session="s", window=0, pane=0, session_id="abc", name="mctgo",
                             state="parked", command="mctgo T1 t1-x 'go'", kind="draft", pane_id="%1")
    (done,) = execute([draft_step], send=lambda *a: sent.append(a), current_command=lambda pane: "bash",
                      prompt_ready=lambda pane: False, sleep=lambda s: None)
    assert sent == [] and done.done == "skipped: the prompt already holds text"


def test_a_sent_draft_whose_session_never_starts_is_unstarted_and_restorable(tmp_path) -> None:
    store = DraftStore(tmp_path)
    line = f"{P}mctgo T2 t2-never 'the primer'\n"
    _observe(store, {"%1": line}, {"%1": _view()}, now=1.0)
    _observe(store, {"%1": f"{line}{P}\n"}, {"%1": _view()}, now=2.0, agent_for=lambda view: None)
    (draft,) = store.read()
    assert draft.state == "launching" and draft.text == "mctgo T2 t2-never 'the primer'"
    # A new line at the same prompt is a new draft: the launching one no longer owns that prompt.
    _observe(store, {"%1": f"{P}ls\n"}, {"%1": _view()}, now=3.0, agent_for=lambda view: None)
    assert sorted(d.state for d in store.read()) == ["launching", "typing"]
    events = _observe(store, {"%1": f"{P}ls\n"}, {"%1": _view()}, now=2.0 + 600, agent_for=lambda view: None)
    unstarted = [e for e in events if e["event_type"] == "tide.draft.unstarted"]
    assert len(unstarted) == 1 and unstarted[0]["causation_id"] == draft.sent_event
    assert "no session started within 600 s" in unstarted[0]["payload"]["reason"]
    (back,) = [d for d in store.read() if d.id == draft.id]
    assert (back.state, back.pane_id, back.text) == ("parked", "", "mctgo T2 t2-never 'the primer'")
    assert [d.id for d in waiting(store, STARTED)] == [draft.id]  # tide drafts restore types it back


def test_reopen_attaches_to_the_pane_that_shows_the_words_again(tmp_path) -> None:
    store = DraftStore(tmp_path)
    _observe(store, {"%1": READY}, {"%1": _view()}, now=1.0)
    _observe(store, {"%1": f"{P}\n"}, {"%1": _view()}, now=2.0)
    (draft,) = store.read()
    later = STARTED + 500
    retyped = "mctgo T2 t2-x 'the primer,\ncomplete'"
    event = reopen(store, draft.id, now=3.0, locate=lambda d: (later, "%75", retyped))
    assert event["payload"]["attached"] is True
    (here,) = store.read()
    assert (here.id, here.server_started, here.pane_id, here.text, here.state) == (draft.id, later, "%75", retyped, "parked")
    # The observer finds it on that pane: no second draft for the same words.
    screen = f"{P}mctgo T2 t2-x 'the primer,\ncomplete'\n"
    _observe(store, {"%75": screen}, {"%75": _view("%75")}, now=4.0, started=later)
    assert [d.id for d in store.read() if d.state in {"typing", "parked"}] == [draft.id]


def test_newlines_inside_an_open_quote_are_one_draft_and_output_after_a_command_is_not() -> None:
    screen = f"{P}  mctgo T2 t2-x \"@app/tide\n  automated status notice; a detail\n  register itself)\"\n"
    assert draft_from_screen(screen, PROMPT) == '  mctgo T2 t2-x "@app/tide\n  automated status notice; a detail\n  register itself)"'
    assert draft_from_screen(f"{P}ls\nfile-a\nfile-b\n", PROMPT) is None


RESUME = "claudeissue --plugin-dir /k/claude/x -n s1 --dangerously-skip-permissions --resume 9641541e-8103-47fa-90f0-98e526ac54f7"


def test_a_line_tide_typed_for_an_agent_or_noted_on_the_pane_is_never_a_persons_draft(tmp_path) -> None:
    note = json.dumps({"kind": "claude", "state": "exited", "session_id": "x", "command": RESUME})
    assert machine_lines(RESUME, "") == (RESUME,) and machine_lines("", note) == (RESUME,)
    assert machine_lines("", "not json") == ()
    store = DraftStore(tmp_path)
    marked = PaneView("work", 0, 0, "%1", "bash", "/w", False, machine=(RESUME,))
    assert _observe(store, {"%1": f"{P}{RESUME}\n"}, {"%1": marked}, now=1.0) == []
    # One kept before the mark existed is dismissed, and not reopened while it stays on the screen.
    old = DraftStore(tmp_path / "old")
    plain = PaneView("work", 0, 0, "%1", "bash", "/w", False)
    _observe(old, {"%1": f"{P}{RESUME}\n"}, {"%1": plain}, now=1.0)
    events = _observe(old, {"%1": f"{P}{RESUME}\n"}, {"%1": marked}, now=2.0)
    assert [(e["event_type"], e["payload"]["reason"]) for e in events] == [
        ("tide.draft.dismissed", "a line tide typed itself, not a person's draft")]
    assert _observe(old, {"%1": f"{P}{RESUME}\n"}, {"%1": plain}, now=3.0) == []
    assert waiting(old, STARTED + 1) == []  # a reboot never types it back


def test_the_restore_marks_what_it_types_for_an_agent(tmp_path) -> None:
    from tide_runtime.agent_restore import RestoreStep
    marks: list = []
    step = RestoreStep(action="type", session="s", window=0, pane=0, session_id="sid", name="n", state="running",
                       command=RESUME, pane_id="%1")
    execute([step], send=lambda *a: None, current_command=lambda pane: "bash", sleep=lambda s: None,
            mark_typed=lambda pane, text: marks.append((pane, text)))
    assert marks == [("%1", RESUME)]


def test_a_dismissed_draft_can_be_reopened(tmp_path) -> None:
    store = DraftStore(tmp_path)
    _observe(store, {"%1": f"{P}{RESUME}\n"}, {"%1": _view(session="work")}, now=1.0)
    (draft,) = store.read()
    assert dismiss(store, draft.id, "a resume command tide typed", now=2.0)["event_type"] == "tide.draft.dismissed"
    assert reopen(store, draft.id, now=3.0, locate=lambda d: None)["payload"]["closed_as"] == "dismissed"


def test_a_prompt_as_wide_as_the_pane_still_has_its_draft_on_the_next_row() -> None:
    tail = "  register itself)'''" + '"'
    screen = f"{P} \nmctgo T2 t2-x \"@claude/a shall capture\n>   automated status notice\n> {tail}\n"
    assert draft_from_screen(screen, PROMPT) == f" mctgo T2 t2-x \"@claude/a shall capture\n  automated status notice\n{tail}"
    assert draft_from_screen(f"{P} \n", PROMPT) == " "


def test_the_restore_pastes_a_draft_so_its_newlines_stay_in_the_line() -> None:
    from tide_runtime.agent_restore import RestoreStep
    pasted: list = []
    typed: list = []
    text = "mctgo T2 t2-x 'first line\nsecond line'"
    step = RestoreStep(action="draft", session="s", window=0, pane=0, session_id="abc", name="mctgo",
                       state="parked", command=text, kind="draft", pane_id="%1")
    execute([step], send=lambda *a: typed.append(a), paste=lambda pane, t: pasted.append((pane, t)),
            current_command=lambda pane: "bash", prompt_ready=lambda pane: True, sleep=lambda s: None)
    assert pasted == [("%1", text)] and typed == []


def test_a_draft_reopened_with_its_words_on_no_prompt_waits_for_a_restore_on_this_server_too(tmp_path) -> None:
    store = DraftStore(tmp_path)
    _observe(store, {"%1": READY}, {"%1": _view()}, now=1.0)
    _observe(store, {"%1": f"{P}\n"}, {"%1": _view()}, now=2.0)  # cleared
    (draft,) = store.read()
    reopen(store, draft.id, now=3.0, locate=lambda d: None)
    # The empty prompt it was cleared from does not clear it again,
    assert _observe(store, {"%1": f"{P}\n"}, {"%1": _view()}, now=4.0) == []
    # and a restore on the same server pastes it back.
    assert [d.id for d in waiting(store, STARTED)] == [draft.id]


RULE = "─" * 40
FURNITURE = "  ⏵⏵ bypass permissions on (shift+tab to cycle)"


def _box(*rows: str) -> str:
    return "\n".join(["● Done.", RULE + " t1-x ──", *rows, RULE, FURNITURE]) + "\n"


def test_an_agents_input_box_is_read_and_its_placeholders_menus_and_pastes_are_not() -> None:
    from tide_runtime.pane_drafts import agent_box

    assert agent_box(_box("\x1b[39m❯ ")) == ""
    assert agent_box(_box("\x1b[39m❯ fix the restore so it", "  keeps the box")) == \
        "fix the restore so it\nkeeps the box"
    assert agent_box(_box("\x1b[39m❯ \x1b[2mTry \"refactor <file>\"\x1b[22m")) == ""
    assert agent_box(_box("\x1b[39m❯ half typed\x1b[2m suggested rest\x1b[0m")) == "half typed"
    assert agent_box(_box("❯ 1. Yes", "  2. No")) is None  # a menu's selection, not the input
    assert agent_box(_box("❯ [Pasted text #1 +12 lines]")) is None
    assert agent_box("no rules at all\n") is None


def test_a_line_the_box_broke_is_read_as_one_line_and_a_persons_newline_stays() -> None:
    from tide_runtime.pane_drafts import agent_box

    # RULE is 40 columns, so a row holds 36. What Claude Code 2.1.347 drew, measured at 120 and 83 columns.
    assert agent_box(_box("❯\xa0it was steered again, which is not", "  what we want when the server runs", "", "  last")) == \
        "it was steered again, which is not what we want when the server runs\n\nlast"
    assert agent_box(_box("❯\xa0read /srv/episode-587-the-threshold-", "  in-practice/handoffs/a.md first")) == \
        "read /srv/episode-587-the-threshold-in-practice/handoffs/a.md first"
    assert agent_box(_box("❯\xa0" + "x" * 36, "  " + "x" * 10 + " end")) == "x" * 46 + " end"
    assert agent_box(_box("❯\xa0- one item", "  - another one")) == "- one item\n- another one"


def test_words_are_typed_into_a_box_in_pieces_and_a_newline_never_sends_them() -> None:
    from tide_runtime.agent_restore import BOX_PIECE, type_into_box

    sent: list[tuple[str, ...]] = []
    text = "a" * (BOX_PIECE + 5) + "\n\n--flag; then;"
    type_into_box("%9", text, send=lambda *args: sent.append(args), sleep=lambda s: None)
    assert [args[-1] for args in sent] == ["a" * BOX_PIECE, "aaaaa", "C-j", "C-j", "--flag; then\\;"]
    assert all(args[3:5] == ("-l", "--") for args in sent if args[-1] != "C-j")
    assert not any("Enter" in args for args in sent)


def test_last_user_prompt_reads_the_end_of_the_transcript(tmp_path) -> None:
    from tide_runtime.pane_drafts import last_user_prompt

    (tmp_path / "-w").mkdir()
    lines = [{"type": "user", "message": {"content": "first"}},
             {"type": "assistant", "message": {"content": [{"type": "text", "text": "ok"}]}},
             {"type": "user", "message": {"content": [{"type": "tool_result", "content": "x"}]}},
             {"type": "user", "message": {"content": [{"type": "text", "text": "the second prompt"}]}}]
    (tmp_path / "-w" / "sid-1.jsonl").write_text("\n".join(json.dumps(line) for line in lines) + "\n")
    assert last_user_prompt("sid-1", tmp_path) == "the second prompt"
    assert last_user_prompt("nobody", tmp_path) is None


def _claude(pane_id: str = "%1", in_view: bool = False, command: str = "claude") -> PaneView:
    return PaneView("t1-x", 0, 0, pane_id, command, "/w", in_view, pane_pid=42)


def test_words_in_an_agents_box_are_kept_never_versioned_and_closed_as_sent_or_cleared(tmp_path, monkeypatch) -> None:
    import tide_runtime.pane_drafts as module

    store = DraftStore(tmp_path)
    boxes = {"%1": "mctgo T1 t1-x 'words that look like a session start'"}
    kw = dict(read_box=lambda pane: boxes[pane], agent_session_of=lambda view: "agent-sid")
    events = _observe(store, {}, {"%1": _claude()}, now=1.0, **kw)
    assert [e["event_type"] for e in events] == ["tide.draft.opened", "tide.draft.parked"]
    assert events[0]["payload"]["kind"] == "agent" and events[0]["payload"]["agent_session_id"] == "agent-sid"
    assert "target_team" not in events[0]["payload"] and "labels" not in events[0]["payload"]
    assert "session start" not in (tmp_path / "drafts" / "events.jsonl").read_text()  # the words stay on the host
    (draft,) = store.read()
    assert (draft.kind, draft.box, draft.text) == ("agent", "claude", boxes["%1"])
    boxes["%1"] = ""
    monkeypatch.setattr(module, "last_user_prompt", lambda sid, projects=None: "something else")
    assert [e["event_type"] for e in _observe(store, {}, {"%1": _claude()}, now=2.0, **kw)] == ["tide.draft.cleared"]
    boxes["%1"] = "send this one"
    _observe(store, {}, {"%1": _claude()}, now=3.0, **kw)
    boxes["%1"] = ""
    monkeypatch.setattr(module, "last_user_prompt", lambda sid, projects=None: "send   this one")
    assert [e["event_type"] for e in _observe(store, {}, {"%1": _claude()}, now=4.0, **kw)] == ["tide.draft.sent"]


def test_an_agent_that_exits_takes_its_box_and_the_shell_prompt_is_read_apart(tmp_path) -> None:
    store = DraftStore(tmp_path)
    kw = dict(read_box=lambda pane: "a half-written question", agent_session_of=lambda view: "agent-sid")
    _observe(store, {}, {"%1": _claude()}, now=1.0, **kw)
    events = _observe(store, {"%1": f"{P}ls -la\n"}, {"%1": _claude(command="bash")}, now=2.0, **kw)
    assert [(e["event_type"], e["payload"].get("reason")) for e in events][0] == ("tide.draft.abandoned", "its agent exited")
    assert sorted((d.kind, d.state) for d in store.read()) == [("agent", "abandoned"), ("shell", "parked")]  # out of view


def test_after_its_agent_is_back_the_box_gets_the_words_without_enter(tmp_path) -> None:
    from tide_runtime.agent_restore import restore_agent_drafts

    store = DraftStore(tmp_path)
    _observe(store, {}, {"%1": _claude()}, now=1.0, read_box=lambda pane: "my unsent question",
             agent_session_of=lambda view: "agent-sid")
    later = STARTED + 500
    drafts = waiting(store, later)
    assert [d.kind for d in drafts] == ["agent"]
    pane = PaneNow("t1-x", 0, 0, "%9", "claude", "/w")
    polls = iter([[], [(pane, "agent-sid")], [(pane, "agent-sid")]])
    boxes = iter([None, ""])  # still drawing, then an empty box
    typed: list = []
    clock = iter(range(0, 1000, 2))
    steps = restore_agent_drafts(store, later, drafts, wait=60, agents=lambda started: next(polls),
                                 read_box=lambda pane_id: next(boxes), type_text=lambda p, t: typed.append((p, t)),
                                 sleep=lambda s: None, clock=lambda: next(clock))
    assert typed == [("%9", "my unsent question")] and steps[0].done == "typed: agent draft"
    (back,) = store.read()
    assert (back.state, back.pane_id, back.server_started, back.box) == ("restored", "%9", later, "claude")
    # A box that already holds words, and an agent that never comes back, are left as they are.
    other = DraftStore(tmp_path / "b")
    _observe(other, {}, {"%1": _claude()}, now=1.0, read_box=lambda pane: "q", agent_session_of=lambda view: "s2")
    steps = restore_agent_drafts(other, later, waiting(other, later), wait=4, agents=lambda started: [(pane, "s2")],
                                 read_box=lambda pane_id: "someone typing", type_text=lambda p, t: typed.append(t),
                                 sleep=lambda s: None, clock=lambda: next(clock))
    assert steps[0].done == "skipped: its input box already holds words" and len(typed) == 1
    steps = restore_agent_drafts(other, later, waiting(other, later), wait=4, agents=lambda started: [],
                                 read_box=lambda pane_id: "", type_text=lambda p, t: typed.append(t),
                                 sleep=lambda s: None, clock=lambda: next(clock))
    assert steps[0].done == "skipped: its agent did not come back with an input box"


def _typed_back(tmp_path, words: str = "my unsent question") -> tuple[DraftStore, float]:
    """A store whose one draft a restore typed into the box of %9, on the server started at the float."""
    from tide_runtime.pane_drafts import mark_restored

    store, later = DraftStore(tmp_path), STARTED + 500
    _observe(store, {}, {"%1": _claude()}, now=1.0, read_box=lambda pane: words, agent_session_of=lambda view: "agent-sid")
    mark_restored(store, [(store.read()[0].id, "%9", "t1-x", 0, 0)], later, now=later + 10)
    return store, later


def test_words_typed_back_that_leave_the_box_with_nobody_at_its_keys_are_typed_once_more(tmp_path, monkeypatch) -> None:
    import tide_runtime.pane_drafts as module
    from tide_runtime.agent_restore import retype_lost

    # gaia, 2026-12-15 10:27: typed back at :25, gone at :59, no client attached, recorded as cleared.
    monkeypatch.setattr(module, "last_user_prompt", lambda sid, projects=None: "You were cut off")
    monkeypatch.setattr(module, "key_pressed", lambda pane, since: False)
    store, later = _typed_back(tmp_path)
    boxes = {"%9": ""}
    look = lambda now: observe(store, now=now, server_started=later, panes={"%9": _claude("%9")}, prompt=PROMPT,
                               read_screen=lambda pane, lines: "", read_box=lambda pane: boxes[pane],
                               agent_session_of=lambda view: "agent-sid")
    pane, typed = PaneNow("t1-x", 0, 0, "%9", "claude", "/w"), []
    kw = dict(agents=lambda started: [(pane, "agent-sid")], read_box=lambda pane_id: boxes[pane_id],
              type_text=lambda p, t: typed.append(t), sleep=lambda s: None)
    assert [(e["event_type"], e["payload"]["reason"]) for e in look(later + 44)] == [("tide.draft.parked", module.LOST)]
    assert look(later + 46) == []
    assert retype_lost(store, later, now=later + 60, **kw) == [] and typed == []  # the agent may still be starting
    assert [s.done for s in retype_lost(store, later, now=later + 110, **kw)] == ["typed: agent draft"]
    assert typed == ["my unsent question"] and store.read()[0].state == "restored"
    # Lost a second time: kept for the next restore, and the box is free for what the person writes next.
    assert [e["payload"]["reason"] for e in look(later + 200)] == [module.LOST_AGAIN]
    assert retype_lost(store, later, now=later + 400, **kw) == [] and len(typed) == 1
    boxes["%9"] = "something new"
    look(later + 500)
    assert [(d.text, d.state) for d in store.read()] == [("my unsent question", "parked"), ("something new", "parked")]
    assert "my unsent question" in [d.text for d in waiting(store, later)]


def test_words_typed_back_are_cleared_by_a_person_and_kept_beside_what_they_write_instead(tmp_path, monkeypatch) -> None:
    import tide_runtime.pane_drafts as module

    monkeypatch.setattr(module, "last_user_prompt", lambda sid, projects=None: "")
    pressed = {"%9": True}
    monkeypatch.setattr(module, "key_pressed", lambda pane, since: pressed[pane])
    look = lambda store, later, box: observe(
        store, now=later + 44, server_started=later, panes={"%9": _claude("%9")}, prompt=PROMPT,
        read_screen=lambda pane, lines: "", read_box=lambda pane: box, agent_session_of=lambda view: "agent-sid")
    store, later = _typed_back(tmp_path / "a")
    assert [e["event_type"] for e in look(store, later, "")] == ["tide.draft.cleared"]
    store, later = _typed_back(tmp_path / "b")
    pressed["%9"] = False
    look(store, later, "")
    look(store, later, "another question")
    assert [(d.text, d.pane_id) for d in store.read()] == [("my unsent question", ""), ("another question", "%9")]
    store, later = _typed_back(tmp_path / "c")
    look(store, later, "")
    look(store, later, "my unsent question")  # back on the screen by itself: nothing to type
    assert [d.reason for d in store.read()] == [""]


def test_an_old_box_above_the_line_that_starts_the_agent_is_not_its_box() -> None:
    from tide_runtime.pane_drafts import agent_box, folded_box

    # gaia, 2026-12-16 04:41: tmux's saved screen, the old words in the old box, the agent just started.
    old = _box("❯\xa0this should come back here without being sent....")
    started = old + "\n  some banner\n" + P + "claude --resume e8ae6fbe --plugin-dir /x\n"
    assert agent_box(old) == "this should come back here without being sent...."
    assert agent_box(started) is None and folded_box(started) is None
    assert agent_box(started + _box("❯\xa0")) == ""  # it drew its own: the words can be typed there
    assert folded_box(_box("❯\xa0[Pasted text #1 +4 lines]") + P + "claude --resume x\n") is None


def test_a_box_in_the_history_above_the_screen_is_not_read() -> None:
    from tide_runtime.pane_drafts import agent_box, live_screen

    # An agent that resumes clears the screen and prints its conversation: the old box is just above it.
    old, conversation = _box("❯\xa0an old question").rstrip("\n"), "\n".join(f"  line {n}" for n in range(5))
    tmux = lambda screen, height: lambda *args: f"{screen}\n{height}\n"
    assert agent_box(live_screen("%9", run=tmux(old + "\n" + conversation, 5))) is None
    assert agent_box(live_screen("%9", run=tmux(old + "\n" + conversation, 12))) == "an old question"
    drawn = old + "\n" + conversation + "\n" + _box("❯\xa0").rstrip("\n")
    assert agent_box(live_screen("%9", run=tmux(drawn, 10))) == ""
    assert live_screen("%9", run=tmux("no box at all", 10)) == ""


def test_a_box_that_shows_the_drafts_own_words_is_waited_for_not_skipped(tmp_path) -> None:
    from tide_runtime.agent_restore import restore_agent_drafts

    def restore(path, boxes, wait=20):
        store, later, typed, clock = DraftStore(path), STARTED + 500, [], iter(range(0, 1000, 2))
        _observe(store, {}, {"%1": _claude()}, now=1.0, read_box=lambda pane: "my unsent question",
                 agent_session_of=lambda view: "agent-sid")
        pane = PaneNow("t1-x", 0, 0, "%9", "claude", "/w")
        steps = restore_agent_drafts(store, later, waiting(store, later), wait=wait,
                                     agents=lambda started: [(pane, "agent-sid")], read_box=lambda pane_id: next(boxes),
                                     type_text=lambda p, t: typed.append(t), sleep=lambda s: None,
                                     clock=lambda: next(clock))
        return steps[0].done, typed, store.read()[0]

    # The old box, then the one the agent drew.
    done, typed, draft = restore(tmp_path / "a", iter(["my unsent question", None, ""]))
    assert (done, typed, draft.state) == ("typed: agent draft", ["my unsent question"], "restored")
    # Still there when the wait ends: they are its words, and the draft is open on this server.
    done, typed, draft = restore(tmp_path / "b", iter(["my unsent question"] * 50), wait=6)
    assert (done, typed) == ("there: its input box holds these words", [])
    assert (draft.state, draft.pane_id, draft.server_started) == ("restored", "%9", STARTED + 500)


def test_pictures_pasted_in_a_box_are_kept_while_its_draft_is_open(tmp_path, monkeypatch) -> None:
    import tide_runtime.pane_drafts as module
    from tide_runtime.pane_drafts import agent_images, kept_images

    pasted = tmp_path / "claude-1" / "-w" / "agent-sid" / "images"
    pasted.mkdir(parents=True)
    (pasted / "1.png").write_bytes(b"first")
    (pasted / "2.jpeg").write_bytes(b"second")
    (pasted / "notes.txt").write_text("x")
    assert sorted(agent_images("agent-sid", tmp_path / "claude-1")) == ["1", "2"]
    assert agent_images("", tmp_path / "claude-1") == {}
    monkeypatch.setattr(module, "agent_images", lambda sid: agent_images(sid, tmp_path / "claude-1"))
    monkeypatch.setattr(module, "last_user_prompt", lambda sid, projects=None: "")
    store, boxes = DraftStore(tmp_path / "state"), {"%1": "look at [Image #1] and [Image #2], then [Image #9]"}
    look = lambda now: _observe(store, {}, {"%1": _claude()}, now=now, read_box=lambda pane: boxes[pane],
                                agent_session_of=lambda view: "agent-sid")
    look(1.0)
    (draft,) = store.read()
    assert draft.images == {"1": "1.png", "2": "2.jpeg"}  # no picture 9 was ever pasted
    folder = store.root / "images" / draft.id
    assert {p.name: p.read_bytes() for p in folder.iterdir()} == {"1.png": b"first", "2.jpeg": b"second"}
    assert (folder.stat().st_mode & 0o777, (folder / "1.png").stat().st_mode & 0o777) == (0o700, 0o600)
    (pasted / "1.png").unlink()  # the restart empties the agent's folder: the copy stays
    boxes["%1"] = "look at [Image #1]"
    look(2.0)
    assert [p.name for p in folder.iterdir()] == ["1.png"] and kept_images(store, store.read()[0])["1"] == folder / "1.png"
    (pasted / "1.png").write_bytes(b"another picture, the agent counts from 1 again")
    look(3.0)
    assert (folder / "1.png").read_bytes().startswith(b"another")
    boxes["%1"] = ""  # sent or cleared: nothing of it stays on the disk
    look(4.0)
    assert not folder.exists()


def test_pictures_come_back_where_they_stood_among_the_words(tmp_path, monkeypatch) -> None:
    import tide_runtime.pane_drafts as module
    from tide_runtime.agent_restore import paste_image, restore_agent_drafts

    picture = tmp_path / "1.png"
    picture.write_bytes(b"png")
    monkeypatch.setattr(module, "agent_images", lambda sid: {"1": picture})
    store, later = DraftStore(tmp_path / "state"), STARTED + 500
    _observe(store, {}, {"%1": _claude()}, now=1.0, read_box=lambda pane: "look at [Image #1] and [Image #2] now",
             agent_session_of=lambda view: "agent-sid")
    kept = store.root / "images" / store.read()[0].id / "1.png"
    acts: list = []
    steps = restore_agent_drafts(store, later, waiting(store, later), wait=0,
                                 agents=lambda started: [(PaneNow("t1-x", 0, 0, "%9", "claude", "/w"), "agent-sid")],
                                 read_box=lambda pane_id: "", type_text=lambda p, t: acts.append(t),
                                 paste=lambda p, path: acts.append(path), sleep=lambda s: None)
    assert steps[0].done == "typed: agent draft"
    assert acts == ["look at ", kept, " and ", "[Image #2: lost at the restart]", " now"]
    # The path is pasted, and the words after it wait until the box shows the picture.
    sent: list = []
    boxes = iter(["look at", "look at", "look at", "look at [Image #4]"])
    paste_image("%9", kept, send=lambda *args: sent.append(args), read_box=lambda pane: next(boxes), sleep=lambda s: None)
    assert [args[0] for args in sent] == ["set-buffer", "paste-buffer"] and sent[0][-1] == str(kept)
    assert "-p" in sent[1] and next(boxes, None) is None


def test_a_key_counts_when_a_client_pressed_one_since_or_came_and_left(monkeypatch) -> None:
    import tide_runtime.pane_drafts as module

    def tmux(sessions: str, clients: str = ""):
        return lambda *args, **kw: sessions if args[0] == "display-message" else clients

    for sessions, clients, pressed in [
            ("0\t\n", "", False), ("0\t90\n", "", False), ("0\t120\n", "", True),
            ("1\t90\n", "95\t90\n", False), ("1\t90\n", "95\t90\n130\t90\n", True), ("1\t90\n", "", True),
            ("1\t120\n", "120\t120\n", False)]:  # opened the session to look, and pressed nothing
        monkeypatch.setattr(module, "_tmux", tmux("%9\t" + sessions, clients))
        assert module.key_pressed("%9", 100.7) is pressed, (sessions, clients)
    monkeypatch.setattr(module, "_tmux", tmux("\t\t\n"))  # what tmux answers for a pane that is gone
    assert module.key_pressed("%9", 100.7) is True


# ---------------------------------------------------------------------------
# A draft holds an intention: every send completes the line (2026-11-13)
# ---------------------------------------------------------------------------

LINE = "mctgo T8 t8-x-2611110542 "
PASTED = f'{LINE}"the Diver\'s outline /tmp/shot_0{P}{LINE}"the Diver\'s outline /tmp/shot_054356.png, and more "'


def test_a_line_is_completed_by_removing_a_pasted_prompt_and_closing_an_open_quote() -> None:
    assert complete_line(PASTED, PROMPT) == (f'{LINE}"the Diver\'s outline /tmp/shot_054356.png, and more "',
                                             ["a pasted copy of the prompt removed"])
    assert complete_line(f"{LINE}'still open", PROMPT) == (f"{LINE}'still open'", ["a single quote closed"])
    assert complete_line(f'{LINE}"it\'s open', PROMPT) == (f'{LINE}"it\'s open"', ["a double quote closed"])
    assert complete_line(f'{LINE}"ends in \\', PROMPT) == (f'{LINE}"ends in "',
                                                           ["a backslash at the end removed", "a double quote closed"])
    assert complete_line(f"{LINE}'the primer, complete'", PROMPT) == (f"{LINE}'the primer, complete'", [])
    # A prompt copy followed by another line is not removed: it is part of the words.
    other = f"{LINE}'see {P}git status'"
    assert complete_line(other, PROMPT) == (other, [])


class _Pane:
    """A shell pane as tide reads and types into it: its prompt line, Ctrl-C, a paste, Enter."""

    def __init__(self, line: str) -> None:
        self.line, self.keys = line, []

    def screen(self, pane_id: str, lines: int) -> str:
        return f"{P}{self.line}\n"

    def cancel(self, pane_id: str) -> None:
        self.keys.append("C-c")
        self.line = ""

    def paste(self, pane_id: str, text: str) -> None:
        self.keys.append("paste")
        self.line += text

    def press(self, pane_id: str) -> None:
        self.keys.append("Enter")


def _run(store, pane: _Pane, ref: str, in_view=False, guard=0, **kw):
    return run(store, ref, server_started=STARTED, panes={"%1": _view(in_view=in_view)}, read_screen=pane.screen,
               guard=lambda pane_id: guard, press=pane.press, cancel=pane.cancel, paste=pane.paste,
               sleep=lambda seconds: None, now=kw.pop("now", 300.0), prompt=PROMPT, **kw)


def _open_store(tmp_path, line: str, in_view: bool = False) -> tuple[DraftStore, str]:
    store = DraftStore(tmp_path)
    _observe(store, {"%1": f"{P}{line}\n"}, {"%1": _view(in_view=in_view)}, now=1.0)
    (draft,) = store.read()
    return store, draft.id


def test_a_flag_on_an_open_line_is_taken_and_says_what_its_moment_will_complete(tmp_path) -> None:
    for name, kwargs in (("timed", {"send_at": 100.0}), ("judged", {"judged": True})):
        store, draft_id = _open_store(tmp_path / name, PASTED)
        flagged = ready(store, draft_id, now=2.0, **kwargs)[-1]["payload"]
        assert flagged["completion"] == ["a pasted copy of the prompt removed"], name


def test_a_person_runs_a_draft_now_and_its_open_line_is_completed_first(tmp_path) -> None:
    store, draft_id = _open_store(tmp_path, PASTED, in_view=True)
    pane = _Pane(PASTED)
    events = _run(store, pane, draft_id, in_view=True, by="person-guillaume")
    assert pane.keys == ["C-c", "paste", "Enter"]
    assert [e["event_type"] for e in events] == ["tide.draft.versioned", "tide.draft.run"]
    ran = events[-1]
    assert ran["actor"] == {"kind": "person", "id": "person-guillaume"}
    assert ran["payload"]["sent"] is True and ran["payload"]["completion"] == ["a pasted copy of the prompt removed"]
    (draft,) = store.read()
    assert draft.text == pane.line and draft.version == 1  # the completed line is the version the session starts from
    # The prompt returns empty after the line ran: sent, then launching until its session starts.
    sent = _observe(store, {"%1": f"{P}{pane.line}\nstarting\n{P}\n"}, {"%1": _view()}, now=310.0)
    assert [e["event_type"] for e in sent] == ["tide.draft.sent"] and store.read()[0].state == "launching"


def test_a_complete_line_runs_as_typed_and_a_line_that_will_not_show_is_put_back(tmp_path) -> None:
    store, draft_id = _ready_store(tmp_path)
    pane = _Pane(READY[len(P):-1])
    assert _run(store, pane, draft_id)[-1]["payload"]["sent"] is True and pane.keys == ["Enter"]

    store, draft_id = _open_store(tmp_path / "b", f"{LINE}'still open")
    pane = _Pane(f"{LINE}'still open")
    pane.paste = lambda pane_id, text: (pane.keys.append("paste"), setattr(pane, "line", "garbled" if text.endswith("'") else text))
    held = _run(store, pane, draft_id)[-1]["payload"]
    assert held["sent"] is False and "put back" in held["reason"] and pane.line == f"{LINE}'still open"
    assert "Enter" not in pane.keys and store.read()[0].text == f"{LINE}'still open"


def test_an_agent_runs_only_a_draft_flagged_judged_and_never_in_front_of_a_person(tmp_path) -> None:
    store, draft_id = _open_store(tmp_path, f"{LINE}'still open")
    pane = _Pane(f"{LINE}'still open")
    try:
        _run(store, pane, draft_id, agent=True, by="node:agent:1:seat")
        raise AssertionError("an agent ran an unflagged draft")
    except LookupError as error:
        assert "flagged judged" in str(error)
    ready(store, draft_id, judged=True, now=2.0, by="person-guillaume")
    held = _run(store, pane, draft_id, agent=True, in_view=True, by="node:agent:1:seat")[-1]
    assert held["payload"]["sent"] is False and "focused terminal" in held["payload"]["reason"] and pane.keys == []
    ran = _run(store, pane, draft_id, agent=True, by="node:agent:1:seat")[-1]
    assert ran["actor"] == {"kind": "agent", "id": "node:agent:1:seat"}
    assert ran["payload"]["sent"] is True and ran["payload"]["flagged_by"] == "person-guillaume"
    assert ran["payload"]["scheduler"] == "judged" and ran["payload"]["completion"] == ["a single quote closed"]
    assert pane.line == f"{LINE}'still open'" and store.read()[0].ready_digest == store.digest(pane.line)


def test_a_timed_moment_completes_an_open_line_before_enter(tmp_path) -> None:
    store, draft_id = _open_store(tmp_path, f"{LINE}'still open")
    ready(store, draft_id, send_at=100.0, now=2.0)
    pane = _Pane(f"{LINE}'still open")
    events = due(store, server_started=STARTED, panes={"%1": _view(in_view=False)}, read_screen=pane.screen,
                 guard=lambda pane_id: 0, press=pane.press, cancel=pane.cancel, paste=pane.paste,
                 sleep=lambda seconds: None, now=200.0, prompt=PROMPT)
    assert pane.keys == ["C-c", "paste", "Enter"]
    assert events[-1]["payload"]["sent"] is True and events[-1]["payload"]["completion"] == ["a single quote closed"]


def test_a_run_sends_only_what_the_person_was_shown_and_only_a_line_naming_a_session(tmp_path) -> None:
    store, draft_id = _open_store(tmp_path, f"{LINE}'still open")
    pane = _Pane(f"{LINE}'still open")
    shown = public(store.read()[0])
    assert shown["completion"] == ["a single quote closed"]
    try:
        _run(store, pane, draft_id, seen="2026-11-13T00:00:00+00:00")
        raise AssertionError("ran a draft that changed since it was shown")
    except LookupError as error:
        assert "changed since it was shown" in str(error) and pane.keys == []
    assert _run(store, pane, draft_id, seen=shown["changed_at"])[-1]["payload"]["sent"] is True

    store, draft_id = _open_store(tmp_path / "b", 'mctgo T8-dogfood-2611130445 " a line without its session')
    try:
        _run(store, _Pane("x"), draft_id)
        raise AssertionError("ran a draft naming no session")
    except LookupError as error:
        assert "names no session mctgo can start" in str(error)


class _Tmux:
    """Session options as tmux holds them, for the team a drafting session is declared on."""

    def __init__(self, **teams: tuple[str, str]) -> None:
        self.options = {session: {"@miadi-team": value, "@miadi-team-from": owner} for session, (value, owner) in teams.items()}
        self.writes: list[tuple[str, str, str]] = []
        self.reads = 0

    def read(self, session: str) -> tuple[str, str] | None:
        self.reads += 1
        o = self.options.get(session, {})
        return o.get("@miadi-team", ""), o.get("@miadi-team-from", "")

    def declare(self, session: str, team: str, by: str) -> None:
        self.writes.append((session, team, by))
        self.options[session] = {"@miadi-team": team, "@miadi-team-from": by}


def test_a_mctgo_line_declares_its_team_on_the_drafting_session(tmp_path) -> None:
    store, tmux = DraftStore(tmp_path, instance="gaia"), _Tmux()
    _observe(store, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=1000.0, read_team=tmux.read, declare_team=tmux.declare)
    (draft,) = store.read()
    assert tmux.writes == [("mctgo-2610300833", "T5", f"tide draft {draft.id} T5")]
    assert draft.declared_team == "T5"
    # Declared once: the next observations ask tmux nothing more.
    reads = tmux.reads
    _observe(store, {"%1": f"{P}{MCTGO} more\n"}, {"%1": _view()}, now=1060.0, read_team=tmux.read, declare_team=tmux.declare)
    assert tmux.reads == reads and len(tmux.writes) == 1


def test_a_team_a_person_declared_stays(tmp_path) -> None:
    store, tmux = DraftStore(tmp_path, instance="gaia"), _Tmux(**{"mctgo-2610300833": ("T3", "")})
    _observe(store, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=1000.0, read_team=tmux.read, declare_team=tmux.declare)
    assert tmux.writes == []
    assert tmux.options["mctgo-2610300833"]["@miadi-team"] == "T3"


def test_the_team_tide_declared_follows_the_line(tmp_path) -> None:
    store, tmux = DraftStore(tmp_path, instance="gaia"), _Tmux()
    _observe(store, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=1000.0, read_team=tmux.read, declare_team=tmux.declare)
    other = MCTGO.replace(" T5 t5-", " T8 t8-", 1)
    _observe(store, {"%1": f"{P}{other}\n"}, {"%1": _view()}, now=1010.0, read_team=tmux.read, declare_team=tmux.declare)
    assert [w[1] for w in tmux.writes] == ["T5", "T8"]
    assert tmux.options["mctgo-2610300833"]["@miadi-team"] == "T8"


def test_a_person_who_changed_tides_team_keeps_theirs(tmp_path) -> None:
    store, tmux = DraftStore(tmp_path, instance="gaia"), _Tmux()
    _observe(store, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=1000.0, read_team=tmux.read, declare_team=tmux.declare)
    tmux.options["mctgo-2610300833"]["@miadi-team"] = "T1"  # the cockpit's team pill, on a person's word
    other = MCTGO.replace(" T5 t5-", " T8 t8-", 1)
    _observe(store, {"%1": f"{P}{other}\n"}, {"%1": _view()}, now=1010.0, read_team=tmux.read, declare_team=tmux.declare)
    assert len(tmux.writes) == 1 and tmux.options["mctgo-2610300833"]["@miadi-team"] == "T1"


def test_a_mctgo_line_in_a_session_of_another_kind_declares_nothing(tmp_path) -> None:
    store, tmux = DraftStore(tmp_path, instance="gaia"), _Tmux()
    _observe(store, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view(session="t2-kafka-broker")}, now=1000.0,
             read_team=tmux.read, declare_team=tmux.declare)
    assert tmux.writes == [] and tmux.reads == 0


def test_a_shell_line_declares_nothing(tmp_path) -> None:
    store, tmux = DraftStore(tmp_path, instance="gaia"), _Tmux()
    _observe(store, {"%1": f"{P}git status\n"}, {"%1": _view()}, now=1000.0, read_team=tmux.read, declare_team=tmux.declare)
    assert tmux.writes == [] and tmux.reads == 0


def test_tmux_that_cannot_say_is_asked_again(tmp_path) -> None:
    store, tmux = DraftStore(tmp_path, instance="gaia"), _Tmux()
    _observe(store, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=1000.0, read_team=lambda s: None, declare_team=tmux.declare)
    assert store.read()[0].declared_team == "" and tmux.writes == []
    _observe(store, {"%1": f"{P}{MCTGO}\n"}, {"%1": _view()}, now=1010.0, read_team=tmux.read, declare_team=tmux.declare)
    assert [w[1] for w in tmux.writes] == ["T5"]


def test_a_line_finished_between_two_observations_is_sent_and_its_session_found(tmp_path) -> None:
    """draft:d05e3cce0b77 (2026-11-22): the person closed the quote and pressed Enter within one
    observation. The line that ran was the draft and a quote, and tide recorded ``cleared``."""
    store = DraftStore(tmp_path)
    sid = "1a80f0c3-e76d-4947-b07e-04cbdbac3c50"
    given = lambda view: sid  # noqa: E731
    typed = 'mctgo T8 t8-webcockpit-2611220609 "I was into the drafting session'
    pane = {"%1": _view(session="mctgo-2611220609")}
    _observe(store, {"%1": f"{P}{typed}\n"}, pane, now=1.0, session_id_of=given)
    ran = f'{P}{typed}"\nt8-webcockpit-2611220609 is on T8\n{P}\n'
    events = _observe(store, {"%1": ran}, pane, now=2.0, session_id_of=given, agent_for=lambda view: None)
    assert [e["event_type"] for e in events] == ["tide.draft.versioned", "tide.draft.sent"]
    assert events[0]["payload"]["text"] == typed + '"'
    seat = PaneView("t8-webcockpit-2611220609", 0, 0, "%7", "claude", "/w", False, pane_pid=42)
    agents = {"%7": {"kind": "claude", "state": "running", "session_id": sid}}
    (started,) = _observe(store, {"%1": f"{P}\n"}, {**pane, "%7": seat}, now=3.0, session_id_of=given,
                          agent_for=lambda view: agents.get(view.pane_id))
    assert (started["payload"]["started_session"], started["payload"]["matched_by"]) == ("t8-webcockpit-2611220609", "session_id")
    (draft,) = store.read()
    view = public(draft)
    assert (view["state"], view["started_session"], view["started_session_id"]) == ("started", "t8-webcockpit-2611220609", sid)
    assert view["sent_at"] and view["started_at"]


def test_words_added_before_enter_count_only_on_the_last_command_naming_the_same_session() -> None:
    typed = "mctgo T8 t8-a-2611220609 'go"
    extended = f"{P}{typed} further'\nok\n{P}\n"
    assert line_that_ran(extended, typed, PROMPT) == typed + " further'"
    # Interrupted: not a send.
    assert line_that_ran(f"{P}{typed} further^C\n{P}\n", typed, PROMPT) is None
    # Another session named: not this draft's line.
    assert line_that_ran(f"{P}mctgo T8 t8-b-2611220609 'go further'\n{P}\n", "mctgo T8 t8-b 'go", PROMPT) is None
    # A shell draft is matched exactly, never by its start.
    assert line_that_ran(f"{P}ls -la\n{P}\n", "ls", PROMPT) is None
    assert ran_on_screen(f"{P}ls\n{P}\n", "ls", PROMPT)


def test_an_enter_on_the_empty_prompt_after_the_send_does_not_hide_the_line_that_ran() -> None:
    """draft:3e1cea6e0e3c (2026-11-28, jgwill/Miadi#1126): words added after the last observation,
    the line ran, then Enter on the empty prompt before tide looked again. The empty line is not
    a command: the most recent command is still the draft's line."""
    typed = 'mctgo T4 t4-miao-status-stories-2611281033 "a long brief'
    ran = f'{P}{typed}.; keep it simple "\nt4-miao-status-stories-2611281033 is on T4\n{P}\n{P}\n'
    assert line_that_ran(ran, typed, PROMPT) == typed + '.; keep it simple "'
    # Several empty Enters change nothing either.
    assert line_that_ran(ran.replace(f"{P}\n", f"{P}\n{P}   \n", 1), typed, PROMPT) == typed + '.; keep it simple "'
    # A command that ran after it is the most recent one: the draft's line is not credited.
    assert line_that_ran(f'{P}{typed}.; keep it simple "\nok\n{P}ls\n{P}\n', typed, PROMPT) is None
    # An interrupted line stays interrupted behind an empty Enter.
    assert line_that_ran(f"{P}{typed} more^C\n{P}\n{P}\n", typed, PROMPT) is None


def test_a_draft_sent_then_followed_by_an_empty_enter_is_sent_and_launching(tmp_path) -> None:
    """The same case through ``observe``: ``tide.draft.sent``, the draft ``launching`` toward its
    session, never ``cleared`` (jgwill/Miadi#1126)."""
    store = DraftStore(tmp_path)
    typed = 'mctgo T4 t4-miao-status-stories-2611281033 "a long brief'
    pane = {"%1": _view(session="mctgo-2611281033")}
    _observe(store, {"%1": f"{P}{typed}\n"}, pane, now=1.0)
    ran = f'{P}{typed}.; keep it simple "\nt4-miao-status-stories-2611281033 is on T4\n{P}\n{P}\n'
    events = _observe(store, {"%1": ran}, pane, now=2.0, agent_for=lambda view: None)
    assert [e["event_type"] for e in events] == ["tide.draft.versioned", "tide.draft.sent"]
    assert events[0]["payload"]["text"] == typed + '.; keep it simple "'
    (draft,) = store.read()
    view = public(draft)
    assert (view["state"], view["target_session"]) == ("launching", "t4-miao-status-stories-2611281033")
    assert view["sent_at"]


def test_a_send_or_a_start_wakes_the_context_and_tmux_hooks_name_the_session_events(monkeypatch) -> None:
    from tide_runtime.pane_drafts import CONTEXT_EVENTS, SESSION_HOOKS, install_wake_hooks, wakes_context
    assert wakes_context([{"event_type": "tide.draft.parked"}, {"event_type": "tide.draft.started"}])
    assert not wakes_context([{"event_type": "tide.draft.parked"}, {"event_type": "tide.draft.versioned"}])
    assert "tide.draft.sent" in CONTEXT_EVENTS
    calls: list[tuple[str, ...]] = []
    monkeypatch.setattr(pane_drafts, "_tmux", lambda *args, **kw: calls.append(args) or "")
    install_wake_hooks(pane_drafts.Path("/tmp/x y/context-wake"), SESSION_HOOKS, 62)
    assert [c[2] for c in calls] == ["session-created[62]", "session-closed[62]"]
    assert "'/tmp/x y/context-wake'" in calls[0][3]
