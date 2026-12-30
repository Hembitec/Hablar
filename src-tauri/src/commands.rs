//! What the windows can ask of the backend.

use crate::audio::{self, Microphone, MicrophoneAccess};
use crate::diagnostics;
use crate::dictation::{Dictation, Event, Status, StatusState};
use crate::history::{self, Entry, History, Stats};
use crate::local::{self, Backend, FoundModel, LocalModel};
use crate::paste::{self, PasteError};
use crate::pending::Unsent;
use crate::providers::{self, Provider, Request, TranscribeError};
use crate::settings::{Cleanup, Settings, SettingsStore};
use crate::updates::{self, UpdateError, UpdateStatus, Updates};
use crate::{shortcut, tray};
use serde::Serialize;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_opener::OpenerExt;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppInfo {
    platform: &'static str,
    version: &'static str,
    /// The computer's name, for the small card at the bottom of the sidebar.
    computer_name: String,
    /// A short hardware summary: cores, memory and architecture.
    spec: String,
}

#[tauri::command]
pub fn app_info() -> AppInfo {
    AppInfo {
        platform: std::env::consts::OS,
        version: env!("CARGO_PKG_VERSION"),
        computer_name: std::env::var("COMPUTERNAME")
            .or_else(|_| std::env::var("HOSTNAME"))
            .unwrap_or_else(|_| "This computer".to_string()),
        spec: hardware_spec(),
    }
}

/// A short spec line, read with no external commands and no added crates.
fn hardware_spec() -> String {
    let cores = std::thread::available_parallelism()
        .map(|n| n.get())
        .unwrap_or(1);
    let ram = total_memory_gb();
    let mut parts = vec![format!("{cores} cores")];
    if let Some(gb) = ram {
        parts.push(format!("{gb} GB RAM"));
    }
    parts.push(std::env::consts::ARCH.to_string());
    parts.join(" · ")
}

#[cfg(windows)]
fn total_memory_gb() -> Option<u64> {
    use windows::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};
    let mut status = MEMORYSTATUSEX {
        dwLength: std::mem::size_of::<MEMORYSTATUSEX>() as u32,
        ..Default::default()
    };
    // SAFETY: `dwLength` is set to the size of the struct passed to the API.
    if unsafe { GlobalMemoryStatusEx(&mut status) }.as_bool() {
        Some(((status.ullTotalPhys as u64) + (1 << 30) - 1) >> 30)
    } else {
        None
    }
}

#[cfg(target_os = "macos")]
fn total_memory_gb() -> Option<u64> {
    let output = std::process::Command::new("sysctl")
        .args(["-n", "hw.memsize"])
        .output()
        .ok()?;
    let bytes: u64 = String::from_utf8_lossy(&output.stdout)
        .trim()
        .parse()
        .ok()?;
    Some(((bytes) + (1 << 30) - 1) >> 30)
}

#[cfg(target_os = "linux")]
fn total_memory_gb() -> Option<u64> {
    let info = std::fs::read_to_string("/proc/meminfo").ok()?;
    let kb: u64 = info
        .lines()
        .find(|line| line.starts_with("MemTotal:"))
        .and_then(|line| line.split_whitespace().nth(1))
        .and_then(|value| value.parse().ok())?;
    Some((kb + (1 << 20) - 1) >> 20)
}

#[cfg(not(any(windows, target_os = "macos", target_os = "linux")))]
fn total_memory_gb() -> Option<u64> {
    None
}

#[tauri::command]
pub fn get_settings(store: State<SettingsStore>) -> Settings {
    store.get()
}

/// Saves the settings, registering a changed shortcut first: if the new one
/// can't be registered nothing is saved.
#[tauri::command]
pub fn save_settings(app: AppHandle, settings: Settings) -> Result<Settings, String> {
    let store = app.state::<SettingsStore>();
    let previous = store.get();
    // A model file picked on this computer must be readable before it is
    // saved; a bad path is refused and the old one stays.
    if settings.local_model_path != previous.local_model_path {
        local::check_import(&settings.local_model_path)?;
    }
    if settings.shortcut != previous.shortcut {
        shortcut::replace(&app, &previous.shortcut, &settings.shortcut)?;
        shortcut::clear_problem(&app);
    }
    store.set(settings.clone()).map_err(|e| e.to_string())?;
    local::settings_changed(&settings);
    Ok(settings)
}

#[tauri::command]
pub fn get_providers() -> Vec<Provider> {
    providers::all()
}

/// Sends half a second of silence with `settings`, which need not be saved
/// yet, so a wrong key, model or URL shows up during setup. On this
/// computer, the model is loaded (and stays so for the first dictation).
#[tauri::command]
pub async fn test_provider(settings: Settings) -> Result<(), TranscribeError> {
    let request = Request::from_settings(&settings)?;
    if request.is_local() {
        return local::test(&settings).await;
    }
    let silence = audio::encode_wav(&[0.0; audio::SAMPLE_RATE as usize / 2]);
    providers::transcribe(&request, silence).await.map(|_| ())
}

/// The speech models for this computer and where each stands; changes come
/// as `hablar://local-models`.
#[tauri::command]
pub fn local_models(store: State<SettingsStore>) -> Vec<LocalModel> {
    local::models(&store.get())
}

/// Starts (or resumes) downloading a model, in the background.
#[tauri::command]
pub fn download_local_model(id: String) -> Result<(), String> {
    local::download(&id)
}

/// Stops a download; what came is kept to resume from.
#[tauri::command]
pub fn cancel_local_model_download(id: String) {
    local::cancel(&id);
}

#[tauri::command]
pub async fn delete_local_model(id: String) -> Result<(), String> {
    local::delete(&id).await
}

/// Where the model runs (or will): the GPU or the processor, by name.
#[tauri::command]
pub async fn local_backend() -> Option<Backend> {
    local::backend().await
}

/// Model files already on this computer, from the folders dictation apps use.
#[tauri::command]
pub async fn find_local_models() -> Vec<FoundModel> {
    tauri::async_runtime::spawn_blocking(local::find_existing)
        .await
        .unwrap_or_default()
}

/// What a model file holds, before it is picked: name, languages, size.
#[tauri::command]
pub async fn inspect_local_model(path: String) -> Result<FoundModel, String> {
    tauri::async_runtime::spawn_blocking(move || local::inspect_existing(&path))
        .await
        .map_err(|e| e.to_string())?
}

/// The setup check for the optional cleanup model: cleans a sample sentence,
/// with the Groq key when the cleanup has none and points at Groq.
#[tauri::command]
pub async fn test_cleanup(
    cleanup: Cleanup,
    store: State<'_, SettingsStore>,
) -> Result<String, String> {
    let settings = store.get();
    crate::cleanup::test(&cleanup, &settings).await
}

#[tauri::command]
pub async fn list_microphones() -> Vec<Microphone> {
    tauri::async_runtime::spawn_blocking(audio::list_microphones)
        .await
        .unwrap_or_default()
}

#[tauri::command]
pub fn get_history(history: State<History>) -> Vec<Entry> {
    history.entries()
}

#[tauri::command]
pub fn get_stats(history: State<History>) -> Stats {
    history.stats()
}

#[tauri::command]
pub fn delete_history_entry(app: AppHandle, id: u64) {
    app.state::<History>().remove(id);
    history::notify(&app);
}

#[tauri::command]
pub fn clear_history(app: AppHandle) {
    app.state::<History>().clear();
    history::notify(&app);
}

/// Async so it never runs on the main thread, which a paste in progress may
/// be waiting on while it holds the clipboard.
#[tauri::command]
pub async fn copy_text(app: AppHandle, text: String) -> Result<(), PasteError> {
    paste::copy(&app, &text)
}

/// Pastes a history entry's text where the person is typing. Async, and on
/// a blocking thread: a paste holds the clipboard and frees the main
/// thread for the keystrokes.
#[tauri::command]
pub async fn paste_text(app: AppHandle, text: String) -> Result<(), PasteError> {
    let app = app.clone();
    let text = text.clone();
    let run = tauri::async_runtime::spawn_blocking(move || paste::paste(&app, &text));
    let result = run.await.map_err(|e| PasteError::Failed {
        detail: e.to_string(),
    })?;
    result?;
    Ok(())
}

#[tauri::command]
pub fn get_status(status: State<StatusState>) -> Status {
    status.0.lock().unwrap_or_else(|e| e.into_inner()).clone()
}

#[tauri::command]
pub fn toggle_dictation(dictation: State<Dictation>) {
    dictation.send(Event::Toggle);
}

/// Sends an unsent dictation again: `id`, or the one that just failed.
#[tauri::command]
pub fn retry_dictation(dictation: State<Dictation>, id: Option<u64>) {
    dictation.send(Event::Retry(id));
}

/// The dictations that couldn't be sent, newest first.
#[tauri::command]
pub fn get_pending(dictation: State<Dictation>) -> Vec<Unsent> {
    dictation.unsent()
}

/// Deletes an unsent dictation, audio and all.
#[tauri::command]
pub fn delete_pending(dictation: State<Dictation>, id: u64) {
    dictation.send(Event::Discard(id));
}

/// The tray menu's words, in the interface language.
#[tauri::command]
pub fn set_tray_labels(app: AppHandle, labels: tray::Labels) {
    tray::set_labels(&app, labels);
}

/// While the window records a new shortcut, the current one must not start
/// a dictation.
#[tauri::command]
pub fn suspend_shortcut(store: State<SettingsStore>, app: AppHandle) {
    shortcut::unregister(&app, &store.get().shortcut);
}

#[tauri::command]
pub fn resume_shortcut(store: State<SettingsStore>, app: AppHandle) -> Result<(), String> {
    let accelerator = store.get().shortcut;
    if shortcut::is_registered(&app, &accelerator) {
        return Ok(());
    }
    shortcut::register(&app, &accelerator)
}

/// What macOS itself does when the fn (🌐) key is pressed, as set in System
/// Settings → Keyboard: 0 nothing, 1 change the input source, 2 show emoji,
/// 3 start Dictation; `None` when never changed (the system default, which
/// does something). Always `None` on other systems.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GlobeKey {
    action: Option<i64>,
}

#[tauri::command]
pub fn globe_key() -> GlobeKey {
    #[cfg(target_os = "macos")]
    let action = crate::modifier_key::globe_action();
    #[cfg(not(target_os = "macos"))]
    let action = None;
    GlobeKey { action }
}

/// Where updates stand.
#[tauri::command]
pub fn update_status(updates: State<Updates>) -> UpdateStatus {
    updates.status()
}

/// Checks for a newer Hablar now, and says what came of it.
#[tauri::command]
pub async fn check_for_update(app: AppHandle) -> UpdateStatus {
    updates::check(&app, true).await
}

/// Downloads and installs the update found, then restarts Hablar.
#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<(), UpdateError> {
    updates::install(&app).await
}

/// Shows the log file in the file manager.
#[tauri::command]
pub fn reveal_log(app: AppHandle) {
    let Some(path) = diagnostics::current_log(&app) else {
        return;
    };
    if let Err(e) = app.opener().reveal_item_in_dir(&path) {
        log::warn!("Could not show the log: {e}");
    }
}

/// Hablar's star count on GitHub, for the onboarding; nothing when offline
/// or when GitHub doesn't answer quickly.
#[tauri::command]
pub async fn github_stars() -> Option<u64> {
    let client = providers::http_client(std::time::Duration::from_secs(5)).ok()?;
    let response = client
        .get("https://api.github.com/repos/Hembitec/Hablar")
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .ok()?;
    if !response.status().is_success() {
        return None;
    }
    let repository: serde_json::Value = response.json().await.ok()?;
    repository.get("stargazers_count")?.as_u64()
}

/// Whether the system lets Hablar use the microphone, checked again when
/// the window comes back to the front.
#[tauri::command]
pub fn microphone_access() -> MicrophoneAccess {
    audio::microphone_access()
}

/// The system's microphone privacy settings, where Hablar is allowed to
/// listen. Linux has no such page.
#[tauri::command]
pub fn open_microphone_settings(app: AppHandle) {
    let url = if cfg!(target_os = "macos") {
        "x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone"
    } else if cfg!(target_os = "windows") {
        "ms-settings:privacy-microphone"
    } else {
        return;
    };
    if let Err(e) = app.opener().open_url(url, None::<&str>) {
        log::warn!("Could not open the microphone settings: {e}");
    }
}

/// System Settings → Keyboard, where the 🌐 key's own action is chosen.
#[tauri::command]
pub fn open_keyboard_settings(app: AppHandle) {
    if let Err(e) = app.opener().open_url(
        "x-apple.systempreferences:com.apple.Keyboard-Settings.extension",
        None::<&str>,
    ) {
        log::warn!("Could not open the keyboard settings: {e}");
    }
}
