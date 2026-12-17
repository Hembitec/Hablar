// Typed access to the Rust backend. The shapes mirror src-tauri/src.
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { LanguagePref } from "../i18n";

export type ShortcutMode = "smart" | "hold" | "toggle";
export type Output = "paste" | "copy" | "pasteAndCopy";
/** How Hablar pastes on Windows and Linux; macOS always presses Cmd+V. */
export type PasteChord = "ctrlV" | "ctrlShiftV";
export type UiLanguage = LanguagePref;
export type Theme = "system" | "light" | "dark";

/** The optional cloud language model that tidies each transcript. */
export interface Cleanup {
  enabled: boolean;
  baseUrl: string;
  model: string;
  prompt: string;
  apiKey: string;
}

export interface Settings {
  onboarded: boolean;
  provider: string;
  /** Hablar Cloud's entry is the device token, written by the backend only. */
  apiKeys: Record<string, string>;
  /** Kept by the backend: the service to go back to on signing out. */
  providerBeforeCloud?: string | null;
  models: Record<string, string>;
  customBaseUrl: string;
  language: string;
  vocabulary: string;
  shortcut: string;
  shortcutMode: ShortcutMode;
  microphone: string | null;
  output: Output;
  /** Ctrl+V by default on Windows and Linux, with Ctrl+Shift+V as an option. */
  pasteChord: PasteChord;
  /** A model file already on this computer, used in place; empty uses Hablar's own. */
  localModelPath: string;
  /** The optional cloud language model that tidies each transcript. */
  cleanup: Cleanup;
  sounds: boolean;
  /** Mutes the computer's sound while recording. */
  muteAudio: boolean;
  uiLanguage: UiLanguage;
  theme: Theme;
}

export interface Provider {
  id: string;
  label: string;
  baseUrl: string;
  defaultModel: string;
  models: string[];
  requiresApiKey: boolean;
  apiKeyUrl: string | null;
}

export type TranscribeError =
  | { kind: "unknownProvider" }
  | { kind: "missingApiKey"; provider: string }
  | { kind: "missingBaseUrl" }
  | { kind: "unauthorized"; provider: string }
  | { kind: "rateLimited"; provider: string }
  | { kind: "offline"; provider: string }
  | { kind: "timeout"; provider: string }
  | { kind: "rejected"; provider: string; status: number; message: string }
  | { kind: "invalidResponse"; provider: string }
  | { kind: "signedOut"; provider: string }
  | { kind: "subscriptionRequired"; provider: string; manageUrl: string }
  | { kind: "fairUseDay"; provider: string }
  | { kind: "fairUseMonth"; provider: string }
  /** Transcribing on this computer: the chosen model isn't downloaded. */
  | { kind: "modelMissing"; provider: string }
  /** Transcribing on this computer: the engine itself failed. */
  | { kind: "localFailed"; provider: string; detail: string };

/** The provider id of Hablar Cloud, the plan that replaces an API key. */
export const CLOUD = "cloud";

/** The provider id of transcription on this computer. */
export const LOCAL = "local";

export type LocalModelId = string;

/** Why a model's download stopped. */
export interface LocalModelError {
  kind: "offline" | "disk" | "checksum" | "other";
  detail?: string;
}

/** Where a model stands on this computer, read from its files. */
export type LocalModelState =
  | { state: "missing" }
  | { state: "downloading"; downloaded: number; total: number }
  | { state: "verifying" }
  | { state: "ready" }
  | { state: "failed"; error: LocalModelError };

/** Where the engine runs, or will run once a model loads. */
export interface LocalBackend {
  kind: "metal" | "vulkan" | "cpu";
  /** "Apple M4", "AMD Radeon 780M"… */
  device: string;
}

/** A model that transcribes on this computer, downloaded on demand. */
export interface LocalModel {
  id: LocalModelId;
  /** "Parakeet Ultra". */
  name: string;
  sizeBytes: number;
  /** ISO 639-1 codes; `null` for every language. */
  languages: string[] | null;
  /** The best one for the current language settings. */
  recommended: boolean;
  supportsVocabulary: boolean;
  state: LocalModelState;
  /** What the loaded model runs on ("Metal · Apple M4", "Vulkan · AMD Radeon 780M", "CPU"); `null` when not loaded. */
  backend?: string | null;
  /** A model file already on this computer rather than one Hablar downloaded. */
  imported: boolean;
  /** Where that file is, for an imported model. */
  path?: string | null;
}

/** A model file found on this computer, before it is picked. */
export interface FoundModel {
  path: string;
  name: string;
  sizeBytes: number;
  /** ISO 639-1 codes; `null` when the header doesn't say. */
  languages: string[] | null;
  architecture: string | null;
  /** The app whose folder it was found in ("HEX", "Handy"), when known. */
  source: string | null;
}

export type CloudStatus = "none" | "trialing" | "active" | "past_due" | "canceled" | "unknown";

export interface CloudAccount {
  email: string;
  status: CloudStatus;
  plan: "monthly" | "yearly" | string | null;
  trialEndsAt: string | null;
  renewsAt: string | null;
  cancelAtPeriodEnd: boolean;
  usage: {
    daySeconds: number;
    monthSeconds: number;
    dayLimitSeconds: number;
    monthLimitSeconds: number;
  };
  manageUrl: string;
}

/** A sign-in in progress: the code to check and the page it was opened on. */
export interface DeviceStart {
  deviceCode: string;
  userCode: string;
  verificationUrl: string;
  /** Seconds. */
  expiresIn: number;
  /** Seconds between polls. */
  interval: number;
  deviceName: string;
}

export type SignInPoll =
  | { status: "pending" }
  | { status: "approved"; account: CloudAccount }
  | { status: "denied" }
  | { status: "expired" };

export type UpdateError =
  | { kind: "offline" }
  | { kind: "unsupported" }
  | { kind: "signature" }
  | { kind: "failed"; detail: string };

/** Where updates stand (see src-tauri/src/updates.rs). */
export type UpdateStatus =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "upToDate" }
  | { state: "available"; version: string }
  | { state: "downloading"; version: string; progress: number | null }
  | { state: "restarting"; version: string; waiting: boolean }
  | { state: "failed"; error: UpdateError; version: string | null }
  | { state: "disabled" };

export type PasteError =
  | { kind: "noClipboard" }
  | { kind: "needsAccessibility" }
  | { kind: "failed"; detail: string };

export type Problem =
  | { kind: "transcription"; error: TranscribeError }
  | { kind: "microphone"; detail: string }
  /** The system's privacy settings keep Hablar from the microphone. */
  | { kind: "microphoneDenied" }
  /** A whole recording of digital silence: muted, or not allowed to hear. */
  | { kind: "noSound" }
  | { kind: "paste"; error: PasteError }
  | { kind: "shortcut"; shortcut: string; detail: string };

/** Whether the system lets Hablar use the microphone (see src-tauri/src/audio.rs). */
export type MicrophoneAccess = "granted" | "denied" | "notDetermined" | "unknown";

export type DictationState = "idle" | "recording" | "transcribing";

export interface Status {
  state: DictationState;
  problem: Problem | null;
  /** The dictation the problem is about waits to be sent again. */
  canRetry: boolean;
}

/** A dictation that couldn't be sent, kept on this computer until it is. */
export interface Unsent {
  /** When it was recorded, in Unix milliseconds. */
  id: number;
  durationMs: number;
  /** Why the last attempt failed. */
  error: TranscribeError;
}

export interface HistoryEntry {
  id: number;
  text: string;
  durationMs: number;
  provider: string;
}

export interface Stats {
  dictations: number;
  words: number;
  speechMs: number;
}

export interface Microphone {
  id: string;
  name: string;
  isDefault: boolean;
}

export interface TrayLabels {
  open: string;
  toggle: string;
  pasteLast: string;
  copyLast: string;
  history: string;
  quit: string;
  /** "Update to Hablar {version}": the backend fills in the version. */
  update: string;
  /** "Updating to Hablar {version}…". */
  updating: string;
}

export interface AppInfo {
  platform: "macos" | "windows" | "linux" | string;
  version: string;
}

export type OverlayPhase =
  | "connecting"
  | "recording"
  | "transcribing"
  | "empty"
  | "error"
  | "hidden";

export interface OverlayEvent {
  phase: OverlayPhase;
  sounds: boolean;
  problem: Problem | null;
}

/** Why the log couldn't be sent to support. */
export type SendLogError = "offline" | "tooMany" | "failed";

export type OverlayHint = "escapeAgain" | "noSound" | "cleanupFailed";

/** A short message on the pill while the dictation goes on. */
export interface OverlayHintEvent {
  /** `null` takes a kept hint away. */
  hint: OverlayHint | null;
  /** `null` keeps the hint until it is taken away or the phase changes. */
  durationMs: number | null;
  sounds: boolean;
}

export const api = {
  appInfo: () => invoke<AppInfo>("app_info"),
  getSettings: () => invoke<Settings>("get_settings"),
  saveSettings: (settings: Settings) =>
    invoke<Settings>("save_settings", { settings }),
  getProviders: () => invoke<Provider[]>("get_providers"),
  testProvider: (settings: Settings) =>
    invoke<null>("test_provider", { settings }),
  cloudSignInStart: () => invoke<DeviceStart>("cloud_sign_in_start"),
  cloudSignInPoll: (deviceCode: string) =>
    invoke<SignInPoll>("cloud_sign_in_poll", { deviceCode }),
  /** `null` when this computer isn't signed in. */
  cloudAccount: () => invoke<CloudAccount | null>("cloud_account"),
  cloudSignOut: () => invoke<Settings>("cloud_sign_out"),
  listMicrophones: () => invoke<Microphone[]>("list_microphones"),
  getHistory: () => invoke<HistoryEntry[]>("get_history"),
  getStats: () => invoke<Stats>("get_stats"),
  deleteHistoryEntry: (id: number) => invoke("delete_history_entry", { id }),
  clearHistory: () => invoke("clear_history"),
  copyText: (text: string) => invoke("copy_text", { text }),
  pasteText: (text: string) => invoke("paste_text", { text }),
  getStatus: () => invoke<Status>("get_status"),
  toggleDictation: () => invoke("toggle_dictation"),
  /** Sends an unsent dictation again: `id`, or the one that just failed. */
  retryDictation: (id?: number) => invoke("retry_dictation", { id: id ?? null }),
  getPending: () => invoke<Unsent[]>("get_pending"),
  deletePending: (id: number) => invoke("delete_pending", { id }),
  microphoneAccess: () => invoke<MicrophoneAccess>("microphone_access"),
  openMicrophoneSettings: () => invoke("open_microphone_settings"),
  setTrayLabels: (labels: TrayLabels) => invoke("set_tray_labels", { labels }),
  suspendShortcut: () => invoke("suspend_shortcut"),
  resumeShortcut: () => invoke("resume_shortcut"),
  /** macOS: what the system does with a 🌐 press (0 = nothing, null = its default). */
  globeKey: () => invoke<{ action: number | null }>("globe_key"),
  openKeyboardSettings: () => invoke("open_keyboard_settings"),
  updateStatus: () => invoke<UpdateStatus>("update_status"),
  checkForUpdate: () => invoke<UpdateStatus>("check_for_update"),
  installUpdate: () => invoke<null>("install_update"),
  /** Sends the log to support; the reference to quote. Rejects with a `SendLogError`. */
  sendDiagnostics: (note: string) => invoke<string>("send_diagnostics", { note }),
  revealLog: () => invoke<null>("reveal_log"),
  /** Hablar's stars on GitHub; `null` offline. */
  githubStars: () => invoke<number | null>("github_stars"),
  localModels: () => invoke<LocalModel[]>("local_models"),
  /** Model files already on this computer, from the folders dictation apps use. */
  findLocalModels: () => invoke<FoundModel[]>("find_local_models"),
  /** What a model file holds, before it is picked. */
  inspectLocalModel: (path: string) => invoke<FoundModel>("inspect_local_model", { path }),
  /** The cleanup setup, tried on a sample sentence. */
  testCleanup: (cleanup: Cleanup) => invoke<string>("test_cleanup", { cleanup }),
  /** Starts or resumes a download in the background; progress arrives as events. */
  downloadLocalModel: (id: LocalModelId) => invoke<null>("download_local_model", { id }),
  /** Stops a download; what came is kept for later. */
  cancelLocalModelDownload: (id: LocalModelId) => invoke<null>("cancel_local_model_download", { id }),
  deleteLocalModel: (id: LocalModelId) => invoke<null>("delete_local_model", { id }),
  /** Where models run on this computer, even before one loads; `null` if the engine couldn't start. */
  localBackend: () => invoke<LocalBackend | null>("local_backend"),
};

export const events = {
  /** The backend changed the settings (Hablar Cloud sign-in or sign-out). */
  settings: (handler: (settings: Settings) => void): Promise<UnlistenFn> =>
    listen<Settings>("hablar://settings", (e) => handler(e.payload)),
  update: (handler: (status: UpdateStatus) => void): Promise<UnlistenFn> =>
    listen<UpdateStatus>("hablar://update", (e) => handler(e.payload)),
  status: (handler: (status: Status) => void): Promise<UnlistenFn> =>
    listen<Status>("hablar://status", (e) => handler(e.payload)),
  history: (handler: (entries: HistoryEntry[]) => void): Promise<UnlistenFn> =>
    listen<HistoryEntry[]>("hablar://history", (e) => handler(e.payload)),
  pending: (handler: (unsent: Unsent[]) => void): Promise<UnlistenFn> =>
    listen<Unsent[]>("hablar://pending", (e) => handler(e.payload)),
  /** The tray asks the window to show a page. */
  navigate: (handler: (page: string) => void): Promise<UnlistenFn> =>
    listen<string>("hablar://navigate", (e) => handler(e.payload)),
  stats: (handler: (stats: Stats) => void): Promise<UnlistenFn> =>
    listen<Stats>("hablar://stats", (e) => handler(e.payload)),
  overlay: (handler: (event: OverlayEvent) => void): Promise<UnlistenFn> =>
    listen<OverlayEvent>("hablar://overlay", (e) => handler(e.payload)),
  level: (handler: (level: number) => void): Promise<UnlistenFn> =>
    listen<number>("hablar://level", (e) => handler(e.payload)),
  overlayHint: (handler: (event: OverlayHintEvent) => void): Promise<UnlistenFn> =>
    listen<OverlayHintEvent>("hablar://overlay-hint", (e) => handler(e.payload)),
  /** Every local model, whenever one changes (download progress included). */
  localModels: (handler: (models: LocalModel[]) => void): Promise<UnlistenFn> =>
    listen<LocalModel[]>("hablar://local-models", (e) => handler(e.payload)),
};

/** The model a provider will use with these settings. */
export function modelFor(settings: Settings, provider: Provider): string {
  return settings.models[provider.id]?.trim() || provider.defaultModel;
}
