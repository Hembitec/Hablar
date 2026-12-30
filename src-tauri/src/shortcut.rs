//! The global dictation shortcut, plus Escape to cancel while dictating.
//!
//! A shortcut is an accelerator the global-shortcut plugin understands
//! ("Alt+Space"), or a `Key` used alone (right ⌘, right ⌥, right ⌃, fn),
//! which only a listener of its own can follow: an event tap on macOS
//! (`modifier_key`), a low-level keyboard hook on Windows
//! (`modifier_key_windows`).

use crate::dictation::{Dictation, Event, Problem, StatusState};
use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

const CANCEL: &str = "Escape";

/// Whether each accelerator is currently down, so duplicate release events
/// from the OS are ignored without swallowing a second, genuine press.
static EDGES: OnceLock<Mutex<HashMap<String, bool>>> = OnceLock::new();

fn edges() -> &'static Mutex<HashMap<String, bool>> {
    EDGES.get_or_init(|| Mutex::new(HashMap::new()))
}

/// What an event from the OS means, given whether the key was down. Every
/// press is forwarded: a second press finishes a hands-free recording even if
/// the platform never delivers its release.
fn edge_event(state: ShortcutState, was_down: bool) -> (bool, Option<Event>) {
    match state {
        ShortcutState::Pressed => (true, Some(Event::Press)),
        ShortcutState::Released => (false, was_down.then_some(Event::Release)),
    }
}

fn forward(app: &AppHandle, accelerator: &str, state: ShortcutState) {
    let event = {
        let mut down = edges().lock().unwrap_or_else(|e| e.into_inner());
        let was_down = down.get(accelerator).copied().unwrap_or(false);
        let (is_down, event) = edge_event(state, was_down);
        if is_down {
            down.insert(accelerator.to_string(), true);
        } else {
            down.remove(accelerator);
        }
        event
    };
    if let Some(event) = event {
        app.state::<Dictation>().send(event);
    }
}

/// A key used alone as the shortcut, stored under a name the accelerator
/// syntax never produces.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Key {
    Fn,
    RightCommand,
    RightOption,
    RightControl,
    /// Windows: the right Shift key.
    RightShift,
    /// Windows: Caps Lock.
    CapsLock,
}

impl Key {
    const ALL: [Key; 6] = [
        Key::Fn,
        Key::RightCommand,
        Key::RightOption,
        Key::RightControl,
        Key::RightShift,
        Key::CapsLock,
    ];

    /// The key a shortcut setting names, if it names one.
    pub fn from_setting(setting: &str) -> Option<Key> {
        Self::ALL.into_iter().find(|key| key.setting() == setting)
    }

    pub fn setting(self) -> &'static str {
        match self {
            Key::Fn => "Fn",
            Key::RightCommand => "RightCommand",
            Key::RightOption => "RightOption",
            Key::RightControl => "RightControl",
            Key::RightShift => "RightShift",
            Key::CapsLock => "CapsLock",
        }
    }
}

/// Registers `accelerator` (e.g. "Alt+Space", or a `Key`'s name) as the
/// dictation shortcut.
pub fn register(app: &AppHandle, accelerator: &str) -> Result<(), String> {
    if let Some(key) = Key::from_setting(accelerator) {
        return register_key(app, key);
    }
    let key = accelerator.to_string();
    app.global_shortcut()
        .on_shortcut(accelerator, move |app, _, event| {
            forward(app, &key, event.state);
        })
        .map_err(|e| e.to_string())
}

/// A key alone can't fail to register: without the Accessibility permission
/// the window says so, and the key works as soon as it is granted.
#[cfg(target_os = "macos")]
fn register_key(app: &AppHandle, key: Key) -> Result<(), String> {
    match key {
        Key::Fn | Key::RightCommand | Key::RightOption | Key::RightControl => {
            crate::modifier_key::start(app, key);
            Ok(())
        }
        Key::RightShift | Key::CapsLock => Err(format!(
            "{} alone can only be the shortcut on Windows",
            key.setting()
        )),
    }
}

/// Windows: a low-level keyboard hook follows the key, no permission needed.
#[cfg(target_os = "windows")]
fn register_key(app: &AppHandle, key: Key) -> Result<(), String> {
    match key {
        Key::RightOption | Key::RightControl | Key::RightShift | Key::CapsLock => {
            crate::modifier_key_windows::start(app, key)
        }
        Key::Fn | Key::RightCommand => Err(format!(
            "{} alone can only be the shortcut on macOS",
            key.setting()
        )),
    }
}

/// Elsewhere a modifier can't be followed alone, and fn never reaches the
/// system.
#[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
fn register_key(_app: &AppHandle, key: Key) -> Result<(), String> {
    Err(format!(
        "{} alone can only be the shortcut on macOS",
        key.setting()
    ))
}

pub fn unregister(app: &AppHandle, accelerator: &str) {
    if Key::from_setting(accelerator).is_some() {
        #[cfg(target_os = "macos")]
        crate::modifier_key::stop();
        #[cfg(target_os = "windows")]
        crate::modifier_key_windows::stop();
        return;
    }
    if let Err(e) = app.global_shortcut().unregister(accelerator) {
        log::debug!("Could not unregister {accelerator}: {e}");
    }
    edges()
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .remove(accelerator);
}

pub fn is_registered(app: &AppHandle, accelerator: &str) -> bool {
    match Key::from_setting(accelerator) {
        Some(key) => key_running(key),
        None => app.global_shortcut().is_registered(accelerator),
    }
}

#[cfg(target_os = "macos")]
fn key_running(key: Key) -> bool {
    crate::modifier_key::is_running(key)
}

#[cfg(target_os = "windows")]
fn key_running(key: Key) -> bool {
    crate::modifier_key_windows::is_running(key)
}

#[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
fn key_running(_key: Key) -> bool {
    false
}

/// Swaps the dictation shortcut. If the new one can't be registered (taken by
/// another app, or invalid), the old one is put back.
pub fn replace(app: &AppHandle, old: &str, new: &str) -> Result<(), String> {
    if old == new {
        return Ok(());
    }
    if new.eq_ignore_ascii_case(CANCEL) {
        return Err("Escape is reserved for cancelling".to_string());
    }
    unregister(app, old);
    register(app, new).inspect_err(|_| {
        let _ = register(app, old);
    })
}

/// Shows that the dictation shortcut doesn't work, until it does. Only the
/// macOS single-key listener needs it so far.
#[cfg_attr(not(target_os = "macos"), allow(dead_code))]
pub fn report_problem(app: &AppHandle, shortcut: &str, detail: String) {
    let state = app.state::<StatusState>();
    let mut status = state.0.lock().unwrap_or_else(|e| e.into_inner());
    status.problem = Some(Problem::Shortcut {
        shortcut: shortcut.to_string(),
        detail,
    });
    let _ = app.emit_to("main", "hablar://status", status.clone());
}

/// The shortcut works now: its problem is out of date.
pub fn clear_problem(app: &AppHandle) {
    let state = app.state::<StatusState>();
    let mut status = state.0.lock().unwrap_or_else(|e| e.into_inner());
    if matches!(status.problem, Some(Problem::Shortcut { .. })) {
        status.problem = None;
        let _ = app.emit_to("main", "hablar://status", status.clone());
    }
}

/// Escape cancels only while a dictation is under way; the rest of the time
/// it belongs to the other apps.
pub fn set_cancel_active(app: &AppHandle, active: bool) {
    let shortcuts = app.global_shortcut();
    if active {
        if shortcuts.is_registered(CANCEL) {
            return;
        }
        let registered = shortcuts.on_shortcut(CANCEL, |app, _, event| {
            if event.state == ShortcutState::Pressed {
                app.state::<Dictation>().send(Event::Escape);
            }
        });
        if let Err(e) = registered {
            log::warn!("Escape could not be registered to cancel: {e}");
        }
    } else {
        unregister(app, CANCEL);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keys_alone_have_reserved_names() {
        for key in Key::ALL {
            assert_eq!(Key::from_setting(key.setting()), Some(key));
        }
        assert_eq!(Key::from_setting("Fn"), Some(Key::Fn));
        assert_eq!(Key::from_setting("Alt+Space"), None);
        assert_eq!(Key::from_setting("fn"), None);
    }

    #[test]
    fn releases_are_deduplicated_but_every_press_gets_through() {
        let (down, event) = edge_event(ShortcutState::Pressed, false);
        assert!(down && matches!(event, Some(Event::Press)));
        // A second press without a release still gets through: it finishes the
        // dictation when the OS drops or delays the release event.
        let (down, event) = edge_event(ShortcutState::Pressed, true);
        assert!(down && matches!(event, Some(Event::Press)));
        let (down, event) = edge_event(ShortcutState::Released, true);
        assert!(!down && matches!(event, Some(Event::Release)));
        // A duplicate release is ignored, as is a release with no press.
        let (down, event) = edge_event(ShortcutState::Released, false);
        assert!(!down && event.is_none());
    }
}
