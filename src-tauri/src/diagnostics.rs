//! Where Hablar keeps its log, for Settings → About → "Show log file".

use std::path::{Path, PathBuf};
use tauri::{AppHandle, Manager};

/// The log being written now, to show in the file manager.
pub fn current_log(app: &AppHandle) -> Option<PathBuf> {
    log_files(app).pop()
}

/// Hablar's log files, oldest first: archived ones, then the current one.
fn log_files(app: &AppHandle) -> Vec<PathBuf> {
    let Ok(dir) = app.path().app_log_dir() else {
        return Vec::new();
    };
    let name = app.package_info().name.clone();
    let Ok(entries) = std::fs::read_dir(&dir) else {
        return Vec::new();
    };
    let mut files: Vec<(std::time::SystemTime, PathBuf)> = entries
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| is_log_of(path, &name))
        .filter_map(|path| Some((path.metadata().ok()?.modified().ok()?, path)))
        .collect();
    files.sort();
    files.into_iter().map(|(_, path)| path).collect()
}

fn is_log_of(path: &Path, name: &str) -> bool {
    path.extension().is_some_and(|ext| ext == "log")
        && path
            .file_name()
            .and_then(|file| file.to_str())
            .is_some_and(|file| file.starts_with(name))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn recognizes_this_apps_logs() {
        assert!(is_log_of(Path::new("logs/Hablar.log"), "Hablar"));
        assert!(is_log_of(Path::new("logs/Hablar_2026-10-01.log"), "Hablar"));
        assert!(!is_log_of(Path::new("logs/Other.log"), "Hablar"));
        assert!(!is_log_of(Path::new("logs/Hablar.txt"), "Hablar"));
    }
}
