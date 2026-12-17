//! The state machine behind a key used alone as the dictation shortcut: a
//! modifier is also half of every chord (right Ctrl + C, right Alt + E), so
//! it counts as a press only once held alone for [`ARM`], or tapped cleanly.
//! A key or mouse button pressed in between makes it a chord, and nothing
//! starts. Once a dictation has started, nothing cuts it.
//!
//! macOS has its own tracker in `modifier_key` (its events carry flags rather
//! than plain down/up); this one is what the Windows low-level hook drives.

use std::time::{Duration, Instant};

/// How long the key must be held alone before it counts as a press. Chords
/// usually land within it.
pub const ARM: Duration = Duration::from_millis(150);

/// What the key's events mean for the dictation.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Signal {
    Press,
    Release,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum State {
    Up,
    /// Down, not yet long enough to tell a press from a chord.
    Armed {
        since: Instant,
    },
    Pressed,
    /// Part of a chord: nothing more until the key is up.
    Combined,
}

/// Follows one key through down/up events. Time is passed in, so the arm
/// window can be tested without waiting.
#[derive(Debug)]
pub struct Tracker {
    state: State,
}

impl Tracker {
    pub fn new() -> Self {
        Self { state: State::Up }
    }

    /// The key went down. A key repeat while it is already down changes
    /// nothing.
    pub fn down(&mut self, now: Instant) {
        if self.state == State::Up {
            self.state = State::Armed { since: now };
        }
    }

    /// The key came up.
    pub fn up(&mut self) -> &'static [Signal] {
        match self.state {
            // Held down and up again before the arm window: a clean tap.
            State::Armed { .. } => {
                self.state = State::Up;
                &[Signal::Press, Signal::Release]
            }
            State::Pressed => {
                self.state = State::Up;
                &[Signal::Release]
            }
            State::Combined => {
                self.state = State::Up;
                &[]
            }
            State::Up => &[],
        }
    }

    /// Another key, or a mouse button. Before the press it makes the key part
    /// of a chord; after, it changes nothing.
    pub fn other_input(&mut self) {
        if let State::Armed { .. } = self.state {
            self.state = State::Combined;
        }
    }

    /// Time passed: held alone long enough, the key is a press.
    pub fn tick(&mut self, now: Instant) -> Option<Signal> {
        match self.state {
            State::Armed { since } if now.duration_since(since) >= ARM => {
                self.state = State::Pressed;
                Some(Signal::Press)
            }
            _ => None,
        }
    }

    /// When `tick` should next be called.
    pub fn deadline(&self) -> Option<Instant> {
        match self.state {
            State::Armed { since } => Some(since + ARM),
            _ => None,
        }
    }

    /// The listener stopped hearing anything (the hook was removed): assume
    /// the key is up, so a dictation it started ends.
    pub fn reset(&mut self) -> Option<Signal> {
        let was = std::mem::replace(&mut self.state, State::Up);
        (was == State::Pressed).then_some(Signal::Release)
    }
}

impl Default for Tracker {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ms(start: Instant, n: u64) -> Instant {
        start + Duration::from_millis(n)
    }

    #[test]
    fn a_clean_tap_is_a_press_and_a_release() {
        let t0 = Instant::now();
        let mut key = Tracker::new();
        key.down(t0);
        assert_eq!(key.tick(ms(t0, 80)), None);
        assert_eq!(key.up(), &[Signal::Press, Signal::Release]);
    }

    #[test]
    fn a_hold_is_a_press_once_armed() {
        let t0 = Instant::now();
        let mut key = Tracker::new();
        key.down(t0);
        assert_eq!(key.deadline(), Some(ms(t0, 150)));
        assert_eq!(key.tick(ms(t0, 149)), None);
        assert_eq!(key.tick(ms(t0, 150)), Some(Signal::Press));
        assert_eq!(key.deadline(), None);
        assert_eq!(key.tick(ms(t0, 900)), None);
        assert_eq!(key.up(), &[Signal::Release]);
    }

    #[test]
    fn a_quick_chord_starts_nothing() {
        let t0 = Instant::now();
        let mut key = Tracker::new();
        key.down(t0);
        key.other_input();
        assert_eq!(key.tick(ms(t0, 400)), None);
        assert_eq!(key.up(), &[]);
    }

    #[test]
    fn nothing_cuts_a_dictation() {
        let t0 = Instant::now();
        let mut key = Tracker::new();
        key.down(t0);
        assert_eq!(key.tick(ms(t0, 150)), Some(Signal::Press));
        // A click into another window, a chord while speaking.
        key.other_input();
        key.other_input();
        assert_eq!(key.up(), &[Signal::Release]);
    }

    #[test]
    fn repeated_down_events_count_once() {
        let t0 = Instant::now();
        let mut key = Tracker::new();
        key.down(t0);
        key.down(ms(t0, 100));
        assert_eq!(key.deadline(), Some(ms(t0, 150)));
    }

    #[test]
    fn an_unknown_release_does_nothing() {
        let mut key = Tracker::new();
        assert_eq!(key.up(), &[]);
        assert_eq!(key.reset(), None);
    }

    #[test]
    fn a_listener_that_stops_releases_a_press() {
        let t0 = Instant::now();
        let mut key = Tracker::new();
        key.down(t0);
        key.tick(ms(t0, 150));
        assert_eq!(key.reset(), Some(Signal::Release));
        assert_eq!(key.reset(), None);
    }
}
