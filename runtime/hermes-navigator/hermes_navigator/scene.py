# Ref: jgwill/Miadi#250
"""
SceneStore and SceneLauncher — ECF Actuation Plane.

A *scene* is a reproducible workspace layout: terminal(s) at a repo root,
editor opened in the project, optional browser tabs for docs/specs.

SceneStore persists scenes in SQLite (same aiosqlite pattern as SessionStore).
SceneLauncher (ACTIVE_CONTROLLER only) executes scene activation by spawning
the required windows via subprocess.

Control contracts implemented:
  scene.activate(project_path, profile, name, issue_ref)
  scene.snapshot(scene_id, name)
  scene.resume(name)
"""

from __future__ import annotations

import json
import shutil
import subprocess
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import AsyncGenerator

import aiosqlite

from hermes_navigator.models import Scene, SceneProfile, SceneWindow
from hermes_navigator.paths import get_config_dir

_SCHEMA = """
CREATE TABLE IF NOT EXISTS scenes (
    id                   TEXT PRIMARY KEY,
    name                 TEXT NOT NULL,
    project_id           TEXT NOT NULL DEFAULT '',
    project_path         TEXT NOT NULL DEFAULT '',
    profile              TEXT NOT NULL DEFAULT 'coding',
    issue_ref            TEXT,
    windows              TEXT NOT NULL DEFAULT '[]',
    created_at           TEXT NOT NULL,
    last_activated       TEXT,
    status               TEXT NOT NULL DEFAULT 'active',
    context_snapshot_id  TEXT
);
CREATE INDEX IF NOT EXISTS idx_scenes_name   ON scenes(name);
CREATE INDEX IF NOT EXISTS idx_scenes_status ON scenes(status);
"""


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _row_to_scene(row: aiosqlite.Row) -> Scene:
    windows_raw = json.loads(row["windows"] or "[]")
    return Scene(
        scene_id=row["id"],
        name=row["name"],
        project_id=row["project_id"],
        project_path=row["project_path"],
        profile=SceneProfile(row["profile"]),
        issue_ref=row["issue_ref"],
        windows=[
            SceneWindow(app=w["app"], target=w["target"], role=w.get("role", "main"))
            for w in windows_raw
        ],
        created_at=row["created_at"],
        last_activated=row["last_activated"],
        status=row["status"],
        context_snapshot_id=row["context_snapshot_id"],
    )


class SceneStore:
    """
    Async SQLite-backed store for workspace scenes.

    Mirrors the SessionStore pattern from session_store.py.
    """

    def __init__(self, db_path: Path | None = None) -> None:
        self._db_path = db_path or (get_config_dir() / "scenes.db")

    @asynccontextmanager
    async def _db(self) -> AsyncGenerator[aiosqlite.Connection, None]:
        self._db_path.parent.mkdir(parents=True, exist_ok=True)
        async with aiosqlite.connect(self._db_path) as conn:
            conn.row_factory = aiosqlite.Row
            await conn.executescript(_SCHEMA)
            yield conn

    # ------------------------------------------------------------------
    # scene.activate
    # ------------------------------------------------------------------

    async def activate_scene(
        self,
        project_path: str,
        profile: SceneProfile = SceneProfile.CODING,
        name: str | None = None,
        issue_ref: str | None = None,
        project_id: str | None = None,
        windows: list[SceneWindow] | None = None,
    ) -> Scene:
        """
        Create or update the active scene for a project.

        If a scene with the same name already exists as 'active', it is
        updated (last_activated refreshed).  Otherwise a new scene is created.

        Returns the resulting Scene.
        """
        path = Path(project_path).expanduser().resolve()
        resolved_name = name or path.name
        resolved_project_id = project_id or path.name

        # Build default windows if none provided
        if windows is None:
            windows = _default_windows(str(path), profile)

        windows_json = json.dumps([w.to_dict() for w in windows])
        now = _now()

        async with self._db() as conn:
            # Check for existing active scene with same name
            async with conn.execute(
                "SELECT id FROM scenes WHERE name = ? AND status = 'active'",
                (resolved_name,),
            ) as cur:
                existing = await cur.fetchone()

            if existing:
                await conn.execute(
                    """
                    UPDATE scenes
                    SET last_activated = ?,
                        project_path   = ?,
                        profile        = ?,
                        issue_ref      = ?,
                        windows        = ?
                    WHERE id = ?
                    """,
                    (now, str(path), profile.value, issue_ref,
                     windows_json, existing["id"]),
                )
                await conn.commit()
                async with conn.execute(
                    "SELECT * FROM scenes WHERE id = ?", (existing["id"],)
                ) as cur:
                    row = await cur.fetchone()
                return _row_to_scene(row)  # type: ignore[arg-type]

            # New scene
            scene_id = str(uuid.uuid4())
            await conn.execute(
                """
                INSERT INTO scenes
                    (id, name, project_id, project_path, profile, issue_ref,
                     windows, created_at, last_activated, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
                """,
                (scene_id, resolved_name, resolved_project_id, str(path),
                 profile.value, issue_ref, windows_json, now, now),
            )
            await conn.commit()
            async with conn.execute(
                "SELECT * FROM scenes WHERE id = ?", (scene_id,)
            ) as cur:
                row = await cur.fetchone()
            return _row_to_scene(row)  # type: ignore[arg-type]

    # ------------------------------------------------------------------
    # scene.snapshot
    # ------------------------------------------------------------------

    async def snapshot_scene(
        self,
        scene_id: str | None = None,
        name: str | None = None,
        context_snapshot_id: str | None = None,
    ) -> Scene | None:
        """
        Mark the current scene as a snapshot (status='snapshot').

        Looks up by scene_id or name (latest active). Returns the updated Scene
        or None if not found.
        """
        async with self._db() as conn:
            if scene_id:
                async with conn.execute(
                    "SELECT * FROM scenes WHERE id = ?", (scene_id,)
                ) as cur:
                    row = await cur.fetchone()
            elif name:
                async with conn.execute(
                    "SELECT * FROM scenes WHERE name = ? AND status = 'active'"
                    " ORDER BY last_activated DESC LIMIT 1",
                    (name,),
                ) as cur:
                    row = await cur.fetchone()
            else:
                # Latest active scene
                async with conn.execute(
                    "SELECT * FROM scenes WHERE status = 'active'"
                    " ORDER BY last_activated DESC LIMIT 1"
                ) as cur:
                    row = await cur.fetchone()

            if row is None:
                return None

            await conn.execute(
                """
                UPDATE scenes
                SET status = 'snapshot',
                    context_snapshot_id = ?
                WHERE id = ?
                """,
                (context_snapshot_id, row["id"]),
            )
            await conn.commit()
            async with conn.execute(
                "SELECT * FROM scenes WHERE id = ?", (row["id"],)
            ) as cur:
                updated = await cur.fetchone()
            return _row_to_scene(updated)  # type: ignore[arg-type]

    # ------------------------------------------------------------------
    # scene.resume
    # ------------------------------------------------------------------

    async def resume_scene(self, name: str) -> Scene | None:
        """
        Resume a scene by name — marks it active and updates last_activated.

        Returns the Scene or None if not found.
        """
        async with self._db() as conn:
            # Prefer active, then snapshot
            async with conn.execute(
                "SELECT * FROM scenes WHERE name = ?"
                " ORDER BY CASE status WHEN 'active' THEN 0"
                "                      WHEN 'snapshot' THEN 1 ELSE 2 END,"
                " last_activated DESC LIMIT 1",
                (name,),
            ) as cur:
                row = await cur.fetchone()

            if row is None:
                return None

            now = _now()
            await conn.execute(
                "UPDATE scenes SET status = 'active', last_activated = ? WHERE id = ?",
                (now, row["id"]),
            )
            await conn.commit()
            async with conn.execute(
                "SELECT * FROM scenes WHERE id = ?", (row["id"],)
            ) as cur:
                updated = await cur.fetchone()
            return _row_to_scene(updated)  # type: ignore[arg-type]

    # ------------------------------------------------------------------
    # list / get
    # ------------------------------------------------------------------

    async def list_scenes(
        self,
        include_archived: bool = False,
    ) -> list[Scene]:
        """Return all scenes, optionally including archived ones."""
        async with self._db() as conn:
            if include_archived:
                async with conn.execute(
                    "SELECT * FROM scenes ORDER BY last_activated DESC"
                ) as cur:
                    rows = await cur.fetchall()
            else:
                async with conn.execute(
                    "SELECT * FROM scenes WHERE status != 'archived'"
                    " ORDER BY last_activated DESC"
                ) as cur:
                    rows = await cur.fetchall()
            return [_row_to_scene(r) for r in rows]

    async def get_scene(self, name: str) -> Scene | None:
        """Return the most recent scene with the given name."""
        async with self._db() as conn:
            async with conn.execute(
                "SELECT * FROM scenes WHERE name = ?"
                " ORDER BY last_activated DESC LIMIT 1",
                (name,),
            ) as cur:
                row = await cur.fetchone()
            return _row_to_scene(row) if row else None  # type: ignore[arg-type]

    async def archive_scene(self, scene_id: str) -> None:
        """Archive a scene by ID."""
        async with self._db() as conn:
            await conn.execute(
                "UPDATE scenes SET status = 'archived' WHERE id = ?", (scene_id,)
            )
            await conn.commit()


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _default_windows(project_path: str, profile: SceneProfile) -> list[SceneWindow]:
    """Generate a default window set for a project + profile combination."""
    windows: list[SceneWindow] = [
        SceneWindow(app="terminal", target=project_path, role="main"),
    ]
    if profile in (SceneProfile.CODING, SceneProfile.REVIEW, SceneProfile.INCIDENT):
        windows.append(SceneWindow(app="editor", target=project_path, role="main"))
    if profile == SceneProfile.RESEARCH:
        windows.append(
            SceneWindow(app="browser", target=f"file://{project_path}/README.md",
                        role="reference")
        )
    return windows


# ---------------------------------------------------------------------------
# SceneLauncher (ACTIVE_CONTROLLER only)
# ---------------------------------------------------------------------------


class SceneLauncher:
    """
    Opens windows described in a Scene on the current desktop.

    Only called in ACTIVE_CONTROLLER mode with explicit human approval.
    Each launch attempt is best-effort: failures are collected and returned,
    not raised, so partial launches are always recorded.
    """

    def launch(self, scene: Scene) -> list[str]:
        """
        Launch all windows in the scene.

        Returns a list of error strings (empty list = all succeeded).
        """
        errors: list[str] = []
        for win in scene.windows:
            err = self._open(win, scene.project_path)
            if err:
                errors.append(err)
        return errors

    def _open(self, win: SceneWindow, project_path: str) -> str | None:
        """
        Open a single window. Returns an error string or None on success.
        """
        if win.app == "terminal":
            return self._open_terminal(win.target or project_path)
        if win.app == "editor":
            return self._open_editor(win.target or project_path)
        if win.app == "browser":
            return self._open_browser(win.target)
        return f"unknown app type: {win.app!r}"

    def _open_terminal(self, cwd: str) -> str | None:
        for cmd in ["terminator", "konsole", "x-terminal-emulator", "xterm"]:
            if shutil.which(cmd):
                if cmd == "terminator":
                    args = [cmd, "--working-directory", cwd]
                elif cmd == "konsole":
                    args = [cmd, "--workdir", cwd]
                else:
                    args = [cmd]
                try:
                    subprocess.Popen(args, cwd=cwd)  # noqa: S603
                    return None
                except OSError as exc:
                    return f"terminal launch failed: {exc}"
        return "no supported terminal found (terminator, konsole, x-terminal-emulator, xterm)"

    def _open_editor(self, path: str) -> str | None:
        resolved = Path(path).expanduser().resolve()
        if not resolved.exists():
            return f"editor path does not exist: {path!r}"
        for cmd in ["code", "kate", "gedit"]:
            if shutil.which(cmd):
                try:
                    subprocess.Popen([cmd, str(resolved)])  # noqa: S603
                    return None
                except OSError as exc:
                    return f"editor launch failed: {exc}"
        return "no supported editor found (code, kate, gedit)"

    def _open_browser(self, url: str) -> str | None:
        allowed_schemes = ("http://", "https://", "file://")
        if not any(url.startswith(s) for s in allowed_schemes):
            return f"browser URL must start with http://, https://, or file://: {url!r}"
        if shutil.which("xdg-open"):
            try:
                subprocess.Popen(["xdg-open", url])  # noqa: S603
                return None
            except OSError as exc:
                return f"browser launch failed: {exc}"
        return "xdg-open not found"
