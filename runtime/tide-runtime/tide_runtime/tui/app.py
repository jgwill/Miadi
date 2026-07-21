"""Tide Runtime Studio — Textual TUI workspace IDE.

Launch via: tide studio

Note: Textual's Linux driver writes its render frames to stderr by design
(``textual.drivers.linux_driver.LinuxDriver._file = sys.__stderr__``). So
``tide studio 2>log`` sends the live UI into ``log`` and leaves the terminal
blank — redirect stdout, never stderr, when capturing Studio output.
"""
# Ref: jgwill/Miadi#265

from __future__ import annotations

import asyncio
import os
import subprocess
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Literal

from rich.markup import escape
from rich.text import Text
from textual import events, work
from textual.app import App, ComposeResult
from textual.containers import Container, Horizontal, ScrollableContainer, Vertical, VerticalScroll
from textual.message import Message
from textual.screen import ModalScreen
from textual.widgets import Button, DataTable, Input, Label, ListItem, ListView, Markdown, Static, TextArea

from .event_log import EventLog
from .focus_pane import FocusPane
from .new_project_screen import NewProjectScreen
from .presence_engine import PresenceEngine, hue_for_direction
from .presence_rail import PresenceRail
from tide_runtime.herdr import (
    HerdrAgent,
    HerdrRunner,
    list_agents,
    read_pane,
    send_line,
)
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
_MAX_TEXT_PREVIEW_BYTES = 256 * 1024
_DEFAULT_EXPLORER_WIDTH_PERCENT = 25.0
_MIN_EXPLORER_WIDTH_PERCENT = 14.0
_MAX_EXPLORER_WIDTH_PERCENT = 45.0
_DEFAULT_FILE_PREVIEW_HEIGHT_PERCENT = 40.0
_MIN_FILE_PREVIEW_HEIGHT_PERCENT = 25.0
_MAX_FILE_PREVIEW_HEIGHT_PERCENT = 75.0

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


def _is_controller_mode(mode: str) -> bool:
    return mode == "controller"


def _clamp(value: float, minimum: float, maximum: float) -> float:
    return max(minimum, min(maximum, value))


# Keyboard nudge for the ctrl-arrow panel resize (D7), in layout percent.
_RESIZE_STEP_PERCENT = 4.0

# Compact footer key legend — kept short so the cwd/domain/mode fields ahead of
# it stay on screen at ~106 columns (the StatusBar clips, it never wraps).
_STATUS_KEYS_HINT = (
    "e=explorer f=files w=workspace  g=go  focus:⏎/e/x/s=steer ⌫=dismiss  "
    "n/o/a/s/r  ^S=save  q=quit ?=help"
)


def _shorten_cwd(cwd: Path | str, max_len: int = 30) -> str:
    """Compact, home-relative cwd for the footer.

    A full path longer than the row collapses the whole StatusBar to a bare
    ``cwd:`` (the long token word-wraps onto a hidden second line). Shortening
    it keeps the domain/mode fields visible instead.
    """
    text = str(cwd)
    home = str(Path.home())
    if text == home:
        return "~"
    if text.startswith(home + "/"):
        text = "~/" + text[len(home) + 1 :]
    if len(text) <= max_len:
        return text
    segments = [seg for seg in text.split("/") if seg]
    tail = "…/" + "/".join(segments[-2:])
    return tail if len(tail) <= max_len else "…" + tail[-(max_len - 1) :]


@dataclass(frozen=True)
class FileLoadResult:
    path: Path
    ok: bool
    text: str = ""
    message: str = ""


def _load_text_preview(path: Path, max_bytes: int = _MAX_TEXT_PREVIEW_BYTES) -> FileLoadResult:
    """Load a small UTF-8 text file for Studio preview/editing."""
    target = path.expanduser().resolve()
    try:
        if not target.is_file():
            return FileLoadResult(target, False, message="Not a regular file.")
        size = target.stat().st_size
        if size > max_bytes:
            return FileLoadResult(
                target,
                False,
                message=f"File is too large for Studio preview ({size} bytes; limit {max_bytes}).",
            )
        raw = target.read_bytes()
    except OSError as exc:
        return FileLoadResult(target, False, message=f"Unable to read file: {exc}")

    if b"\x00" in raw:
        return FileLoadResult(target, False, message="Binary-looking file skipped.")

    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        return FileLoadResult(target, False, message="Only UTF-8 text files are previewed.")

    return FileLoadResult(target, True, text=text, message=f"{len(raw)} bytes")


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

    class FileSelected(Message):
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
        # Land a visible cursor on the first row so a focused list has an
        # Enter target and the user can see where keystrokes will act (D4).
        if listing.children:
            listing.index = 0

    def focus_list(self) -> None:
        listing = self.query_one("#explorer-list", ListView)
        if listing.index is None and listing.children:
            listing.index = 0
        listing.focus()

    def on_list_view_selected(self, event: ListView.Selected) -> None:
        item = event.item
        if not isinstance(item, FileExplorerEntry) or item.path is None:
            return
        if item.path.is_dir():
            self.post_message(self.DirectoryChanged(item.path))
        elif is_current_project_file(item.path) or is_legacy_project_file(item.path):
            self.post_message(self.ProjectFileSelected(item.path))
        elif item.path.is_file():
            self.post_message(self.FileSelected(item.path))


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

    def set_sessions(
        self,
        sessions: list[Any],
        observer_recorded: set[str] | None = None,
    ) -> None:
        table = self.query_one("#sessions-table", DataTable)
        table.clear(columns=False)
        if not sessions:
            table.add_row("—", "empty", "—", "—")
            return
        observer_recorded = observer_recorded or set()
        for session in sessions:
            name = getattr(session, "name", "")
            status = getattr(session, "status", "")
            # Truth over optimism: a row this Studio recorded while in observer
            # mode has no terminal behind it — never render it as "active" (T1).
            if name in observer_recorded:
                status = "recorded (observer — no terminal)"
            table.add_row(
                name,
                status,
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


class FilePreviewPanel(Static):
    """Preview and controller-gated editing for Explorer text files."""

    def __init__(self, **kwargs: Any) -> None:
        super().__init__(**kwargs)
        self.selected_path: Path | None = None
        self.mode_label = "observer"
        self.loaded_ok = False
        self.original_text = ""
        self.dirty = False
        self._loading_text = False
        self._status_message = ""

    def compose(self) -> ComposeResult:
        with Vertical():
            yield TextArea(
                "",
                id="file-text",
                read_only=True,
                show_line_numbers=True,
                soft_wrap=False,
                tab_behavior="indent",
            )
            with Horizontal(id="file-actions"):
                # Compact (no border) so the label owns the single row. `flat`
                # adds a `border: block` that, squeezed to height 2, ate the
                # label row and left a ▄▄▄▄/▀▀▀▀ blob (D3) — so it is gone.
                yield Button(
                    "Save",
                    variant="success",
                    id="file-save",
                    disabled=True,
                    compact=True,
                )
                yield Button(
                    "Revert",
                    id="file-revert",
                    disabled=True,
                    compact=True,
                )

    def on_mount(self) -> None:
        self.border_title = "📄 File"
        self._sync_editor_state()

    @property
    def can_edit(self) -> bool:
        return self.loaded_ok and _is_controller_mode(self.mode_label)

    def set_mode(self, mode_label: str) -> None:
        self.mode_label = mode_label
        self._sync_editor_state()

    def open_file(self, path: Path) -> FileLoadResult:
        result = _load_text_preview(path)
        self.selected_path = result.path
        self.loaded_ok = result.ok
        self.original_text = result.text if result.ok else ""
        self.dirty = False
        self._status_message = result.message

        editor = self.query_one("#file-text", TextArea)
        self._loading_text = True
        try:
            editor.load_text(result.text if result.ok else "")
        finally:
            self._loading_text = False

        self._sync_editor_state()
        return result

    def save_selected_file(self) -> bool:
        if self.selected_path is None or not self.loaded_ok:
            self.notify("No editable text file is loaded.", severity="warning")
            return False
        if not self.can_edit:
            self.notify(
                "read-only (observer mode) — `tide mode controller` to edit",
                severity="warning",
            )
            self._sync_editor_state()
            return False

        text = self.query_one("#file-text", TextArea).text
        try:
            self.selected_path.write_text(text, encoding="utf-8")
        except OSError as exc:
            self.notify(f"File save failed: {exc}", severity="error")
            return False

        self.original_text = text
        self.dirty = False
        self._status_message = "saved"
        self.notify(f"Saved {self.selected_path.name}")
        self._sync_editor_state()
        return True

    def revert_selected_file(self) -> bool:
        if self.selected_path is None:
            return False
        result = self.open_file(self.selected_path)
        if result.ok:
            self.notify(f"Reverted {self.selected_path.name}")
        else:
            self.notify(result.message, severity="warning")
        return result.ok

    def _sync_editor_state(self) -> None:
        editor = self.query_one("#file-text", TextArea)
        editor.read_only = not self.can_edit

        save = self.query_one("#file-save", Button)
        revert = self.query_one("#file-revert", Button)
        save.disabled = not (self.can_edit and self.dirty)
        revert.disabled = not self.loaded_ok

    def on_text_area_changed(self, event: TextArea.Changed) -> None:
        if event.text_area.id != "file-text" or self._loading_text or not self.loaded_ok:
            return
        self.dirty = event.text_area.text != self.original_text
        self._sync_editor_state()

    def on_button_pressed(self, event: Button.Pressed) -> None:
        if event.button.id == "file-save":
            event.stop()
            self.save_selected_file()
        elif event.button.id == "file-revert":
            event.stop()
            self.revert_selected_file()


class PanelResizeHandle(Static):
    """Mouse drag handle for resizing adjacent Studio panels."""

    class ResizeRequested(Message):
        def __init__(self, axis: Literal["x", "y"], delta: float) -> None:
            self.axis = axis
            self.delta = delta
            super().__init__()

    def __init__(self, axis: Literal["x", "y"], **kwargs: Any) -> None:
        # A full-length bar instead of a lone floating dash (D5): a vertical
        # column of ┃ between the columns, a horizontal ─ line between the rows.
        self._bar_char = "┃" if axis == "x" else "─"
        super().__init__(self._bar_char, **kwargs)
        self.axis = axis
        self._dragging = False
        self._last_position: float | None = None

    def on_mount(self) -> None:
        self._render_bar()

    def on_resize(self, event: events.Resize) -> None:
        self._render_bar()

    def _render_bar(self) -> None:
        """Fill the handle's whole span so it reads as a grab bar, not a dash."""
        if self.axis == "x":
            height = max(1, self.size.height)
            self.update("\n".join(self._bar_char for _ in range(height)))
        else:
            width = max(1, self.size.width)
            self.update(self._bar_char * width)

    def _event_position(self, event: events.MouseEvent) -> float:
        if self.axis == "x":
            return float(event.screen_x if event.screen_x is not None else event.x)
        return float(event.screen_y if event.screen_y is not None else event.y)

    def on_mouse_down(self, event: events.MouseDown) -> None:
        if event.button != 1:
            return
        self._dragging = True
        self._last_position = self._event_position(event)
        self.capture_mouse()
        event.stop()

    def on_mouse_move(self, event: events.MouseMove) -> None:
        if not self._dragging:
            return
        position = self._event_position(event)
        if self._last_position is None:
            self._last_position = position
            return
        delta = position - self._last_position
        self._last_position = position
        if delta:
            self.post_message(self.ResizeRequested(self.axis, delta))
        event.stop()

    def on_mouse_up(self, event: events.MouseUp) -> None:
        if not self._dragging:
            return
        self._dragging = False
        self._last_position = None
        self.release_mouse()
        event.stop()


class StatusBar(Static):
    """Bottom status bar for cwd, domain, mode, and key hints."""

    def update_status(self, cwd: Path, domain: str, mode: str, message: str = "") -> None:
        prefix = f"[dim]{escape(message)}[/dim]  │  " if message else ""
        self.update(
            prefix
            + f"cwd: {escape(_shorten_cwd(cwd))}  │  "
            + f"domain: [cyan]{escape(domain or '—')}[/cyan]  │  "
            + f"mode: [bold]{escape(mode)}[/bold]  │  "
            + f"[dim]{escape(_STATUS_KEYS_HINT)}[/dim]"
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
        height: 90%;
        max-height: 34;
        border: round $accent;
        background: $surface;
        padding: 1 2;
    }

    #help-body {
        height: 1fr;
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

## Focus (where the keys go)

- **e** — focus the Explorer file list
- **f** — Files: swap the center back to the File editor/preview
- **w** — focus the Workspace panel (sessions/scenes)

The panel holding focus shows a highlighted border.

## Focus Pane (steering the focused agent)

Landing on an agent in the Presence Rail (click, or **g**) swaps the center to
the Focus Pane — that agent's events, live pane tail, and a steer row. With the
Focus Pane focused:

- **Enter** — approve (send `y`)
- **e** — edit: open a prompt prefilled with `y`, then send the entered line
- **x** — reject (send `n`)
- **s** — send…: open a prompt and send a free line
- **Backspace** — dismiss: acknowledge a blocked claim locally (drops it from
  the tally) without answering it — always allowed

Steering is **controller-only**: in observer mode the steer keys speak the
elevation truth and send nothing. Dismiss is a local acknowledgement, not
steering, so it works in either mode.

## Actions

- **n** — create `.miadi/tide.yaml` in the current directory
- **o** — discover and open the nearest project file
- **a** — record the current directory as an active scene
- **s** — create a named session for this workspace
- **r** — reload explorer, sessions, scenes, and project metadata
- **Ctrl+S** — save the loaded text file when Studio is in controller mode
- **g** — go to whoever needs me (blocked first, then done)
- **Enter** in the explorer opens directories, opens project configs, or previews regular UTF-8 text files

## Resize

- **Ctrl+←/→** — narrow / widen the Explorer column
- **Ctrl+↑/↓** — shrink / grow the File editor row
- Or drag the `┃` / `─` dividers between the panels

Presence legend: ◆ blocked · ● done(unread) · ◓ working · ◦ idle · ∅ unknown

Studio reads from `SessionStore`, `SceneStore`, and `.miadi/tide.yaml`
without failing when those files do not exist yet. Legacy root project
configs remain read-only compatibility inputs during migration.

Explorer file preview is read-only in observer mode. In controller mode, the
file panel becomes editable and writes only after an explicit Save.
        """
        with Container(id="help-dialog"):
            yield VerticalScroll(Markdown(help_text), id="help-body")
            with Container(id="help-close"):
                yield Button("Close", variant="primary", id="close", compact=True)

    def on_mount(self) -> None:
        # Focus the scroller so ↑/↓/PgUp/PgDn move the body — no clipping at 38
        # rows (D6).
        self.query_one("#help-body", VerticalScroll).focus()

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
        text-wrap: nowrap;
        text-overflow: ellipsis;
    }

    #body {
        height: 1fr;
    }

    #presence-rail {
        width: 26%;
        min-width: 22;
        height: 1fr;
    }

    #presence-rail.hidden {
        display: none;
    }

    FileExplorer {
        width: 25%;
        min-width: 18;
        height: 1fr;
        border: round $primary;
        padding: 0 1;
    }

    /* Focused panel wears a bright accent border so the user always knows
       where keystrokes land (D4). */
    FileExplorer:focus-within {
        border: round $accent;
    }

    #explorer-list:focus > ListItem.-highlight {
        background: $accent;
        color: $text;
    }

    PanelResizeHandle {
        background: $boost;
        color: $text-muted;
        content-align: center middle;
        text-style: bold;
    }

    PanelResizeHandle:hover {
        background: $accent;
        color: $surface;
    }

    #column-resize-handle {
        width: 1;
        height: 1fr;
    }

    #main-pane {
        width: 1fr;
        height: 1fr;
    }

    FilePreviewPanel {
        width: 1fr;
        height: 40%;
        min-height: 12;
        border: round $accent;
        padding: 0 1;
    }

    FilePreviewPanel:focus-within {
        border: round $success;
    }

    FilePreviewPanel.hidden {
        display: none;
    }

    /* Center swap: the Focus Pane shares the #main-pane top slot with the
       FilePreviewPanel — one is hidden while the other holds the center. */
    FocusPane {
        width: 1fr;
        height: 40%;
        min-height: 12;
        border: round $accent;
    }

    FocusPane.hidden {
        display: none;
    }

    FocusPane:focus-within {
        border: round $success;
    }

    #row-resize-handle {
        width: 1fr;
        height: 1;
    }

    WorkspacePanel {
        width: 1fr;
        height: 1fr;
        border: round $secondary;
        padding: 0 1;
    }

    WorkspacePanel:focus-within {
        border: round $accent;
    }

    #explorer-path {
        color: $text-muted;
        height: auto;
        margin-bottom: 1;
    }

    #explorer-list {
        height: 1fr;
    }

    #file-text {
        height: 1fr;
        border: round $panel;
    }

    #file-actions {
        height: 1;
        margin-top: 0;
        align-horizontal: right;
    }

    #file-save,
    #file-revert {
        width: 10;
        min-width: 8;
        height: 1;
        margin-left: 1;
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
        text-wrap: nowrap;
        text-overflow: ellipsis;
    }
    """

    BINDINGS = [
        ("q", "quit", "Quit"),
        ("n", "new_project", "New Project"),
        ("o", "open_project", "Open/detect Project"),
        ("a", "activate_scene", "Activate Scene"),
        ("s", "new_session", "New Session"),
        ("r", "refresh", "Refresh"),
        ("ctrl+s", "save_file", "Save File"),
        ("g", "go_to_needer", "Go to whoever needs me"),
        # Focus jumps — the user can always steer keystrokes to a panel (D4).
        ("e", "focus_explorer", "Focus Explorer"),
        ("f", "toggle_files", "Files"),
        ("w", "focus_workspace", "Focus Workspace"),
        # Keyboard-only panel resize (D7).
        ("ctrl+left", "shrink_explorer", "Explorer −"),
        ("ctrl+right", "grow_explorer", "Explorer +"),
        ("ctrl+up", "shrink_file", "File −"),
        ("ctrl+down", "grow_file", "File +"),
        ("?", "help", "Help"),
    ]

    def __init__(
        self,
        start_path: str | Path | None = None,
        herdr_runner: "HerdrRunner | None" = None,
    ) -> None:
        super().__init__()
        self.cwd = Path(start_path or os.getcwd()).expanduser().resolve()
        self.config: Any = None
        self.project: ProjectConfig | None = None
        self.project_root: Path | None = None
        self.detected_domain = ""
        self.mode_label = "observer"
        self._runtime_warning_sent = False
        self._explorer_width_percent = _DEFAULT_EXPLORER_WIDTH_PERCENT
        self._file_preview_height_percent = _DEFAULT_FILE_PREVIEW_HEIGHT_PERCENT
        # Names this Studio recorded while in observer mode (no terminal spawned)
        # — displayed truthfully rather than as "active" (T1).
        self._observer_recorded_sessions: set[str] = set()

        # Presence Rail state — the herdr-observer seam (Ref: jgwill/Miadi#265).
        self._herdr_runner = herdr_runner
        self._presence_engine = PresenceEngine()
        self._presence_seeded = False
        self._needer_index = 0
        self._poll_seconds = float(os.environ.get("TIDE_PRESENCE_POLL_SECONDS", "3"))
        self._presence_timer = None
        self._herdr_available: bool | None = None
        self._presence_agents: list[HerdrAgent] = []
        # cwd → domain hue, and a lazily-built detector shared across agents.
        self._hue_cache: dict[str, str | None] = {}
        self._presence_detector: Any = None
        self._presence_detector_built = False

        # Focus Pane / steering-layer state (Ref: jgwill/Miadi#265). The center
        # top slot swaps between the file preview and one focused agent; a
        # per-pane event ring + a tail poller feed that agent's detail surface.
        self._selected_focus_pane_id: str | None = None
        self._tail_poll_seconds = float(os.environ.get("TIDE_TAIL_POLL_SECONDS", "2"))
        self._tail_lines = int(os.environ.get("TIDE_TAIL_LINES", "12"))
        self._tail_timer = None
        self._event_log = EventLog()

    def compose(self) -> ComposeResult:
        yield Static(id="topbar")
        with Horizontal(id="body"):
            yield PresenceRail(id="presence-rail")
            yield FileExplorer(self.cwd)
            yield PanelResizeHandle("x", id="column-resize-handle")
            with Vertical(id="main-pane"):
                yield FocusPane(id="focus-pane", classes="hidden")
                yield FilePreviewPanel()
                yield PanelResizeHandle("y", id="row-resize-handle")
                yield WorkspacePanel()
        yield StatusBar()

    def on_mount(self) -> None:
        self._apply_panel_layout()
        self._update_chrome()
        if _RUNTIME_IMPORT_ERROR is not None and not self._runtime_warning_sent:
            self.notify(
                f"Studio runtime imports degraded: {_RUNTIME_IMPORT_ERROR}",
                severity="warning",
            )
            self._runtime_warning_sent = True
        self.refresh_workspace()
        self.query_one(FileExplorer).focus_list()

        # Presence starts silent — the rail stays hidden until herdr answers.
        # One immediate poll, then a steady tick (backed off when herdr is absent).
        self.query_one(PresenceRail).set_available(False)
        self._presence_tick()
        self._presence_timer = self.set_interval(self._poll_seconds, self._presence_tick)

        # The focused agent's pane tail refreshes on its own cadence — a no-op
        # until an agent is selected, so it costs nothing while the center shows
        # the file preview.
        self._tail_timer = self.set_interval(self._tail_poll_seconds, self._tail_tick)

    def _apply_panel_layout(self) -> None:
        self.query_one(FileExplorer).styles.width = f"{self._explorer_width_percent}%"
        height = f"{self._file_preview_height_percent}%"
        self.query_one(FilePreviewPanel).styles.height = height
        # The Focus Pane shares the slot — it tracks the same height so the swap
        # is seamless.
        self.query_one(FocusPane).styles.height = height
        self.query_one(WorkspacePanel).styles.height = "1fr"

    def _resize_columns(self, delta_columns: float) -> None:
        body_width = max(1, self.query_one("#body", Horizontal).size.width)
        delta_percent = (delta_columns / body_width) * 100.0
        self._explorer_width_percent = _clamp(
            self._explorer_width_percent + delta_percent,
            _MIN_EXPLORER_WIDTH_PERCENT,
            _MAX_EXPLORER_WIDTH_PERCENT,
        )
        self._apply_panel_layout()
        self._update_chrome(
            f"Explorer {self._explorer_width_percent:.0f}% / editor {100 - self._explorer_width_percent:.0f}%"
        )

    def _resize_rows(self, delta_rows: float) -> None:
        main_height = max(1, self.query_one("#main-pane", Vertical).size.height)
        delta_percent = (delta_rows / main_height) * 100.0
        self._file_preview_height_percent = _clamp(
            self._file_preview_height_percent + delta_percent,
            _MIN_FILE_PREVIEW_HEIGHT_PERCENT,
            _MAX_FILE_PREVIEW_HEIGHT_PERCENT,
        )
        self._apply_panel_layout()
        self._update_chrome(f"File panel {self._file_preview_height_percent:.0f}%")

    def on_panel_resize_handle_resize_requested(self, message: PanelResizeHandle.ResizeRequested) -> None:
        if message.axis == "x":
            self._resize_columns(message.delta)
        else:
            self._resize_rows(message.delta)

    def _update_chrome(self, message: str = "") -> None:
        tally = ""
        if self._herdr_available:
            blocked, done = self._presence_engine.tally(self._presence_agents)
            tally = (
                "    all clear ∿"
                if blocked == 0 and done == 0
                else f"    ⟨ {blocked} blocked · {done} done ⟩"
            )
        project_name = self.project.name if self.project else ""
        project_chip = (
            f"  ·  project: [b]{escape(project_name)}[/b]" if project_name else ""
        )
        self.query_one("#topbar", Static).update(
            f"[bold]🧭 Tide Runtime Studio[/bold]    "
            f"mode: [reverse] {escape(self.mode_label)} [/reverse]"
            f"  ·  domain: [reverse] {escape(self.detected_domain or '—')} [/reverse]"
            f"{project_chip}"
            f"{tally}"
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
        self.query_one(FilePreviewPanel).set_mode(self.mode_label)
        self.query_one(FocusPane).set_mode(self.mode_label)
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

        workspace.set_sessions(sessions, self._observer_recorded_sessions)
        workspace.set_scenes(scenes)
        workspace.set_loading(False)

    @work(exclusive=True)
    async def refresh_workspace(self) -> None:
        await self._refresh_ui_state()

    def action_refresh(self) -> None:
        self.refresh_workspace()

    # ── focus jumps (D4) ─────────────────────────────────────────────────
    def action_focus_explorer(self) -> None:
        self.query_one(FileExplorer).focus_list()

    def action_toggle_files(self) -> None:
        """`f` — return the center to the file preview, swapping the Focus Pane
        out. The FilePreviewPanel is only hidden, never removed, so its file
        editing surface stays queryable."""
        self._show_center("files")
        self.query_one("#file-text", TextArea).focus()

    def action_focus_workspace(self) -> None:
        self.query_one("#sessions-table", DataTable).focus()

    # ── keyboard panel resize (D7) ───────────────────────────────────────
    def _nudge_explorer(self, delta_percent: float) -> None:
        self._explorer_width_percent = _clamp(
            self._explorer_width_percent + delta_percent,
            _MIN_EXPLORER_WIDTH_PERCENT,
            _MAX_EXPLORER_WIDTH_PERCENT,
        )
        self._apply_panel_layout()
        self._update_chrome(f"Explorer {self._explorer_width_percent:.0f}%")

    def _nudge_file(self, delta_percent: float) -> None:
        self._file_preview_height_percent = _clamp(
            self._file_preview_height_percent + delta_percent,
            _MIN_FILE_PREVIEW_HEIGHT_PERCENT,
            _MAX_FILE_PREVIEW_HEIGHT_PERCENT,
        )
        self._apply_panel_layout()
        self._update_chrome(f"File panel {self._file_preview_height_percent:.0f}%")

    def action_grow_explorer(self) -> None:
        self._nudge_explorer(_RESIZE_STEP_PERCENT)

    def action_shrink_explorer(self) -> None:
        self._nudge_explorer(-_RESIZE_STEP_PERCENT)

    def action_grow_file(self) -> None:
        self._nudge_file(_RESIZE_STEP_PERCENT)

    def action_shrink_file(self) -> None:
        self._nudge_file(-_RESIZE_STEP_PERCENT)

    # ── presence (herdr observer seam) ───────────────────────────────────
    def _presence_tick(self) -> None:
        """Timer hook — kick an exclusive presence poll worker."""
        self.poll_presence()

    @work(exclusive=True, group="presence")
    async def poll_presence(self) -> None:
        await self._poll_presence()

    async def _poll_presence(self) -> None:
        """Read the herd once, diff into transitions, and repaint the rail.

        Observer-only: never mutates herdr. Degrades silently to a hidden rail
        when herdr is absent, backing the tick off to 15s until it recovers.
        """
        available, agents = await asyncio.to_thread(list_agents, self._herdr_runner)
        rail = self.query_one(PresenceRail)

        if not available:
            was_available = self._herdr_available
            self._herdr_available = False
            rail.set_available(False)
            self._update_chrome()
            if was_available is not False:
                # available/None → unavailable: slow the tick to spare the host.
                self._set_poll_interval(15.0)
            return

        recovered = self._herdr_available is False
        self._herdr_available = True
        if recovered:
            self._set_poll_interval(self._poll_seconds)

        rail.set_available(True)
        transitions = self._presence_engine.poll(agents)
        self._presence_agents = agents

        # Every transition joins its pane's event ring; if the human is looking
        # at that pane in the Focus Pane, refresh the events block in place.
        for transition in transitions:
            self._event_log.record_transition(transition)
        if self._selected_focus_pane_id is not None:
            self.query_one(FocusPane).set_events(
                self._event_log.events(self._selected_focus_pane_id, limit=8)
            )

        rail.update_agents(agents, self._presence_engine, self._hue_for_agent)
        rail.set_tally(*self._presence_engine.tally(agents))
        self._update_chrome()

        if not self._presence_seeded:
            # First sight of the herd — adopt it as baseline, stay quiet.
            self._presence_seeded = True
        else:
            self._notify_transitions(transitions)

    def _set_poll_interval(self, seconds: float) -> None:
        """Swap the presence tick to a new cadence, replacing the timer."""
        if self._presence_timer is not None:
            self._presence_timer.stop()
        self._presence_timer = self.set_interval(seconds, self._presence_tick)

    def _presence_domain_detector(self) -> Any:
        """Lazily build one DomainDetector, mirroring _load_runtime_context."""
        if self._presence_detector_built:
            return self._presence_detector
        self._presence_detector_built = True
        self._presence_detector = None
        if DomainDetector is not None:
            try:
                self._presence_detector = DomainDetector(
                    getattr(self.config, "domains_config_path", None)
                )
            except Exception:
                self._presence_detector = None
        return self._presence_detector

    def _hue_for_agent(self, agent: "HerdrAgent") -> str | None:
        """Domain hue for an agent's cwd — medicine-wheel direction → hue, cached."""
        cwd = getattr(agent, "cwd", None)
        if not cwd:
            return None
        cwd = str(cwd)
        if cwd in self._hue_cache:
            return self._hue_cache[cwd]

        hue: str | None = None
        try:
            detector = self._presence_domain_detector()
            if detector is not None:
                match = detector.detect_from_path(cwd)
                if match is not None:
                    direction = None
                    for domain in detector.domains:
                        if domain.name == match.domain_id:
                            direction = domain.direction
                            break
                    hue = hue_for_direction(direction)
        except Exception:
            hue = None

        self._hue_cache[cwd] = hue
        return hue

    def _notify_transitions(self, transitions: list[Any]) -> None:
        """Toast the claiming transitions only — blocked (warn), done (info)."""
        claiming = [t for t in transitions if t.to_status in ("blocked", "done")]
        shown = 0
        for transition in claiming:
            if shown >= 3:
                break
            agent = transition.agent
            name = (
                (getattr(agent, "label", None) or "").strip()
                or (getattr(agent, "agent", None) or "").strip()
                or transition.pane_id
                or "agent"
            )
            if transition.to_status == "blocked":
                self.notify(f"◆ {name} blocked", severity="warning")
            else:
                self.notify(f"● {name} finished", severity="information")
            shown += 1
        remaining = len(claiming) - shown
        if remaining > 0:
            self.notify(f"…and {remaining} more")

    def action_go_to_needer(self) -> None:
        """Hero verb `g` — jump to whoever claims the human, urgency-first."""
        queue = self._presence_engine.claim_queue(self._presence_agents)
        if not queue:
            self.notify("all clear ∿")
            self._needer_index = 0
            return
        pane_id = queue[self._needer_index % len(queue)]
        self.query_one(PresenceRail).select_pane(pane_id)
        self._focus_agent(pane_id)
        self._needer_index += 1

    def on_presence_rail_agent_selected(self, message: PresenceRail.AgentSelected) -> None:
        """Looking is acknowledgement — a looked-at done self-clears to idle."""
        if self._presence_engine.acknowledge(message.pane_id):
            rail = self.query_one(PresenceRail)
            rail.update_agents(self._presence_agents, self._presence_engine, self._hue_for_agent)
            rail.set_tally(*self._presence_engine.tally(self._presence_agents))
            self._update_chrome()
        # Landing on an agent brings it into the Focus Pane center.
        self._focus_agent(message.pane_id)

    # ── focus pane / steering layer (Ref: jgwill/Miadi#265) ──────────────
    def _show_center(self, which: str) -> None:
        """Swap the #main-pane top slot between the file preview and the Focus
        Pane. ``which`` is ``"focus"`` or ``"files"``. Hidden ≠ removed — the
        FilePreviewPanel stays queryable so its file tests keep passing."""
        show_focus = which == "focus"
        self.query_one(FocusPane).set_class(not show_focus, "hidden")
        self.query_one(FilePreviewPanel).set_class(show_focus, "hidden")

    def _name_for_pane(self, pane_id: str) -> str:
        """Human name for a pane — agent, then label, then the pane id itself."""
        agent = next(
            (a for a in self._presence_agents if a.pane_id == pane_id), None
        )
        if agent is None:
            return pane_id
        return (
            (getattr(agent, "agent", None) or "").strip()
            or (getattr(agent, "label", None) or "").strip()
            or pane_id
        )

    def _focus_agent(self, pane_id: str) -> None:
        """Bring one detected agent into the Focus Pane center and focus it."""
        agent = next(
            (a for a in self._presence_agents if a.pane_id == pane_id), None
        )
        if agent is None:
            return
        self._selected_focus_pane_id = pane_id
        self._show_center("focus")
        fp = self.query_one(FocusPane)
        status = self._presence_engine.effective_status(agent)
        fp.set_agent(agent, status, self.mode_label, self._hue_for_agent(agent))
        fp.set_events(self._event_log.events(pane_id, limit=8))
        fp.set_tail("")
        self.poll_tail()
        fp.focus()

    # ── pane-tail poller (three layers, mirrors the presence poller) ─────
    def _tail_tick(self) -> None:
        """Timer hook — refresh the focused pane's tail, if one is selected."""
        if self._selected_focus_pane_id is not None:
            self.poll_tail()

    @work(exclusive=True, group="tail")
    async def poll_tail(self) -> None:
        await self._poll_tail()

    async def _poll_tail(self) -> None:
        """Read the focused pane's recent tail once and paint it (read-only).

        Guards a selection race: the pane id is captured before the blocking
        read and re-checked after — if the human moved to another agent while
        the thread ran, the stale tail is discarded rather than painted over the
        new selection.
        """
        pane_id = self._selected_focus_pane_id
        if pane_id is None or not self._herdr_available:
            return
        result = await asyncio.to_thread(
            read_pane, pane_id, self._tail_lines, self._herdr_runner
        )
        if self._selected_focus_pane_id != pane_id:
            return
        if result.available:
            self.query_one(FocusPane).set_tail(result.text)

    # ── steering (controller-gated, honest toasts) ──────────────────────
    def on_focus_pane_steer_requested(self, message: FocusPane.SteerRequested) -> None:
        """Steer the focused agent — gated to controller mode with a live herd.

        Defense in depth: the widget already short-circuits observer mode, but
        the app re-checks so no path reaches herdr without controller +
        availability. Empty edit/send text is dropped; approve/reject carry the
        canned ``y``/``n``.
        """
        if not (_is_controller_mode(self.mode_label) and self._herdr_available):
            self.notify(
                "observer — `tide mode controller` (human-only) to steer",
                severity="warning",
            )
            return
        text = message.text or ""
        if message.verb in ("edit", "send"):
            text = text.strip()
            if not text:
                return
        elif message.verb not in ("approve", "reject"):
            return
        self.run_worker(
            self._steer_worker(message.pane_id, text), exclusive=False
        )

    async def _steer_worker(self, pane_id: str, text: str) -> None:
        """Type + submit a line to one pane through the herdr send seam, then
        toast the outcome honestly — a failed Enter names that the text was
        typed but left unsubmitted, never a silent half-send."""
        result = await asyncio.to_thread(
            send_line, pane_id, text, True, self._herdr_runner
        )
        name = self._name_for_pane(pane_id)
        if result.ok and result.submitted:
            self.notify(f"sent to {name}")
        else:
            # Any failure is spoken verbatim (covers submitted=False and the
            # agent-send failure), severity error.
            self.notify(result.error, severity="error")

    def on_focus_pane_dismiss_requested(self, message: FocusPane.DismissRequested) -> None:
        """Rail-local acknowledgement of a blocked claim — no steering, no gate.

        The glyph stays ◆ (honest); the claim drops from the tally + claim queue
        until a fresh blocked transition re-arms it."""
        if not self._presence_engine.dismiss(message.pane_id):
            return
        rail = self.query_one(PresenceRail)
        rail.update_agents(
            self._presence_agents, self._presence_engine, self._hue_for_agent
        )
        rail.set_tally(*self._presence_engine.tally(self._presence_agents))
        self._update_chrome()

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
        controller = _is_controller_mode(self.mode_label)
        # Pre-flight the mode once: in observer mode no terminal will spawn, so
        # name the human elevation path up front — never auto-elevate (T1).
        if not controller:
            self.notify(
                "observer mode — no terminal will spawn; "
                "`tide mode controller` (human-only) to run sessions",
                severity="warning",
            )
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

        # A record made without a controller terminal is displayed truthfully,
        # never as "active" (T1).
        if local_recorded and not controller:
            self._observer_recorded_sessions.add(session_name)
        elif controller:
            self._observer_recorded_sessions.discard(session_name)

        if result is None:
            await self._refresh_ui_state()
            return

        if result.returncode == 0:
            suffix = " (recorded in SessionStore)" if local_recorded else ""
            self.notify(f"Session ready: {session_name}{suffix}")
        elif not controller and local_recorded:
            self.notify(
                f"recorded {session_name} (observer — no terminal)",
                severity="warning",
            )
        else:
            detail = (result.stderr or result.stdout or "session command failed").strip().splitlines()[-1]
            severity = "warning" if local_recorded else "error"
            self.notify(f"{detail}{' — local session record created' if local_recorded else ''}", severity=severity)
        await self._refresh_ui_state()

    def action_help(self) -> None:
        self.push_screen(HelpScreen())

    def action_save_file(self) -> None:
        self.query_one(FilePreviewPanel).save_selected_file()

    def on_file_explorer_directory_changed(self, message: FileExplorer.DirectoryChanged) -> None:
        self.cwd = message.path.resolve()
        self.refresh_workspace()

    def on_file_explorer_project_file_selected(self, message: FileExplorer.ProjectFileSelected) -> None:
        self.cwd = project_root_for_config_path(message.path).resolve()
        self.action_open_project()

    def on_file_explorer_file_selected(self, message: FileExplorer.FileSelected) -> None:
        result = self.query_one(FilePreviewPanel).open_file(message.path)
        if result.ok:
            self._update_chrome(f"Viewing {message.path.name}")
        else:
            self.notify(result.message, severity="warning")
