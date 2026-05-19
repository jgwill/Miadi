"""Project file format for Hermes Navigator Studio.

A .hnavig.yaml file at the root of a project directory defines workspace
configuration: universe assignment, scene profiles, issue tracking, and notes.
"""
# Ref: jgwill/Miadi#265

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import yaml

_PROJECT_FILE = ".hnavig.yaml"


def _project_file(path: Path) -> Path:
    candidate = path.expanduser()
    if candidate.name == _PROJECT_FILE:
        return candidate
    if candidate.suffix in {".yaml", ".yml"} and not candidate.exists():
        return candidate
    if candidate.exists() and candidate.is_file():
        return candidate
    return candidate / _PROJECT_FILE


@dataclass(slots=True)
class HnavigProject:
    """Project metadata persisted in ``.hnavig.yaml``."""

    name: str
    description: str = ""
    universe: str = ""
    issue_ref: str = ""
    profile: str = "coding"
    notes: list[str] = field(default_factory=list)
    scenes: list[dict] = field(default_factory=list)

    def to_dict(self) -> dict:
        """Serialize the project for YAML persistence."""
        return {
            "name": self.name,
            "description": self.description,
            "universe": self.universe,
            "issue_ref": self.issue_ref,
            "profile": self.profile,
            "notes": list(self.notes),
            "scenes": list(self.scenes),
        }

    @classmethod
    def load(cls, path: Path) -> "HnavigProject":
        """Load project metadata from ``path`` or its ``.hnavig.yaml`` child."""
        project_file = _project_file(path)
        base_dir = project_file.parent if project_file.name == _PROJECT_FILE else project_file.parent
        default_name = base_dir.name or "workspace"

        try:
            if not project_file.exists():
                return cls(name=default_name)
            raw = yaml.safe_load(project_file.read_text()) or {}
        except (OSError, yaml.YAMLError):
            return cls(name=default_name)

        notes = raw.get("notes", []) or []
        scenes = raw.get("scenes", []) or []
        return cls(
            name=str(raw.get("name") or default_name),
            description=str(raw.get("description") or ""),
            universe=str(raw.get("universe") or ""),
            issue_ref=str(raw.get("issue_ref") or ""),
            profile=str(raw.get("profile") or "coding"),
            notes=[str(note) for note in notes],
            scenes=[scene for scene in scenes if isinstance(scene, dict)],
        )

    def save(self, path: Path) -> None:
        """Write the project metadata to ``path/.hnavig.yaml`` or ``path``."""
        project_file = _project_file(path)
        project_file.parent.mkdir(parents=True, exist_ok=True)
        with project_file.open("w", encoding="utf-8") as handle:
            yaml.safe_dump(self.to_dict(), handle, sort_keys=False, allow_unicode=True)

    @classmethod
    def discover(cls, start: Path) -> "HnavigProject | None":
        """Walk upward from ``start`` looking for ``.hnavig.yaml``."""
        origin = start.expanduser()
        probe = origin if origin.is_dir() else origin.parent
        for directory in [probe, *probe.parents]:
            candidate = directory / _PROJECT_FILE
            try:
                if candidate.exists():
                    return cls.load(candidate)
            except OSError:
                continue
        return None

    @classmethod
    def create(
        cls,
        directory: Path,
        name: str | None = None,
        universe: str = "",
        issue_ref: str = "",
    ) -> "HnavigProject":
        """Create and persist a new project file in ``directory``."""
        target_dir = directory.expanduser()
        target_dir.mkdir(parents=True, exist_ok=True)
        project = cls(
            name=name or target_dir.name,
            universe=universe,
            issue_ref=issue_ref,
        )
        project.save(target_dir)
        return project
