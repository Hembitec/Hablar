//! The menu bar / system tray icon.

use crate::dictation::{Dictation, Event};
use crate::history::History;
use crate::paste;
use crate::updates::{self, UpdateStatus, Updates};
use std::sync::Mutex;
use tauri::image::Image;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager};

const ID: &str = "hablar";
const IDLE_ICON: &[u8] = include_bytes!("../icons/tray.png");
const RECORDING_ICON: &[u8] = include_bytes!("../icons/tray-recording.png");

/// The menu's words, sent by the window in the interface language (see
/// `set_labels`); English until it loads.
#[derive(serde::Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Labels {
    open: String,
    toggle: String,
    paste_last: String,
    copy_last: String,
    history: String,
    quit: String,
    /// "Update to Hablar {version}".
    update: String,
    /// "Updating to Hablar {version}…".
    updating: String,
}

impl Default for Labels {
    fn default() -> Self {
        Self {
            open: "Open Hablar".into(),
            toggle: "Start or stop dictation".into(),
            paste_last: "Paste last transcript".into(),
            copy_last: "Copy last transcript".into(),
            history: "History…".into(),
            quit: "Quit Hablar".into(),
            update: "Update to Hablar {version}".into(),
            updating: "Updating to Hablar {version}…".into(),
        }
    }
}

static LABELS: Mutex<Option<Labels>> = Mutex::new(None);

fn menu(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let labels = LABELS
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone()
        .unwrap_or_default();
    // Nothing to paste or copy before the first dictation.
    let has_history = app
        .try_state::<History>()
        .is_some_and(|history| !history.entries().is_empty());
    let menu = Menu::with_items(
        app,
        &[
            &MenuItem::with_id(app, "open", &labels.open, true, None::<&str>)?,
            &MenuItem::with_id(app, "toggle", &labels.toggle, true, None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(
                app,
                "paste_last",
                &labels.paste_last,
                has_history,
                None::<&str>,
            )?,
            &MenuItem::with_id(
                app,
                "copy_last",
                &labels.copy_last,
                has_history,
                None::<&str>,
            )?,
            &MenuItem::with_id(app, "history", &labels.history, true, None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "quit", &labels.quit, true, None::<&str>)?,
        ],
    )?;
    // People who live in the menu bar never see the window's banner: the
    // update waits for them at the top of the menu.
    if let Some((label, enabled)) = update_item(&labels, app) {
        menu.prepend(&PredefinedMenuItem::separator(app)?)?;
        menu.prepend(&MenuItem::with_id(
            app,
            "update",
            label,
            enabled,
            None::<&str>,
        )?)?;
    }
    Ok(menu)
}

/// The update entry, while there is one to offer or one installing.
fn update_item(labels: &Labels, app: &AppHandle) -> Option<(String, bool)> {
    let status = app.try_state::<Updates>()?.status();
    let (label, version, enabled) = match status {
        UpdateStatus::Available { version }
        | UpdateStatus::Failed {
            version: Some(version),
            ..
        } => (&labels.update, version, true),
        UpdateStatus::Downloading { version, .. } | UpdateStatus::Restarting { version, .. } => {
            (&labels.updating, version, false)
        }
        _ => return None,
    };
    Some((label.replace("{version}", &version), enabled))
}

fn install_update(app: &AppHandle) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        // A failure is reported by the status itself, and the entry stays.
        let _ = updates::install(&app).await;
    });
}

fn copy_last(app: &AppHandle) {
    let last = app
        .state::<History>()
        .entries()
        .into_iter()
        .next()
        .map(|entry| entry.text);
    if let Some(text) = last {
        if let Err(e) = paste::copy(app, &text) {
            log::warn!("Could not copy the last transcript: {e:?}");
        }
    }
}

/// Pastes the last transcript where the person is typing.
fn paste_last(app: &AppHandle) {
    let last = app
        .state::<History>()
        .entries()
        .into_iter()
        .next()
        .map(|entry| entry.text);
    if let Some(text) = last {
        // A paste blocks for a moment and needs the main thread free for
        // the keystrokes, so it runs on its own thread.
        let app = app.clone();
        std::thread::spawn(move || {
            if let Err(e) = paste::paste(&app, &text) {
                log::warn!("Could not paste the last transcript: {e:?}");
            }
        });
    }
}

/// Opens the window on its History page.
fn show_history(app: &AppHandle) {
    crate::show_main_window(app);
    let _ = app.emit_to("main", "hablar://navigate", "history");
}

pub fn create(app: &AppHandle) -> tauri::Result<TrayIcon> {
    TrayIconBuilder::with_id(ID)
        .icon(Image::from_bytes(IDLE_ICON)?)
        .icon_as_template(true)
        .tooltip("Hablar")
        .menu(&menu(app)?)
        // Elsewhere a left click opens the window; on macOS it opens the
        // menu, as menu bar items do.
        .show_menu_on_left_click(cfg!(target_os = "macos"))
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => crate::show_main_window(app),
            "toggle" => app.state::<Dictation>().send(Event::Toggle),
            "paste_last" => paste_last(app),
            "copy_last" => copy_last(app),
            "history" => show_history(app),
            "update" => install_update(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                if !cfg!(target_os = "macos") {
                    crate::show_main_window(tray.app_handle());
                }
            }
        })
        .build(app)
}

/// Rebuilds the menu with words in the interface language.
pub fn set_labels(app: &AppHandle, labels: Labels) {
    *LABELS.lock().unwrap_or_else(|e| e.into_inner()) = Some(labels);
    refresh(app);
}

/// Rebuilds the menu, e.g. once the history gains or loses its entries.
pub fn refresh(app: &AppHandle) {
    if let (Some(tray), Ok(menu)) = (app.tray_by_id(ID), menu(app)) {
        let _ = tray.set_menu(Some(menu));
    }
}

pub fn set_recording(app: &AppHandle, recording: bool) {
    let Some(tray) = app.tray_by_id(ID) else {
        return;
    };
    let icon = if recording { RECORDING_ICON } else { IDLE_ICON };
    if let Ok(image) = Image::from_bytes(icon) {
        let _ = tray.set_icon(Some(image));
        // The recording icon keeps its red dot; template icons are drawn in
        // the menu bar's own colour.
        let _ = tray.set_icon_as_template(!recording);
    }
}
