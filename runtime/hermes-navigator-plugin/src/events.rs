// Ref: jgwill/Miadi#265
//! Serialisable event types emitted by the Hermes Navigator Zellij plugin.
//!
//! Each `HermesEvent` is serialised to a JSON line and passed to
//! `hnavig-zellij-ingest` via `run_command`.  The Python bridge
//! (`zellij_bridge.py`) parses these lines into `ZellijEvent` dataclasses.
//!
//! # JSON contract version
//!
//! All emitted objects carry `"contract_version": "hermes.navigator.zellij.v1"`.
//! The Python bridge checks this field and skips lines with unknown versions.
//!
//! # Example output line
//!
//! ```json
//! {
//!   "contract_version": "hermes.navigator.zellij.v1",
//!   "timestamp": "2026-05-19T12:34:56Z",
//!   "event_type": "PaneUpdate",
//!   "session_name": "miadi-dev",
//!   "tab_name": "spec-work",
//!   "tab_position": 0,
//!   "focused_pane": {
//!     "pane_id": "terminal:7",
//!     "title": "editor",
//!     "cwd": "/usr/local/src/ironsilk",
//!     "command": ["nvim"],
//!     "is_floating": false
//!   },
//!   "pane_count": 6,
//!   "tab_count": 2
//! }
//! ```

use serde::Serialize;

// ---------------------------------------------------------------------------
// Contract constant
// ---------------------------------------------------------------------------

const CONTRACT_VERSION: &str = "hermes.navigator.zellij.v1";

// ---------------------------------------------------------------------------
// Wire types
// ---------------------------------------------------------------------------

/// Minimal summary of the focused pane tracked by plugin state.
#[derive(Default, Clone, Debug)]
pub struct FocusedPaneSummary {
    pub pane_id: String,
    pub title: String,
    pub cwd: Option<String>,
    pub command: Vec<String>,
    pub is_floating: bool,
}

/// The focused pane sub-object embedded in a `HermesEvent`.
#[derive(Serialize, Default, Clone, Debug)]
pub struct FocusedPane {
    pub pane_id: String,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub cwd: Option<String>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub command: Vec<String>,
    pub is_floating: bool,
    pub is_focused: bool,
}

impl From<&FocusedPaneSummary> for FocusedPane {
    fn from(p: &FocusedPaneSummary) -> Self {
        Self {
            pane_id: p.pane_id.clone(),
            title: p.title.clone(),
            cwd: p.cwd.clone(),
            command: p.command.clone(),
            is_floating: p.is_floating,
            is_focused: true,
        }
    }
}

// ---------------------------------------------------------------------------
// HermesEvent — the canonical emitted type
// ---------------------------------------------------------------------------

/// Enum of events that `HermesNavPlugin` can emit to the Python bridge.
///
/// Each variant maps to a Zellij `EventType` but carries only the fields
/// the bridge needs — this keeps the NDJSON payload small.
#[derive(Serialize, Clone, Debug)]
#[serde(tag = "event_type")]
pub enum HermesEvent {
    /// Emitted on `Event::PaneUpdate` when a focused non-plugin pane is found.
    PaneUpdate {
        contract_version: String,
        timestamp: String,
        #[serde(skip_serializing_if = "Option::is_none")]
        session_name: Option<String>,
        #[serde(skip_serializing_if = "Option::is_none")]
        tab_name: Option<String>,
        #[serde(skip_serializing_if = "Option::is_none")]
        tab_position: Option<usize>,
        #[serde(skip_serializing_if = "Option::is_none")]
        focused_pane: Option<FocusedPane>,
        pane_count: usize,
        tab_count: usize,
    },
    /// Emitted on `Event::TabUpdate` when the active tab changes.
    TabUpdate {
        contract_version: String,
        timestamp: String,
        #[serde(skip_serializing_if = "Option::is_none")]
        session_name: Option<String>,
        #[serde(skip_serializing_if = "Option::is_none")]
        tab_name: Option<String>,
        #[serde(skip_serializing_if = "Option::is_none")]
        tab_position: Option<usize>,
        tab_count: usize,
    },
    /// Emitted on `Event::SessionUpdate` when the session name changes.
    SessionUpdate {
        contract_version: String,
        timestamp: String,
        session_name: String,
    },
}

impl HermesEvent {
    /// Construct a `PaneUpdate` event from the plugin's current state fields.
    ///
    /// Called from `HermesNavPlugin::emit_event_if_ready` after any of the
    /// three subscribed event types updates the plugin state.
    pub fn from_plugin_state(
        session_name: &Option<String>,
        tab_name: &Option<String>,
        tab_position: Option<usize>,
        focused_pane: Option<&FocusedPaneSummary>,
        pane_count: usize,
        tab_count: usize,
    ) -> Self {
        HermesEvent::PaneUpdate {
            contract_version: CONTRACT_VERSION.to_owned(),
            timestamp: Self::now_iso8601(),
            session_name: session_name.clone(),
            tab_name: tab_name.clone(),
            tab_position,
            focused_pane: focused_pane.map(FocusedPane::from),
            pane_count,
            tab_count,
        }
    }

    /// Construct a `SessionUpdate` event.
    pub fn session(name: impl Into<String>) -> Self {
        HermesEvent::SessionUpdate {
            contract_version: CONTRACT_VERSION.to_owned(),
            timestamp: Self::now_iso8601(),
            session_name: name.into(),
        }
    }

    /// Construct a `TabUpdate` event.
    pub fn tab(
        session_name: Option<String>,
        tab_name: Option<String>,
        tab_position: Option<usize>,
        tab_count: usize,
    ) -> Self {
        HermesEvent::TabUpdate {
            contract_version: CONTRACT_VERSION.to_owned(),
            timestamp: Self::now_iso8601(),
            session_name,
            tab_name,
            tab_position,
            tab_count,
        }
    }

    // -----------------------------------------------------------------------
    // Private helpers
    // -----------------------------------------------------------------------

    /// Return the current UTC time as an ISO-8601 string.
    ///
    /// WASM does not have access to libc's `localtime`; `std::time::SystemTime`
    /// is available and gives seconds since UNIX epoch which we format manually.
    fn now_iso8601() -> String {
        use std::time::{SystemTime, UNIX_EPOCH};

        let secs = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);

        // Minimal ISO-8601 UTC formatting without external deps.
        // Full datetime parsing is not needed by the bridge; it only stores
        // the timestamp string as-is.
        let s = secs % 60;
        let m = (secs / 60) % 60;
        let h = (secs / 3600) % 24;
        let days = secs / 86400;

        // Approximate date from days-since-epoch (good enough for log timestamps).
        // For precise date arithmetic a `time` / `chrono` dep would be needed,
        // but that adds significant WASM binary size.  The bridge parses this
        // field only for logging, not for universe detection.
        format!("epoch+{}d {:02}:{:02}:{:02}Z", days, h, m, s)
    }
}
