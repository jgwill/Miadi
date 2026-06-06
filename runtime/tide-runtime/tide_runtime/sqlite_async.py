# Ref: jgwill/Miadi#337
"""Small sqlite3-backed async facade used by Navigator stores.

The public store APIs are async, but their operations are short local SQLite
transactions. This facade avoids a worker-thread dependency while preserving the
subset of the aiosqlite API used by the package.
"""

from __future__ import annotations

import sqlite3
from pathlib import Path
from types import TracebackType
from typing import Any, Generator, Iterable

Row = sqlite3.Row


class Cursor:
    def __init__(self, cursor: sqlite3.Cursor) -> None:
        self._cursor = cursor

    def __await__(self) -> Generator[Any, None, "Cursor"]:
        async def _ready() -> "Cursor":
            return self

        return _ready().__await__()

    async def __aenter__(self) -> "Cursor":
        return self

    async def __aexit__(
        self,
        exc_type: type[BaseException] | None,
        exc_value: BaseException | None,
        traceback: TracebackType | None,
    ) -> None:
        self._cursor.close()

    async def fetchone(self) -> Row | None:
        return self._cursor.fetchone()

    async def fetchall(self) -> list[Row]:
        return self._cursor.fetchall()


class Connection:
    def __init__(self, database: str | Path) -> None:
        self._conn = sqlite3.connect(str(database))

    async def __aenter__(self) -> "Connection":
        return self

    async def __aexit__(
        self,
        exc_type: type[BaseException] | None,
        exc_value: BaseException | None,
        traceback: TracebackType | None,
    ) -> None:
        self._conn.close()

    @property
    def row_factory(self) -> type[Row] | None:
        return self._conn.row_factory

    @row_factory.setter
    def row_factory(self, value: type[Row] | None) -> None:
        self._conn.row_factory = value

    async def executescript(self, sql_script: str) -> Cursor:
        return Cursor(self._conn.executescript(sql_script))

    def execute(
        self,
        sql: str,
        parameters: Iterable[Any] | None = None,
    ) -> Cursor:
        return Cursor(self._conn.execute(sql, tuple(parameters or ())))

    async def commit(self) -> None:
        self._conn.commit()


def connect(database: str | Path) -> Connection:
    return Connection(database)
