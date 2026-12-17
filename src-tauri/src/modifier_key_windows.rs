//! A key used alone as the dictation shortcut, on Windows: right Ctrl, right
//! Alt, right Shift or Caps Lock.
//!
//! Windows' global hotkeys can't register a modifier on its own, so a
//! low-level keyboard hook follows the key instead. The hook sees every key
//! in the session, so the same rule as macOS applies: a key is also half of
//! every chord, and counts as a press only once held alone for
//! `single_key::ARM`, or tapped cleanly. Once a dictation has started,
//! nothing cuts it.
//!
//! Windows sends a synthetic left Ctrl along with right Alt when AltGr is
//! used, so that Ctrl is not taken for a chord. Two limits remain, and are
//! worth knowing: a key pressed in a window belonging to an elevated process
//! never reaches a hook, and Caps Lock still toggles its light.

use crate::dictation::{Dictation, Event};
use crate::shortcut::Key;
use crate::single_key::{Signal, Tracker};
use std::sync::mpsc::{self, Sender};
use std::sync::{Mutex, MutexGuard};
use std::thread::{self, JoinHandle};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager};
use windows::Win32::Foundation::{HINSTANCE, LPARAM, LRESULT, WPARAM};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Threading::GetCurrentThreadId;
use windows::Win32::UI::WindowsAndMessaging::{
    CallNextHookEx, GetMessageW, KillTimer, PeekMessageW, PostThreadMessageW, SetTimer,
    SetWindowsHookExW, UnhookWindowsHookEx, HHOOK, KBDLLHOOKSTRUCT, LLKHF_INJECTED, MSG,
    PM_NOREMOVE, WH_KEYBOARD_LL, WM_KEYDOWN, WM_KEYUP, WM_QUIT, WM_SYSKEYDOWN, WM_SYSKEYUP,
    WM_TIMER,
};

// The virtual-key codes of the keys that can be used alone. Kept here rather
// than imported so the `windows` features stay as they are.
const VK_CAPITAL: u32 = 0x14;
const VK_RSHIFT: u32 = 0xA1;
const VK_LCONTROL: u32 = 0xA2;
const VK_RCONTROL: u32 = 0xA3;
const VK_RMENU: u32 = 0xA5;

/// A timer that wakes the listener while the key is armed: without it, a key
/// held down with nothing else happening would never count as a press.
const TIMER_ID: usize = 1;
const TIMER_MS: u32 = 15;
/// How long to wait for the listener to install its hook.
const START_TIMEOUT: Duration = Duration::from_secs(5);

struct HookState {
    app: AppHandle,
    key: Key,
    tracker: Tracker,
}

static STATE: Mutex<Option<HookState>> = Mutex::new(None);

struct Running {
    key: Key,
    thread_id: u32,
    thread: JoinHandle<()>,
}

static RUNNING: Mutex<Option<Running>> = Mutex::new(None);

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|e| e.into_inner())
}

/// The virtual-key code of a `Key`, when Windows can listen for it alone.
fn virtual_key(key: Key) -> Option<u32> {
    match key {
        Key::RightOption => Some(VK_RMENU),
        Key::RightControl => Some(VK_RCONTROL),
        Key::RightShift => Some(VK_RSHIFT),
        Key::CapsLock => Some(VK_CAPITAL),
        Key::Fn | Key::RightCommand => None,
    }
}

fn is_down(message: u32) -> bool {
    message == WM_KEYDOWN || message == WM_SYSKEYDOWN
}

fn is_up(message: u32) -> bool {
    message == WM_KEYUP || message == WM_SYSKEYUP
}

fn send(app: &AppHandle, signal: Signal) {
    app.state::<Dictation>().send(match signal {
        Signal::Press => Event::Press,
        Signal::Release => Event::Release,
    });
}

/// The low-level keyboard hook: it runs on the listener's thread while that
/// thread pumps messages.
unsafe extern "system" fn hook_proc(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code < 0 {
        return unsafe { CallNextHookEx(None, code, wparam, lparam) };
    }
    let message = wparam.0 as u32;
    let info = unsafe { &*(lparam.0 as *const KBDLLHOOKSTRUCT) };
    // Input Windows or another program made: never a person's press.
    if info.flags.contains(LLKHF_INJECTED) {
        return unsafe { CallNextHookEx(None, code, wparam, lparam) };
    }

    let mut signals: &'static [Signal] = &[];
    let mut app: Option<AppHandle> = None;
    {
        let mut guard = lock(&STATE);
        if let Some(state) = guard.as_mut() {
            let target = virtual_key(state.key);
            let key = info.vkCode;
            if Some(key) == target {
                if is_down(message) {
                    state.tracker.down(Instant::now());
                } else if is_up(message) {
                    signals = state.tracker.up();
                }
            } else if is_down(message) {
                // Right Alt is AltGr on many layouts: Windows sends a left
                // Ctrl with it. That is not a chord, or the key would never
                // work on those layouts.
                let altgr_ctrl = state.key == Key::RightOption && key == VK_LCONTROL;
                if !altgr_ctrl {
                    state.tracker.other_input();
                }
            }
            if !signals.is_empty() {
                app = Some(state.app.clone());
            }
        }
    }
    if let Some(app) = app {
        for signal in signals {
            send(&app, *signal);
        }
    }
    unsafe { CallNextHookEx(None, code, wparam, lparam) }
}

/// Time passed; announce the press it may have become.
fn tick() {
    let mut signal = None;
    let mut app = None;
    {
        let mut guard = lock(&STATE);
        if let Some(state) = guard.as_mut() {
            signal = state.tracker.tick(Instant::now());
            if signal.is_some() {
                app = Some(state.app.clone());
            }
        }
    }
    if let (Some(app), Some(signal)) = (app, signal) {
        send(&app, signal);
    }
}

fn listen(app: AppHandle, key: Key, ready: Sender<Result<u32, String>>) {
    let Some(module) = (unsafe { GetModuleHandleW(None) }).ok() else {
        let _ = ready.send(Err("could not find Hablar's own module".to_string()));
        return;
    };
    let hook: HHOOK = match unsafe {
        SetWindowsHookExW(
            WH_KEYBOARD_LL,
            Some(hook_proc),
            Some(HINSTANCE::from(module)),
            0,
        )
    } {
        Ok(hook) => hook,
        Err(error) => {
            let _ = ready.send(Err(format!("Windows refused the key listener: {error}")));
            return;
        }
    };
    *lock(&STATE) = Some(HookState {
        app: app.clone(),
        key,
        tracker: Tracker::new(),
    });
    // Create this thread's message queue before saying it is ready, so a
    // stop posted at once is delivered rather than lost.
    let mut message = MSG::default();
    unsafe {
        let _ = PeekMessageW(&mut message, None, 0, 0, PM_NOREMOVE);
    }
    let thread_id = unsafe { GetCurrentThreadId() };
    let _ = ready.send(Ok(thread_id));
    log::info!("Listening to {key:?}");

    let mut timer = false;
    loop {
        let armed = lock(&STATE)
            .as_ref()
            .is_some_and(|state| state.tracker.deadline().is_some());
        if armed && !timer {
            unsafe {
                SetTimer(None, TIMER_ID, TIMER_MS, None);
            }
            timer = true;
        } else if !armed && timer {
            unsafe {
                let _ = KillTimer(None, TIMER_ID);
            }
            timer = false;
        }
        let got = unsafe { GetMessageW(&mut message, None, 0, 0) };
        if got.0 <= 0 {
            break;
        }
        if message.message == WM_TIMER {
            tick();
        }
    }

    // The hook is going away: a dictation it started must end.
    let release = {
        let mut guard = lock(&STATE);
        guard.as_mut().and_then(|state| {
            state
                .tracker
                .reset()
                .map(|signal| (state.app.clone(), signal))
        })
    };
    if let Some((app, signal)) = release {
        send(&app, signal);
    }
    unsafe {
        let _ = UnhookWindowsHookEx(hook);
        let _ = KillTimer(None, TIMER_ID);
    }
    *lock(&STATE) = None;
    log::info!("Stopped listening to {key:?}");
}

/// Starts following `key`, instead of any other key.
pub fn start(app: &AppHandle, key: Key) -> Result<(), String> {
    if virtual_key(key).is_none() {
        return Err(format!("{} can't be used alone on Windows", key.setting()));
    }
    let mut running = lock(&RUNNING);
    if running.as_ref().is_some_and(|current| current.key == key) {
        return Ok(());
    }
    stop_locked(&mut running);
    let (tx, rx) = mpsc::channel();
    let handle = thread::Builder::new()
        .name("modifier-key".into())
        .spawn({
            let app = app.clone();
            move || listen(app, key, tx)
        })
        .map_err(|e| format!("could not start the key listener: {e}"))?;
    match rx.recv_timeout(START_TIMEOUT) {
        Ok(Ok(thread_id)) => {
            *running = Some(Running {
                key,
                thread_id,
                thread: handle,
            });
            Ok(())
        }
        Ok(Err(error)) => {
            let _ = handle.join();
            Err(error)
        }
        Err(_) => Err("the key listener did not start".to_string()),
    }
}

/// Stops following the key; another shortcut takes over.
pub fn stop() {
    stop_locked(&mut lock(&RUNNING));
}

fn stop_locked(running: &mut Option<Running>) {
    if let Some(running) = running.take() {
        unsafe {
            let _ = PostThreadMessageW(running.thread_id, WM_QUIT, WPARAM(0), LPARAM(0));
        }
        let _ = running.thread.join();
    }
}

pub fn is_running(key: Key) -> bool {
    lock(&RUNNING).as_ref().is_some_and(|r| r.key == key)
}
