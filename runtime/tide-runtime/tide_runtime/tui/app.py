"""Tide Runtime Studio — Textual TUI workspace IDE.

Launch via: tide studio
"""
# Ref: jgwill/Miadi#265

from __future__ import annotations

import asyncio
import os
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from rich.markup import escape
from rich.text import Text
from textual import work
from textual.app import App, ComposeResult
from textual.containers import Container, Horizontal, ScrollableContainer, Vertical
from textual.message import Message
from textual.screen import ModalScreen
from textual.widgets import Button, DataTable, Input, Label, ListItem, ListView, Markdown, Static

from .new_project_screen import NewProjectScreen
from .project import (
    PROJECT_CONFIG_DIRNAME,
    PROJECT_CONFIG_DISPLAY,
    ProjectConfig,
    discover_project_file,
    is_current_project_file,
    is_legacy_project_file,
    project_root_for_config_path,
)

_RUNTIME_IMPORT_ERROR: Exception | None = None

try:
    from tide_runtime.config import load_config
    from tide_runtime.scene import SceneStore
    from tide_runtime.session_store import SessionStore
    from tide_runtime.domain_detector import DomainDetector
except Exception as exc:  # pragma: no cover - graceful fallback path
    load_config = None  # type: ignore[assignment]
    SceneStore = None  # type: ignore[assignment]
    SessionStore = None  # type: ignore[assignment]
    DomainDetector = None  # type: ignore[assignment]
    _RUNTIME_IMPORT_ERROR = exc

def _mode_value(config: Any) -> str:
    mode = getattr(config, "mode", "observer") if config is not None else "observer"
    return getattr(mode, "value", str(mode))


class FileExplorerEntry(ListItem):
    """List item that carries a filesystem path."""

    def __init__(self, path: Path | None, label: Text) -> None:
        self.path = path
        super().__init__(Label(label))


class FileExplorer(Static):
    """Left-hand file explorer rooted at the current working directory."""

    class DirectoryChanged(Message):
        def __init__(self, path: Path) -> None:
            self.path = path
            super().__init__()

    class ProjectFileSelected(Message):
        def __init__(self, path: Path) -> None:
            self.path = path
            super().__init__()

    def __init__(self, cwd: Path, **kwargs: Any) -> None:
        super().__init__(**kwargs)
        self.cwd = cwd.resolve()

    def compose(self) -> ComposeResult:
        with Vertical():
            yield Static("", id="explorer-path")
            yield ListView(id="explorer-list")

    def on_mount(self) -> None:
        self.border_title = "📁 Explorer"

    async def refresh_listing(self, cwd: Path | None = None) -> None:
        if cwd is not None:
            self.cwd = cwd.resolve()

        self.query_one("#explorer-path", Static).update(f"{self.cwd}")
        listing = self.query_one("#explorer-list", ListView)
        await listing.clear()

        items: list[FileExplorerEntry] = []
        if self.cwd.parent != self.cwd:
            items.append(FileExplorerEntry(self.cwd.parent, Text("..", style="dim")))

        try:
            with os.scandir(self.cwd) as scan:
                entries = sorted(
                    scan,
                    key=lambda entry: (
                        not entry.is_dir(follow_symlinks=False),
                        entry.name.lower(),
                    ),
                )
        except OSError as exc:
            items.append(FileExplorerEntry(None, Text(f"Unable to read directory: {exc}", style="red")))
            await listing.extend(items)
            return

        for entry in entries:
            path = Path(entry.path)
            if entry.is_dir(follow_symlinks=False) and entry.name == PROJECT_CONFIG_DIRNAME:
                label = Text("🧭 ", style="magenta") + Text(entry.name, style="bold magenta")
            elif entry.is_dir(follow_symlinks=False):
                label = Text("📂 ", style="cyan") + Text(entry.name, style="bold cyan")
            elif is_current_project_file(path):
                label = Text("🧭 ", style="magenta") + Text(entry.name, style="bold magenta")
            elif is_legacy_project_file(path):
                label = Text("🧭 ", style="yellow") + Text(f"{entry.name} (legacy)", style="bold yellow")
            else:
                label = Text("📄 ", style="white") + Text(entry.name)
            items.append(FileExplorerEntry(path, label))

        if not items:
            items.append(FileExplorerEntry(None, Text("(empty)", style="dim")))
        await listing.extend(items)

    def focus_list(self) -> None:
        self.query_one("#explorer-list", ListView).focus()

    def on_list_view_selected(self, event: ListView.Selected) -> None:
        item = event.item
        if not isinstance(item, FileExplorerEntry) or item.path is None:
            return
        if item.path.is_dir():
            self.post_message(self.DirectoryChanged(item.path))
        elif is_current_project_file(item.path) or is_legacy_project_file(item.path):
            self.post_message(self.ProjectFileSelected(item.path))


class ProjectInfo(Static):
    """Render the current project's metadata."""

    def compose(self) -> ComposeResult:
        with ScrollableContainer():
            yield Static("", id="project-body")

    def on_mount(self) -> None:
        self.border_title = "📋 Project"
        self.set_project(None, None)

    def set_project(self, project: ProjectConfig | None, project_root: Path | None) -> None:
        body = self.query_one("#project-body", Static)
        if project is None:
            body.update(f"[dim]No {PROJECT_CONFIG_DISPLAY} discovered for this workspace.[/dim]")
            return

        lines = [f"[bold]{escape(project.name)}[/bold]"]
        if project.description:
            lines.append(escape(project.description))
        if project_root is not None:
            lines.append(f"[dim]root:[/dim] {escape(str(project_root))}")
        lines.append(f"[dim]domain:[/dim] [cyan]{escape(project.domain or '—')}[/cyan]")
        lines.append(f"[dim]issue:[/dim] {escape(project.issue_ref or '—')}")
        lines.append(f"[dim]profile:[/dim] {escape(project.profile)}")
        if project.notes:
            lines.append("[dim]notes:[/dim]")
            lines.extend(f"• {escape(note)}" for note in project.notes)
        else:
            lines.append("[dim]notes:[/dim] none")
        if project.scenes:
            lines.append(f"[dim]scene presets:[/dim] {len(project.scenes)}")
        body.update("\n".join(lines))


class WorkspacePanel(Static):
    """Right-hand workspace panel with sessions, scenes, and project metadata."""

    def compose(self) -> ComposeResult:
        with Vertical():
            yield Static("Sessions", classes="section-title")
            yield DataTable(id="sessions-table")
            yield Static("Scenes", classes="section-title")
            yield DataTable(id="scenes-table")
            yield ProjectInfo(id="project-info")

    def on_mount(self) -> None:
        self.border_title = "🗂 Workspace"
        sessions = self.query_one("#sessions-table", DataTable)
        sessions.add_columns("Name", "Status", "Last Active", "ID")
        sessions.cursor_type = "row"
        sessions.zebra_stripes = True

        scenes = self.query_one("#scenes-table", DataTable)
        scenes.add_columns("Name", "Profile", "Status", "Project", "Issue")
        scenes.cursor_type = "row"
        scenes.zebra_stripes = True

    def set_loading(self, loading: bool) -> None:
        self.query_one("#sessions-table", DataTable).loading = loading
        self.query_one("#scenes-table", DataTable).loading = loading

    def set_sessions(self, sessions: list[Any]) -> None:
        table = self.query_one("#sessions-table", DataTable)
        table.clear(columns=False)
        if not sessions:
            table.add_row("—", "empty", "—", "—")
            return
        for session in sessions:
            table.add_row(
                getattr(session, "name", ""),
                getattr(session, "status", ""),
                str(getattr(session, "last_active", ""))[:19],
                str(getattr(session, "session_id", ""))[:8],
            )

    def set_scenes(self, scenes: list[Any]) -> None:
        table = self.query_one("#scenes-table", DataTable)
        table.clear(columns=False)
        if not scenes:
            table.add_row("—", "empty", "—", "—", "—")
            return
        for scene in scenes:
            profile = getattr(getattr(scene, "profile", ""), "value", getattr(scene, "profile", ""))
            table.add_row(
                getattr(scene, "name", ""),
                str(profile),
                getattr(scene, "status", ""),
                getattr(scene, "project_path", ""),
                getattr(scene, "issue_ref", "") or "—",
            )

    def set_project(self, project: ProjectConfig | None, project_root: Path | None) -> None:
        self.query_one(ProjectInfo).set_project(project, project_root)


class StatusBar(Static):
    """Bottom status bar for cwd, domain, mode, and key hints."""

    def update_status(self, cwd: Path, domain: str, mode: str, message: str = "") -> None:
        prefix = f"[dim]{escape(message)}[/dim]  │  " if message else ""
        self.update(
            prefix
            + f"cwd: {escape(str(cwd))}  │  domain: [cyan]{escape(domain or 'unknown')}[/cyan]"
            + f"  │  mode: [bold]{escape(mode)}[/bold]  │  Keys: n=new o=open a=activate s=session r=refresh q=quit ?=help"
        )


class TextPromptScreen(ModalScreen[str | None]):
    """Generic one-field text prompt."""

    CSS = """
    TextPromptScreen {
        align: center middle;
    }

    #prompt-dialog {
        width: 64;
        height: auto;
        border: round $accent;
        background: $surface;
        padding: 1 2;
    }

    #prompt-buttons {
        margin-top: 1;
        align-horizontal: right;
        height: auto;
    }
    """

    BINDINGS = [("escape", "cancel", "Cancel")]

    def __init__(self, title: str, placeholder: str = "", value: str = "") -> None:
        super().__init__()
        self.title = title
        self.placeholder = placeholder
        self.value = value

    def compose(self) -> ComposeResult:
        with Container(id="prompt-dialog"):
            yield Label(self.title)
            yield Input(value=self.value, placeholder=self.placeholder, id="prompt-value")
            with Container(id="prompt-buttons"):
                yield Button("OK", variant="success", id="ok")
                yield Button("Cancel", id="cancel")

    def on_mount(self) -> None:
        self.query_one("#prompt-value", Input).focus()

    def action_cancel(self) -> None:
        self.dismiss(None)

    def _submit(self) -> None:
        value = self.query_one("#prompt-value", Input).value.strip()
        self.dismiss(value or None)

    def on_button_pressed(self, event: Button.Pressed) -> None:
        if event.button.id == "ok":
            self._submit()
        else:
            self.dismiss(None)

    def on_input_submitted(self, event: Input.Submitted) -> None:
        if event.input.id == "prompt-value":
            self._submit()


class HelpScreen(ModalScreen[None]):
    """Help overlay for keyboard shortcuts and workflow."""

    CSS = """
    HelpScreen {
        align: center middle;
    }

    #help-dialog {
        width: 80;
        height: 24;
        border: round $accent;
        background: $surface;
        padding: 1 2;
    }

    #help-close {
        margin-top: 1;
        align-horizontal: right;
        height: auto;
    }
    """

    BINDINGS = [("escape", "close", "Close")]

    def compose(self) -> ComposeResult:
        help_text = """
# Tide Runtime Studio

- **n** — create `.miadi/tide.yaml` in the current directory
- **o** — discover and open the nearest project file
- **a** — record the current directory as an active scene
- **s** — create a named session for this workspace
- **r** — reload explorer, sessions, scenes, and project metadata
- **Enter** in the explorer opens directories or a project config file

Studio reads from `SessionStore`, `SceneStore`, and `.miadi/tide.yaml`
without failing when those files do not exist yet. Legacy root project
configs remain read-only compatibility inputs during migration.
        """
        with Container(id="help-dialog"):
            with Vertical():
                yield ScrollableContainer(Markdown(help_text))
                with Container(id="help-close"):
                    yield Button("Close", variant="primary", id="close")

    def action_close(self) -> None:
        self.dismiss(None)

    def on_button_pressed(self, _: Button.Pressed) -> None:
        self.dismiss(None)


class TideStudio(App):
    """Main Textual application."""

    CSS = """
    Screen {
        layout: vertical;
        background: $surface;
        color: $text;
    }

    #topbar {
        height: 3;
        padding: 0 1;
        background: $boost;
        color: $text;
        content-align: left middle;
    }

    #body {
        height: 1fr;
    }

    FileExplorer {
        width: 25%;
        min-width: 28;
        height: 1fr;
        border: round $primary;
        padding: 0 1;
    }

    WorkspacePanel {
        width: 1fr;
        height: 1fr;
        border: round $secondary;
        padding: 0 1;
    }

    #explorer-path {
        color: $text-muted;
        height: auto;
        margin-bottom: 1;
    }

    #explorer-list {
        height: 1fr;
    }

    .section-title {
        margin-top: 1;
        color: $accent;
        text-style: bold;
    }

    #sessions-table,
    #scenes-table {
        height: 11;
        margin-bottom: 1;
    }

    ProjectInfo {
        height: 1fr;
        min-height: 10;
        margin-top: 1;
        border: round $warning;
        padding: 0 1;
    }

    StatusBar {
        height: 1;
        padding: 0 1;
        background: $panel;
        color: $text-muted;
    }
    """

    BINDINGS = [
        ("q", "quit", "Quit"),
        ("n", "new_project", "New Project"),
        ("o", "open_project", "Open/detect Project"),
        ("a", "activate_scene", "Activate Scene"),
        ("s", "new_session", "New Session"),
        ("r", "refresh", "Refresh"),
        ("?", "help", "Help"),
    ]

    def __init__(self, start_path: str | Path | None = None) -> None:
        super().__init__()
        self.cwd = Path(start_path or os.getcwd()).expanduser().resolve()
        self.config: Any = None
        self.project: ProjectConfig | None = None
        self.project_root: Path | None = None
        self.detected_domain = ""
        self.mode_label = "observer"
        self._runtime_warning_sent = False

    def compose(self) -> ComposeResult:
        yield Static(id="topbar")
        with Horizontal(id="body"):
            yield FileExplorer(self.cwd)
            yield WorkspacePanel()
        yield StatusBar()

    def on_mount(self) -> None:
        self._update_chrome()
        if _RUNTIME_IMPORT_ERROR is not None and not self._runtime_warning_sent:
            self.notify(
                f"Studio runtime imports degraded: {_RUNTIME_IMPORT_ERROR}",
                severity="warning",
            )
            self._runtime_warning_sent = True
        self.refresh_workspace()
        self.query_one(FileExplorer).focus_list()

    def _update_chrome(self, message: str = "") -> None:
        self.query_one("#topbar", Static).update(
            f"[bold]🧭 Tide Runtime Studio[/bold]    "
            f"[reverse]{escape(self.mode_label)}[/reverse] "
            f"[reverse]{escape(self.detected_domain or 'unknown')}[/reverse]"
        )
        self.query_one(StatusBar).update_status(
            self.cwd,
            self.detected_domain,
            self.mode_label,
            message,
        )

    def _load_runtime_context(self) -> None:
        self.config = load_config() if callable(load_config) else None
        self.mode_label = _mode_value(self.config)

        self.project_root = None
        self.project = None
        project_file = discover_project_file(self.cwd)
        if project_file is not None:
            self.project_root = project_root_for_config_path(project_file)
            self.project = ProjectConfig.load(project_file)

        self.detected_domain = ""
        if DomainDetector is not None and self.config is not None:
            try:
                detector = DomainDetector(getattr(self.config, "domains_config_path", None))
                match = detector.detect_from_path(str(self.cwd))
                if match is not None:
                    self.detected_domain = getattr(match, "domain_id", "")
            except Exception:
                self.detected_domain = ""

    async def _run_subprocess(
        self,
        args: list[str],
        cwd: Path | None = None,
    ) -> subprocess.CompletedProcess[str] | None:
        env = os.environ.copy()
        env["TIDE_ALLOW_NON_INTERACTIVE_RUN"] = "1"
        try:
            return await asyncio.to_thread(
                subprocess.run,
                args,
                cwd=str((cwd or self.cwd).resolve()),
                capture_output=True,
                text=True,
                check=False,
                env=env,
            )
        except FileNotFoundError:
            self.notify("`tide` executable not found in PATH.", severity="error")
        except OSError as exc:
            self.notify(f"Subprocess failed: {exc}", severity="error")
        return None

    async def _refresh_ui_state(self) -> None:
        self._load_runtime_context()
        workspace = self.query_one(WorkspacePanel)
        workspace.set_loading(True)
        workspace.set_project(self.project, self.project_root)
        await self.query_one(FileExplorer).refresh_listing(self.cwd)
        self._update_chrome()

        sessions: list[Any] = []
        scenes: list[Any] = []
        if SessionStore is not None and SceneStore is not None and self.config is not None:
            try:
                session_store = SessionStore(getattr(self.config, "session_db_path", None))
                scene_store = SceneStore(getattr(self.config, "scene_db_path", None))
                all_sessions, all_scenes = await asyncio.gather(
                    session_store.list_sessions(),
                    scene_store.list_scenes(),
                )

                # Filter scenes: only those belonging to this project or path
                for sc in all_scenes:
                    # Match by exact path or project name
                    if self.project_root and str(self.project_root) == str(getattr(sc, "project_path", "")):
                        scenes.append(sc)
                    elif self.project and getattr(self.project, "name", "") == getattr(sc, "project_id", ""):
                        scenes.append(sc)
                    elif not self.project and not getattr(sc, "project_path", ""):
                        # Orphaned scenes shown only if no project detected
                        scenes.append(sc)

                # Filter sessions: show active ones or those matching the project name
                # or those that were recently active/created
                project_name = (self.project.name.lower() if self.project else "").strip()
                now_ts = datetime.now(timezone.utc).timestamp()
                
                for s in all_sessions:
                    s_name = getattr(s, "name", "").lower()
                    
                    # 1. Match by project name (if project exists)
                    if project_name and project_name in s_name:
                        sessions.append(s)
                        continue
                        
                    # 2. Match by recency (active in last 24 hours)
                    try:
                        raw_ts = getattr(s, "last_active", "")
                        if raw_ts:
                            dt = datetime.fromisoformat(raw_ts)
                            if dt.tzinfo is None:
                                dt = dt.replace(tzinfo=timezone.utc)
                            # 24 hour window (86400 seconds)
                            if (now_ts - dt.timestamp()) < 86400:
                                sessions.append(s)
                                continue
                    except (ValueError, TypeError):
                        pass

                    # 3. Fallback: if we have very few sessions total, show them all
                    if len(all_sessions) < 15:
                        sessions.append(s)
                    elif not project_name:
                        # If no project is active, show everything
                        sessions.append(s)

            except Exception as exc:
                self.notify(f"Workspace load failed: {exc}", severity="warning")

        workspace.set_sessions(sessions)
        workspace.set_scenes(scenes)
        workspace.set_loading(False)

    @work(exclusive=True)
    async def refresh_workspace(self) -> None:
        await self._refresh_ui_state()

    def action_refresh(self) -> None:
        self.refresh_workspace()

    def action_new_project(self) -> None:
        self.push_screen(
            NewProjectScreen(self.cwd, detected_domain=self.detected_domain),
            self._handle_new_project,
        )

    def _handle_new_project(self, project: ProjectConfig | None) -> None:
        if project is None:
            return
        project.save(self.cwd)
        self.notify(f"Created {PROJECT_CONFIG_DISPLAY} in {self.cwd}")
        self.refresh_workspace()

    def action_open_project(self) -> None:
        project_file = discover_project_file(self.cwd)
        if project_file is None:
            self.notify(f"No {PROJECT_CONFIG_DISPLAY} discovered from the current directory.", severity="warning")
            return
        self.cwd = project_root_for_config_path(project_file).resolve()
        self.notify(f"Opened project at {self.cwd.name}")
        self.refresh_workspace()

    def action_activate_scene(self) -> None:
        self.run_worker(
            self._scene_activate_worker(self.cwd, message="Scene activation requested"),
            exclusive=False,
        )

    async def _scene_activate_worker(self, target: Path, message: str) -> None:
        self.notify(message)
        result = await self._run_subprocess(["tide", "scene", "activate", str(target)], cwd=target)
        if result is None:
            return
        if result.returncode == 0:
            self.notify(f"Scene activated for {target.name}")
        else:
            detail = (result.stderr or result.stdout or "scene activation failed").strip().splitlines()[-1]
            self.notify(detail, severity="error")
        await self._refresh_ui_state()

    def action_new_session(self) -> None:
        self.push_screen(
            TextPromptScreen("New session name", placeholder="miadi-issue-265"),
            self._handle_new_session,
        )

    def _handle_new_session(self, session_name: str | None) -> None:
        if not session_name:
            return
        self.run_worker(self._new_session_worker(session_name), exclusive=False)

    async def _new_session_worker(self, session_name: str) -> None:
        self.notify(f"Creating session {session_name}")
        result = await self._run_subprocess(["tide", "session", "new", session_name, "--run"], cwd=self.cwd)

        local_recorded = False
        if SessionStore is not None and self.config is not None:
            try:
                session_store = SessionStore(getattr(self.config, "session_db_path", None))
                if await session_store.get_session(session_name) is None:
                    try:
                        await session_store.create_session(session_name)
                        local_recorded = True
                    except ValueError:
                        local_recorded = False
            except Exception as exc:
                self.notify(f"Session store update failed: {exc}", severity="warning")

        if result is None:
            await self._refresh_ui_state()
            return

        if result.returncode == 0:
            suffix = " (recorded in SessionStore)" if local_recorded else ""
            self.notify(f"Session ready: {session_name}{suffix}")
        else:
            detail = (result.stderr or result.stdout or "session command failed").strip().splitlines()[-1]
            severity = "warning" if local_recorded else "error"
            self.notify(f"{detail}{' — local session record created' if local_recorded else ''}", severity=severity)
        await self._refresh_ui_state()

    def action_help(self) -> None:
        self.push_screen(HelpScreen())

    def on_file_explorer_directory_changed(self, message: FileExplorer.DirectoryChanged) -> None:
        self.cwd = message.path.resolve()
        self.refresh_workspace()

    def on_file_explorer_project_file_selected(self, message: FileExplorer.ProjectFileSelected) -> None:
        self.cwd = project_root_for_config_path(message.path).resolve()
        self.action_open_project()
