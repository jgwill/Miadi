"""Modal screen for creating Hermes Navigator Studio projects."""
# Ref: jgwill/Miadi#265

from __future__ import annotations

from pathlib import Path

from textual.app import ComposeResult
from textual.containers import Container, Vertical
from textual.screen import ModalScreen
from textual.widgets import Button, Input, Label

from .project import PROJECT_CONFIG_DISPLAY, ProjectConfig


class NewProjectScreen(ModalScreen[ProjectConfig | None]):
    """Collect project metadata and return a new ``ProjectConfig``."""

    CSS = """
    NewProjectScreen {
        align: center middle;
    }

    #new-project-dialog {
        width: 72;
        height: auto;
        border: round $accent;
        background: $surface;
        padding: 1 2;
    }

    #new-project-buttons {
        height: auto;
        margin-top: 1;
        align-horizontal: right;
    }

    .new-project-label {
        margin-top: 1;
    }
    """

    BINDINGS = [("escape", "cancel", "Cancel")]

    def __init__(self, current_dir: Path, detected_domain: str = "") -> None:
        super().__init__()
        self.current_dir = current_dir
        self.detected_domain = detected_domain

    def compose(self) -> ComposeResult:
        with Container(id="new-project-dialog"):
            with Vertical():
                yield Label(f"Create {PROJECT_CONFIG_DISPLAY} project", classes="new-project-label")
                yield Label(f"Directory: {self.current_dir}")
                yield Label("Project name", classes="new-project-label")
                yield Input(value=self.current_dir.name, id="project-name")
                yield Label("Domain", classes="new-project-label")
                yield Input(value=self.detected_domain, id="project-domain")
                yield Label("Issue ref", classes="new-project-label")
                yield Input(placeholder="#265", id="project-issue")
                yield Label("Description", classes="new-project-label")
                yield Input(placeholder="Workspace purpose", id="project-description")
                with Container(id="new-project-buttons"):
                    yield Button("Create", variant="success", id="create")
                    yield Button("Cancel", id="cancel")

    def on_mount(self) -> None:
        self.query_one("#project-name", Input).focus()

    def action_cancel(self) -> None:
        self.dismiss(None)

    def on_button_pressed(self, event: Button.Pressed) -> None:
        if event.button.id == "cancel":
            self.dismiss(None)
            return

        project = ProjectConfig(
            name=self.query_one("#project-name", Input).value.strip() or self.current_dir.name,
            description=self.query_one("#project-description", Input).value.strip(),
            domain=self.query_one("#project-domain", Input).value.strip(),
            issue_ref=self.query_one("#project-issue", Input).value.strip(),
        )
        self.dismiss(project)

    def on_input_submitted(self, event: Input.Submitted) -> None:
        if event.input.id == "project-description":
            project = ProjectConfig(
                name=self.query_one("#project-name", Input).value.strip() or self.current_dir.name,
                description=self.query_one("#project-description", Input).value.strip(),
                domain=self.query_one("#project-domain", Input).value.strip(),
                issue_ref=self.query_one("#project-issue", Input).value.strip(),
            )
            self.dismiss(project)
