// Ref: jgwill/Miadi#265
//! Hermes Navigator — Zellij WASM plugin (R11)
//!
//! This plugin acts as an ambient sidecar to the Hermes Navigator Python daemon.
//! It subscribes to Zellij's native pane/tab/session events, serialises them,
//! and forwards them to the daemon via the host-side `hnavig-zellij-ingest`
//! script (called through Zellij's `run_command` API — the WASM-safe write path).
//!
//! # WASM sandbox constraints
//!
//! Plugins run as `wasm32-wasi` guests. The key constraint is:
//! - Direct file writes via `open()` are unreliable across platforms
//! - Unix domain socket connections from WASM are not available in Zellij's WASI
//! - `run_command` is the stable host-process escape hatch; it runs as the login user
//!
//! # IPC flow
//!
//! ```text
//! update(PaneUpdate | TabUpdate | SessionUpdate)
//!   -> emit_event(HermesEvent)
//!     -> serde_json::to_string
//!       -> run_command(["hnavig-zellij-ingest", "<json>"], ...)
//!         -> host writes ~/.hermes/zellij-events.ndjson
//!           -> zellij_bridge.py tails the file
//!             -> ContextEngine.ingest_external_match(source="zellij", ...)
//! ```
//!
//! # Status bar rendering
//!
//! The plugin renders a one-line status bar inside a `size=2 borderless=true`
//! plugin pane at the bottom of the layout. It reads the compact snapshot file
//! `~/.hermes/context-snapshot.json` (requires `FullHdAccess` permission) and
//! displays:
//!
//! ```text
//! ◉ miadi  14 panes  observer  2 pending
//! ```
//!
//! Degraded states (no permission, no snapshot, no universe resolved) render
//! clearly rather than silently showing stale state.

mod events;

use std::collections::BTreeMap;
use std::path::PathBuf;

use serde::Deserialize;
use zellij_tile::prelude::*;

use crate::events::HermesEvent;

// ---------------------------------------------------------------------------
// Compact snapshot model (read from ~/.hermes/context-snapshot.json)
// ---------------------------------------------------------------------------

/// Minimal subset of the Hermes daemon's compact UI snapshot.
///
/// Written by the daemon to `~/.hermes/context-snapshot.json`.
/// The plugin reads this file on each `Timer` tick (Phase 3) or on every
/// pane/tab/session event (Phase 1 fallback: read inline).
#[derive(Deserialize, Default, Clone, Debug)]
struct ContextSnapshotSummary {
    #[serde(default)]
    pub contract_version: String,
    #[serde(default)]
    pub generated_at: String,
    #[serde(default)]
    pub mode: String,
    #[serde(default)]
    pub active_universe: Option<UniverseBadge>,
    #[serde(default)]
    pub pending_proposals: usize,
    #[serde(default)]
    pub universe_counts: BTreeMap<String, usize>,
}

#[derive(Deserialize, Default, Clone, Debug)]
struct UniverseBadge {
    pub id: String,
    pub label: String,
    #[serde(default)]
    pub direction: Option<String>,
    #[serde(default)]
    pub color: Option<String>,
}

// ---------------------------------------------------------------------------
// EventSink — hides the Phase 1 (run_command) vs Phase 2 (socket) transport
// ---------------------------------------------------------------------------

/// Abstraction over the IPC write path.
///
/// Phase 1: calls `run_command ["hnavig-zellij-ingest", "<json>"]`.
/// Phase 2 (deferred): connect to `~/.hermes/zellij-events.sock`.
trait EventSink {
    fn emit(&mut self, line: &str);
}

/// Phase 1 event sink: emit events via `run_command` → shell script.
struct RunCommandSink {
    script_name: String,
}

impl RunCommandSink {
    fn new(script_name: impl Into<String>) -> Self {
        Self {
            script_name: script_name.into(),
        }
    }
}

impl EventSink for RunCommandSink {
    fn emit(&mut self, line: &str) {
        // run_command spawns the command as the host (login) user process.
        // The JSON line is passed as argv[1] and the script appends it to
        // ~/.hermes/zellij-events.ndjson.
        //
        // Signature (zellij-tile 0.14):
        //   run_command(cmd: &[&str], env: BTreeMap<String,String>,
        //               cwd: PathBuf, context: BTreeMap<String,String>)
        //
        // RunCommandResult comes back as an Event::RunCommandResult; we ignore
        // it in Phase 1 (fire-and-forget is acceptable for append-only log).
        run_command(
            &[self.script_name.as_str(), line],
            BTreeMap::new(),
            PathBuf::from("/"),
            BTreeMap::new(),
        );
    }
}

// ---------------------------------------------------------------------------
// Plugin state
// ---------------------------------------------------------------------------

/// Main plugin struct.  Zellij creates one instance per plugin pane.
#[derive(Default)]
struct HermesNavPlugin {
    /// True once `PermissionRequestResult` reports all grants.
    permissions_granted: bool,
    /// Most-recently seen Zellij session name.
    session_name: Option<String>,
    /// Most-recently seen active tab name.
    active_tab_name: Option<String>,
    /// Most-recently seen tab position (0-indexed).
    active_tab_position: Option<usize>,
    /// Most-recently seen active pane summary (id, cwd, title, command).
    active_pane: Option<ActivePaneSummary>,
    /// Total pane count in the active tab (used for status rendering).
    pane_count: usize,
    /// Total tab count (used for status rendering).
    tab_count: usize,
    /// Cached daemon snapshot for status rendering (Phase 3).
    snapshot: Option<ContextSnapshotSummary>,
    /// Path to the daemon's compact snapshot file.
    snapshot_path: String,
    /// The event sink (Phase 1 = RunCommandSink).
    sink: Option<Box<dyn EventSink>>,
}

/// Minimal summary of the focused pane (extracted from PaneUpdate).
#[derive(Default, Clone, Debug)]
struct ActivePaneSummary {
    pub pane_id: String,
    pub title: String,
    pub cwd: Option<String>,
    pub command: Vec<String>,
    pub is_floating: bool,
}

// ---------------------------------------------------------------------------
// ZellijPlugin impl
// ---------------------------------------------------------------------------

impl ZellijPlugin for HermesNavPlugin {
    fn load(&mut self, config: BTreeMap<String, String>) {
        // Prevent the plugin pane from capturing keyboard input when used as
        // a status bar.
        set_selectable(false);

        // Resolve configuration keys (set in KDL layout).
        let script = config
            .get("ingest_script")
            .cloned()
            .unwrap_or_else(|| "hnavig-zellij-ingest".to_owned());

        self.snapshot_path = config
            .get("snapshot_path")
            .cloned()
            .unwrap_or_else(|| {
                // Fallback: expand HOME manually since WASM env may be restricted.
                let home = std::env::var("HOME").unwrap_or_else(|_| "/root".to_owned());
                format!("{}/.hermes/context-snapshot.json", home)
            });

        // Initialise the Phase 1 event sink.
        self.sink = Some(Box::new(RunCommandSink::new(script)));

        // Request permissions needed for Phase 1.
        // Zellij will surface a one-time user confirmation prompt.
        request_permission(&[
            PermissionType::RunCommands,      // needed by RunCommandSink
            PermissionType::ReadApplicationState, // needed for PaneUpdate cwd
            PermissionType::FullHdAccess,     // needed to read snapshot file
        ]);

        // Subscribe to the events we actually use.
        // Do NOT over-subscribe — unnecessary events slow the render loop.
        subscribe(&[
            EventType::PaneUpdate,
            EventType::TabUpdate,
            EventType::SessionUpdate,
            EventType::PermissionRequestResult,
            EventType::RunCommandResult,
        ]);
    }

    fn update(&mut self, event: Event) -> bool {
        match event {
            Event::PermissionRequestResult(result) => {
                self.permissions_granted =
                    result == PermissionStatus::Granted;
                true // request re-render
            }

            Event::SessionUpdate(sessions, _resurrectable) => {
                // Find the current session (the one this plugin is running in).
                // SessionInfo carries session name and connected client count.
                for session_info in &sessions {
                    if session_info.is_current_session {
                        self.session_name = Some(session_info.name.clone());
                    }
                }
                self.emit_event_if_ready();
                true
            }

            Event::TabUpdate(tabs) => {
                self.tab_count = tabs.len();
                for tab in &tabs {
                    if tab.active {
                        self.active_tab_name = tab.name.clone().into();
                        self.active_tab_position = Some(tab.position);
                        self.pane_count = tab.panes_to_hide + tab.other_focused_clients + 1;
                    }
                }
                self.emit_event_if_ready();
                true
            }

            Event::PaneUpdate(pane_manifest) => {
                // Walk the panes across all tabs to find the focused one.
                let mut found: Option<ActivePaneSummary> = None;
                let mut total_count = 0_usize;

                for (_tab_pos, panes) in &pane_manifest.panes {
                    for pane_info in panes {
                        total_count += 1;
                        if pane_info.is_focused && !pane_info.is_plugin {
                            found = Some(ActivePaneSummary {
                                pane_id: format!(
                                    "{}:{}",
                                    if pane_info.is_floating { "floating" } else { "terminal" },
                                    pane_info.id
                                ),
                                title: pane_info.title.clone(),
                                cwd: if pane_info.pane_content_filepath.is_empty() {
                                    None
                                } else {
                                    Some(pane_info.pane_content_filepath.clone())
                                },
                                command: pane_info.terminal_command.clone()
                                    .map(|c| vec![c])
                                    .unwrap_or_default(),
                                is_floating: pane_info.is_floating,
                            });
                        }
                    }
                }

                if found.is_some() {
                    self.active_pane = found;
                }
                if total_count > 0 {
                    self.pane_count = total_count;
                }

                self.emit_event_if_ready();
                true
            }

            Event::RunCommandResult(exit_code, _stdout, stderr, _context) => {
                // Phase 1: fire-and-forget. Log failures for debugging only.
                if let Some(code) = exit_code {
                    if code != 0 {
                        let msg = String::from_utf8_lossy(&stderr);
                        eprintln!(
                            "hermes-nav-plugin: hnavig-zellij-ingest exited {}: {}",
                            code,
                            msg.trim()
                        );
                    }
                }
                false // no re-render needed
            }

            _ => false,
        }
    }

    fn render(&mut self, _rows: usize, _cols: usize) {
        // Clear to start of line; print status.
        print!("\x1b[2K");

        if !self.permissions_granted {
            print!("\x1b[33mhermes: permission needed\x1b[0m");
            return;
        }

        // Attempt to read the compact snapshot (Phase 3 will cache this).
        // For Phase 1 we do a best-effort inline read on every render.
        let snapshot = self.snapshot.clone().unwrap_or_else(|| {
            self.try_read_snapshot()
        });

        let universe_label = snapshot
            .active_universe
            .as_ref()
            .map(|u| u.label.as_str())
            .unwrap_or("unknown");

        let mode_label = if snapshot.mode.is_empty() {
            "waiting"
        } else {
            &snapshot.mode
        };

        let pending = snapshot.pending_proposals;
        let pane_count = self.pane_count;

        if snapshot.mode.is_empty() && snapshot.active_universe.is_none() {
            // Daemon not yet running or snapshot not written.
            print!(
                "\x1b[2m◉\x1b[0m hermes: waiting for daemon  (zellij events live)",
            );
        } else {
            print!(
                "\x1b[1m◉ {}\x1b[0m  {} panes  {}  {} pending",
                universe_label, pane_count, mode_label, pending,
            );
        }
    }
}

// ---------------------------------------------------------------------------
// Helper methods
// ---------------------------------------------------------------------------

impl HermesNavPlugin {
    /// Serialise current state as a `HermesEvent` and push it to the sink.
    fn emit_event_if_ready(&mut self) {
        let sink = match self.sink.as_mut() {
            Some(s) => s,
            None => return,
        };

        if !self.permissions_granted {
            return;
        }

        let event = HermesEvent::from_plugin_state(
            &self.session_name,
            &self.active_tab_name,
            self.active_tab_position,
            self.active_pane.as_ref(),
            self.pane_count,
            self.tab_count,
        );

        match serde_json::to_string(&event) {
            Ok(line) => sink.emit(&line),
            Err(e) => eprintln!("hermes-nav-plugin: serialise error: {}", e),
        }
    }

    /// Attempt to read the compact daemon snapshot for status rendering.
    ///
    /// Returns a default (empty) snapshot if the file is absent or unreadable.
    /// Phase 3 will replace this with a cached, mtime-guarded read.
    fn try_read_snapshot(&self) -> ContextSnapshotSummary {
        match std::fs::read_to_string(&self.snapshot_path) {
            Ok(contents) => serde_json::from_str(&contents).unwrap_or_default(),
            Err(_) => ContextSnapshotSummary::default(),
        }
    }
}

// ---------------------------------------------------------------------------
// Plugin registration
// ---------------------------------------------------------------------------

register_plugin!(HermesNavPlugin);
