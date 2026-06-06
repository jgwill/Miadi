"""Project file format for Tide Runtime Studio.

The current project config lives at ``.miadi/tide.yaml`` inside the workspace
root. During migration, legacy root project config files remain load-only
compatibility inputs.
"""
# Ref: jgwill/Miadi#265

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import yaml

PROJECT_CONFIG_DIRNAME = ".miadi"
PROJECT_CONFIG_FILENAME = "tide.yaml"
PROJECT_CONFIG_DISPLAY = f"{PROJECT_CONFIG_DIRNAME}/{PROJECT_CONFIG_FILENAME}"
LEGACY_PROJECT_CONFIG_DISPLAY = ".hnavig.yaml"


def project_config_path(root: Path) -> Path:
    return root.expanduser() / PROJECT_CONFIG_DIRNAME / PROJECT_CONFIG_FILENAME


def legacy_project_config_path(root: Path) -> Path:
    return root.expanduser() / LEGACY_PROJECT_CONFIG_DISPLAY


def is_current_project_file(path: Path) -> bool:
    candidate = path.expanduser()
    return (
        candidate.name == PROJECT_CONFIG_FILENAME
        and candidate.parent.name == PROJECT_CONFIG_DIRNAME
    )


def is_legacy_project_file(path: Path) -> bool:
    return path.expanduser().name == LEGACY_PROJECT_CONFIG_DISPLAY


def project_root_for_config_path(path: Path) -> Path:
    candidate = path.expanduser()
    if is_current_project_file(candidate):
        return candidate.parent.parent
    return candidate.parent


def discover_project_file(start: Path) -> Path | None:
    origin = start.expanduser()
    probe = origin if origin.is_dir() else origin.parent
    for directory in [probe, *probe.parents]:
        current = project_config_path(directory)
        try:
            if current.exists():
                return current
        except OSError:
            pass
        legacy = legacy_project_config_path(directory)
        try:
            if legacy.exists():
                return legacy
        except OSError:
            continue
    return None


def _resolve_input_project_file(path: Path) -> Path:
    candidate = path.expanduser()
    if is_current_project_file(candidate) or is_legacy_project_file(candidate):
        return candidate
    if candidate.is_file():
        return candidate
    current = project_config_path(candidate)
    if current.exists():
        return current
    legacy = legacy_project_config_path(candidate)
    if legacy.exists():
        return legacy
    return current


def _resolve_output_project_file(path: Path) -> Path:
    candidate = path.expanduser()
    if is_current_project_file(candidate):
        return candidate
    if is_legacy_project_file(candidate):
        return project_config_path(candidate.parent)
    if candidate.is_file():
        return project_config_path(candidate.parent)
    return project_config_path(candidate)


@dataclass(slots=True)
class ProjectConfig:
    """Project metadata persisted in ``.miadi/tide.yaml``."""

    name: str
    description: str = ""
    domain: str = ""
    issue_ref: str = ""
    profile: str = "coding"
    notes: list[str] = field(default_factory=list)
    scenes: list[dict] = field(default_factory=list)

    def to_dict(self) -> dict:
        """Serialize the project for YAML persistence."""
        return {
            "name": self.name,
            "description": self.description,
            "domain": self.domain,
            "issue_ref": self.issue_ref,
            "profile": self.profile,
            "notes": list(self.notes),
            "scenes": list(self.scenes),
        }

    @classmethod
    def load(cls, path: Path) -> "ProjectConfig":
        """Load project metadata from ``path`` or the nearest project config."""
        project_file = _resolve_input_project_file(path)
        base_dir = project_root_for_config_path(project_file)
        default_name = base_dir.name or "workspace"

        try:
            if not project_file.exists():
                return cls(name=default_name)
            raw = yaml.safe_load(project_file.read_text(encoding="utf-8")) or {}
        except (OSError, yaml.YAMLError):
            return cls(name=default_name)

        notes = raw.get("notes", []) or []
        scenes = raw.get("scenes", []) or []
        return cls(
            name=str(raw.get("name") or default_name),
            description=str(raw.get("description") or ""),
            domain=str(raw.get("domain") or ""),
            issue_ref=str(raw.get("issue_ref") or ""),
            profile=str(raw.get("profile") or "coding"),
            notes=[str(note) for note in notes],
            scenes=[scene for scene in scenes if isinstance(scene, dict)],
        )

    def save(self, path: Path) -> None:
        """Write the project metadata to ``.miadi/tide.yaml`` for the workspace."""
        project_file = _resolve_output_project_file(path)
        project_file.parent.mkdir(parents=True, exist_ok=True)
        with project_file.open("w", encoding="utf-8") as handle:
            yaml.safe_dump(self.to_dict(), handle, sort_keys=False, allow_unicode=True)

    @classmethod
    def discover(cls, start: Path) -> "ProjectConfig | None":
        """Walk upward from ``start`` looking for a project config."""
        project_file = discover_project_file(start)
        if project_file is None:
            return None
        return cls.load(project_file)

    @classmethod
    def create(
        cls,
        directory: Path,
        name: str | None = None,
        description: str = "",
        domain: str = "",
        issue_ref: str = "",
    ) -> "ProjectConfig":
        """Create and persist a new project file in ``directory``."""
        target_dir = directory.expanduser()
        target_dir.mkdir(parents=True, exist_ok=True)
        project = cls(
            name=name or target_dir.name,
            description=description or "",
            domain=domain or "",
            issue_ref=issue_ref or "",
        )
        project.save(target_dir)
        return project
