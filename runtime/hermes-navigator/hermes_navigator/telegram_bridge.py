# Ref: jgwill/Miadi#265
"""
Telegram Bridge — R6b of Hermes Navigator.

Same-host, single-user interface for walking context (09-telegram-bridge.spec.md).

Phase 1 scope:
  /resume <name>    — rehydrate a named session and return continuation summary
  /sessions         — list active sessions
  /context          — return latest context snapshot summary
  /proposals        — list pending proposed actions
  /reject <id>      — reject a pending proposed action

Safety constraints (v1):
  - User allowlist: only Telegram user IDs in config.telegram_allowlist may use the bridge.
  - Token: HERMES_TELEGRAM_TOKEN environment variable; never stored in repo config.
  - Remote approval (/approve) is DISABLED by default (telegram_remote_approval: false).
    Enabling it requires setting config.telegram_remote_approval = true explicitly.
  - Proposal execution: not available through the Telegram bridge in Phase 1.

Installation:
  pip install 'hermes-navigator[telegram]'   # adds python-telegram-bot dependency

Usage (start via daemon or direct):
  python -m hermes_navigator.telegram_bridge

This module raises ImportError with a clear message if python-telegram-bot is not installed,
so that the base package does not require the heavy Telegram dependency.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

# Guard: telegram dependency is optional
try:
    from telegram import Update
    from telegram.ext import ApplicationBuilder, CommandHandler, ContextTypes
    _TELEGRAM_AVAILABLE = True
except ImportError:
    _TELEGRAM_AVAILABLE = False


def _require_telegram() -> None:
    if not _TELEGRAM_AVAILABLE:
        raise ImportError(
            "python-telegram-bot is required for the Telegram bridge.\n"
            "Install it with:  pip install 'hermes-navigator[telegram]'"
        )


# ---------------------------------------------------------------------------
# Allowlist guard
# ---------------------------------------------------------------------------


def _is_allowed(user_id: int, allowlist: list[str]) -> bool:
    """Return True if user_id is in the configured allowlist."""
    if not allowlist:
        return False  # Empty allowlist = deny all (safe default)
    return str(user_id) in allowlist


# ---------------------------------------------------------------------------
# Command handlers
# ---------------------------------------------------------------------------


class TelegramBridge:
    """
    Hermes Navigator Telegram interface — same-host, single-user, allowlisted.

    All handlers share the same NavigatorConfig and talk to the local daemon
    socket (or call the store/engine directly if the daemon is not running).
    """

    def __init__(self, config_dir: Path | None = None) -> None:
        _require_telegram()
        from hermes_navigator.config import load_config
        self._config = load_config(config_dir)
        self._allowlist = self._config.telegram_allowlist
        self._remote_approval = self._config.telegram_remote_approval

    def _allowed(self, update: "Update") -> bool:
        user = update.effective_user
        if user is None:
            return False
        return _is_allowed(user.id, self._allowlist)

    async def _deny(self, update: "Update", context: "ContextTypes.DEFAULT_TYPE") -> None:
        if update.message:
            await update.message.reply_text("⛔ Not authorized.")

    # ------------------------------------------------------------------
    # /start
    # ------------------------------------------------------------------

    async def cmd_start(self, update: "Update", context: "ContextTypes.DEFAULT_TYPE") -> None:
        if not self._allowed(update):
            await self._deny(update, context)
            return
        text = (
            "🧭 *Hermes Navigator* — same-host walking bridge\n\n"
            "Commands:\n"
            "/sessions — list active sessions\n"
            "/resume \\<name\\> — rehydrate a session\n"
            "/context — latest environment snapshot\n"
            "/proposals — list pending proposals\n"
            "/reject \\<id\\> — reject a pending proposal\n"
        )
        if update.message:
            await update.message.reply_text(text, parse_mode="MarkdownV2")

    # ------------------------------------------------------------------
    # /sessions
    # ------------------------------------------------------------------

    async def cmd_sessions(self, update: "Update", context: "ContextTypes.DEFAULT_TYPE") -> None:
        if not self._allowed(update):
            await self._deny(update, context)
            return
        import asyncio
        from hermes_navigator.session_store import SessionStore

        store = SessionStore(self._config.session_db_path)
        sessions = asyncio.get_event_loop().run_until_complete(store.list_sessions())
        if not sessions:
            text = "No active sessions."
        else:
            lines = ["Active sessions:"]
            for s in sessions:
                lines.append(f"  • {s.name} (last: {s.last_active[:16]})")
            text = "\n".join(lines)
        if update.message:
            await update.message.reply_text(text)

    # ------------------------------------------------------------------
    # /resume <name>
    # ------------------------------------------------------------------

    async def cmd_resume(self, update: "Update", context: "ContextTypes.DEFAULT_TYPE") -> None:
        if not self._allowed(update):
            await self._deny(update, context)
            return
        if not context.args:
            if update.message:
                await update.message.reply_text("Usage: /resume <session-name>")
            return

        name = context.args[0]
        import asyncio
        from hermes_navigator.session_store import SessionStore

        store = SessionStore(self._config.session_db_path)
        session = asyncio.get_event_loop().run_until_complete(
            store.resume_session(name, channel="telegram")
        )
        if session is None:
            if update.message:
                await update.message.reply_text(f"Session not found: {name!r}")
            return

        lines = [
            f"✅ Resumed: {session.name}",
            f"Last active: {session.last_active[:16]}",
            f"Channels: {' → '.join(session.channel_history[-3:])}",
        ]
        if session.continuation:
            import json
            lines.append(f"Continuation: {json.dumps(session.continuation, indent=2)[:400]}")
        if update.message:
            await update.message.reply_text("\n".join(lines))

    # ------------------------------------------------------------------
    # /context
    # ------------------------------------------------------------------

    async def cmd_context(self, update: "Update", context: "ContextTypes.DEFAULT_TYPE") -> None:
        if not self._allowed(update):
            await self._deny(update, context)
            return
        from hermes_navigator.universe_detector import UniverseDetector
        from hermes_navigator.context_engine import ContextEngine

        detector = UniverseDetector(self._config.universes_config_path)
        engine = ContextEngine(detector, self._config.context_log_path.parent)
        snapshot = engine.get_context()

        if not snapshot.terminals:
            text = "No context available. Run `hnavig daemon` to collect context."
        else:
            lines = [f"Context — {snapshot.timestamp[:16]}"]
            for u, count in snapshot.universe_summary.items():
                lines.append(f"  {u}: {count} terminal(s)")
            text = "\n".join(lines)

        if update.message:
            await update.message.reply_text(text)

    # ------------------------------------------------------------------
    # /proposals
    # ------------------------------------------------------------------

    async def cmd_proposals(self, update: "Update", context: "ContextTypes.DEFAULT_TYPE") -> None:
        if not self._allowed(update):
            await self._deny(update, context)
            return
        import asyncio
        from hermes_navigator.approval_queue import ApprovalQueue

        queue = ApprovalQueue(self._config.session_db_path)
        pending = asyncio.get_event_loop().run_until_complete(queue.list_pending())
        if not pending:
            text = "No pending proposals."
        else:
            lines = ["Pending proposals:"]
            for a in pending:
                cmd_preview = a.command[:60] + ("…" if len(a.command) > 60 else "")
                lines.append(
                    f"  [{a.id[:8]}] {a.action_type} → {a.target_universe}\n"
                    f"    cmd: {cmd_preview}"
                )
            text = "\n".join(lines)
        if update.message:
            await update.message.reply_text(text)

    # ------------------------------------------------------------------
    # /reject <id>
    # ------------------------------------------------------------------

    async def cmd_reject(self, update: "Update", context: "ContextTypes.DEFAULT_TYPE") -> None:
        if not self._allowed(update):
            await self._deny(update, context)
            return
        if not context.args:
            if update.message:
                await update.message.reply_text("Usage: /reject <action-id> [reason]")
            return

        action_id = context.args[0]
        reason = " ".join(context.args[1:]) if len(context.args) > 1 else "rejected via Telegram"
        import asyncio
        from hermes_navigator.approval_queue import ApprovalQueue

        queue = ApprovalQueue(self._config.session_db_path)
        asyncio.get_event_loop().run_until_complete(queue.reject(action_id, reason=reason))
        if update.message:
            await update.message.reply_text(f"Rejected: {action_id[:8]}")

    # ------------------------------------------------------------------
    # Start
    # ------------------------------------------------------------------

    def start(self) -> None:
        """
        Start the Telegram bot polling loop.

        Token is read from the HERMES_TELEGRAM_TOKEN environment variable.
        Never store the token in ~/.hermes/config.yml or in the repository.
        """
        _require_telegram()
        token = os.environ.get("HERMES_TELEGRAM_TOKEN", "").strip()
        if not token:
            print(
                "HERMES_TELEGRAM_TOKEN environment variable is not set.\n"
                "Export it before starting the Telegram bridge:\n"
                "  export HERMES_TELEGRAM_TOKEN=<your-bot-token>",
                file=sys.stderr,
            )
            raise SystemExit(1)

        if not self._allowlist:
            print(
                "Warning: telegram.allowlist is empty — all users will be denied.\n"
                "Add allowed Telegram user IDs to ~/.hermes/config.yml under\n"
                "  telegram:\n"
                "    allowlist: [\"<your-user-id>\"]\n",
                file=sys.stderr,
            )

        app = ApplicationBuilder().token(token).build()
        app.add_handler(CommandHandler("start", self.cmd_start))
        app.add_handler(CommandHandler("sessions", self.cmd_sessions))
        app.add_handler(CommandHandler("resume", self.cmd_resume))
        app.add_handler(CommandHandler("context", self.cmd_context))
        app.add_handler(CommandHandler("proposals", self.cmd_proposals))
        app.add_handler(CommandHandler("reject", self.cmd_reject))

        print("[hermes-navigator] Telegram bridge started (polling).")
        if not self._remote_approval:
            print("[hermes-navigator] Remote approval is DISABLED. Use `hnavig` CLI to approve actions.")
        app.run_polling()


def main() -> None:
    """CLI entrypoint: start the Telegram bridge."""
    bridge = TelegramBridge()
    bridge.start()


if __name__ == "__main__":
    main()
