<div align="center">

<a href="https://github.com/Hembitec/Hablar"><img src="src-tauri/icons/128x128@2x.png" width="96" height="96" alt="Hablar app icon" /></a>

# Hablar

**Open-source voice dictation for Mac, Windows and Linux.**<br />
Hold a shortcut, speak, let go: your words are typed in any app.

[![Latest release](https://img.shields.io/github/v/release/Hembitec/Hablar?include_prereleases&sort=semver&label=release)](https://github.com/Hembitec/Hablar/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/Hembitec/Hablar/ci.yml?branch=main&label=CI)](https://github.com/Hembitec/Hablar/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Platforms: macOS, Windows, Linux](https://img.shields.io/badge/platforms-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey)](#install)
[![Built with Tauri 2](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen)](docs/contributing.md)

[**Download**](https://github.com/Hembitec/Hablar/releases) · [**Docs**](docs/) · [**Contributing**](docs/contributing.md) · [Français](README.fr.md)

</div>

## What is Hablar?

Hablar is a free, open-source dictation app for your desktop: **voice typing that works in every app**, whether it's your email, chat, documents, browser or code editor. Hold a shortcut, speak naturally, let go. Hablar transcribes your speech, on your computer or with a speech-to-text service, and types the text where your cursor is.

You choose who transcribes: **this computer**, private and offline, with a choice of small local models to download; or your own API key at **Groq**, **Google** or **Deepgram** (each with free access to start), or **your own server**, which stays on your computer. No telemetry.

Looking for an open-source alternative to Wispr Flow, SuperWhisper or your system's built-in dictation, one that works the same on macOS, Windows and Linux? That's what Hablar is for.

## How it works

1. **Hold** <kbd>fn</kbd> on macOS, or <kbd>Ctrl</kbd> + <kbd>Space</kbd> on Windows and Linux, and speak. A small pill at the bottom of the screen shows your voice level.
2. **Let go.** Hablar trims the silence and transcribes only your speech, on your computer or at the service you picked.
3. **Done.** The text is typed where your cursor is, and your clipboard is put back the way it was. Prefer to keep it? Choose **Type it and copy it** in Settings.

A quick tap instead of a hold keeps listening until your next press. You can click and switch windows while you speak: the text goes where your cursor is when you let go. Press <kbd>Esc</kbd> twice to cancel. You can change the shortcut in Settings.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/home-dark.webp" />
    <img src="docs/images/home-light.webp" width="760" alt="Hablar home screen: hold fn and speak, with words dictated, time saved and recent dictations" />
  </picture>
</p>

## Features

| Feature | What it does |
| --- | --- |
| **Works in any app** | Types into the focused window and puts your clipboard back, leaves the text on the clipboard too, or only copies it: your choice. |
| **One shortcut, three modes** | Smart (hold to talk, tap to keep listening), hold, or toggle. On macOS a single key such as fn or right ⌘; on Windows right Ctrl, right Alt, right Shift or Caps Lock; anywhere, your own key combination. |
| **Never sends silence** | Whisper models invent text on silent audio ("Thank you."), so recordings without speech never leave your machine. |
| **Runs on your computer too** | Transcribe offline, for free, with a model downloaded once. Nothing leaves your machine. |
| **Use a model you already have** | Hablar scans your computer for GGUF models (from HEX, Handy, Downloads, Documents or Desktop) and offers them right in onboarding and Settings, so you don't download the same model twice. You can also pick a file yourself. |
| **Vocabulary hints** | Names, brands and jargon come out spelled right. |
| **Optional AI cleanup** | An OpenAI-compatible language model of your choice removes filler words and fixes punctuation, with an instruction you can edit. Off by default. |
| **Searchable history** | Find any dictation and paste or copy it again, for when it landed in the wrong window. Retry when the network failed. |
| **Guided setup** | Download the model or paste your key, then try your first dictation. About two minutes. |
| **Menu bar and tray** | Start a dictation, paste or copy the last transcript, open the history. Can start at login. |
| **31 spoken languages** | Auto-detect, or pick yours for faster, more accurate results. |
| **Light or dark** | Or follow your system. The interface speaks 12 languages. |
| **Your microphone** | Use the system default or pick one. Sound cues can be turned off. |
| **Updates itself** | New versions install themselves between two dictations. |

## Speech-to-text providers and pricing

Hablar is free. It transcribes on your computer, or with a hosted speech service that you pay directly, at its own rates. Hablar takes no cut. Groq, Google and Deepgram all offer free access to get started.

| Provider | Default model | Free access | API key |
| --- | --- | --- | --- |
| **Groq** (default) | `whisper-large-v3-turbo` | Free sign-up, generous daily quota | [console.groq.com/keys](https://console.groq.com/keys) |
| **Google** | `gemini-transcribe-1` | Free tier (30 RPM, 300 requests/day; free-tier audio is used to improve Google's products) | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| **Deepgram** | `nova-3` | $200 free credit, no card required, no expiry | [console.deepgram.com](https://console.deepgram.com/signup?jump=keys) |
| **Your own server** | `whisper-1` | Free, self-hosted | Optional. Works with [speaches](https://github.com/speaches-ai/speaches), [LocalAI](https://localai.io) and other OpenAI-compatible servers. |

You can type any other model a provider serves in Settings, and switch providers at any time: each one keeps its own key.

### On this computer

Choose **On this computer** and Hablar transcribes locally, with [transcribe.cpp](https://github.com/handy-computer/transcribe.cpp): nothing is sent anywhere, it works offline, and it costs nothing. Pick the model that suits your computer and languages:

| Model | Size | Languages | Vocabulary hints |
| --- | --- | --- | --- |
| **Cohere Transcribe 2.0 Nano** (default: light and fast, ideal for laptops) | 528 MB | 14 languages | No |
| **Parakeet Ultra** (fastest on Apple Silicon) | 740 MB | 25 European languages | No |
| **Whisper Large v3 Turbo** (all languages, vocabulary hints) | 620 MB | All languages | Yes |

It uses your computer's power, so it can be slower while the computer is busy, and it's a little less accurate than cloud transcription services. Models come from [Hugging Face](https://huggingface.co/handy-computer), pinned to an exact version and checked against their SHA-256 fingerprint before use.

Already downloaded a speech model for another app, such as HEX or Handy? **Use a model already on this computer** scans for those GGUF files in onboarding and in Settings → Transcription, and uses one where it is instead of downloading the same model again. It only points at the file; it never modifies or deletes it.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/settings-dark.webp" />
    <img src="docs/images/settings-light.webp" width="600" alt="Hablar settings: choose On this computer and pick a local model, or connect Groq, OpenAI, Fireworks or your own server" />
  </picture>
</p>

## Install

### Download

| Platform | Latest version |
| --- | --- |
| macOS 11 or later (Apple Silicon and Intel) | [Hablar-macOS.dmg](https://github.com/Hembitec/Hablar/releases/latest/download/Hablar-macOS.dmg), universal, not notarized |
| Windows 10 and 11 | [Installer (.exe)](https://github.com/Hembitec/Hablar/releases/latest/download/Hablar-Windows-x64-setup.exe) or [.msi](https://github.com/Hembitec/Hablar/releases/latest/download/Hablar-Windows-x64.msi) |
| Linux (x64) | [.AppImage](https://github.com/Hembitec/Hablar/releases/latest/download/Hablar-Linux-x86_64.AppImage), [.deb](https://github.com/Hembitec/Hablar/releases/latest/download/Hablar-Linux-amd64.deb) or [.rpm](https://github.com/Hembitec/Hablar/releases/latest/download/Hablar-Linux-x86_64.rpm) |

**Heads up:** the downloads are **not signed by Apple or Microsoft** yet, so macOS Gatekeeper and Windows SmartScreen will warn you the first time (see [Troubleshooting](#troubleshooting)). In-app updates are signed with the project's own updater key and work.

Hablar checks GitHub for a new version at launch and every few hours, and installs it between two dictations. Updates must carry the project's signature, or Hablar refuses them. The `.rpm` is the exception: install new versions from here.

Every download can be checked against the `SHA256SUMS` file attached to the release: run `sha256sum -c SHA256SUMS` on macOS or Linux, or compare `Get-FileHash` on Windows.

### Build from source

Requires [Rust](https://rustup.rs) 1.88+, [Node.js](https://nodejs.org) 20+ and [pnpm](https://pnpm.io) 10.

```sh
git clone https://github.com/Hembitec/Hablar.git
cd Hablar
pnpm install
pnpm tauri dev      # run in development
pnpm tauri build    # build an installer for your platform
```

On Linux, also install the [Tauri prerequisites](https://tauri.app/start/prerequisites/#linux) and `libasound2-dev libpulse-dev libxtst-dev libxkbcommon-dev`. To work on the interface alone, run `pnpm dev` and open <http://localhost:1420/preview.html>: no Rust build needed. More in [docs/contributing.md](docs/contributing.md).

## Troubleshooting

<details>
<summary><b>macOS won't open the app</b></summary>

The current build is unsigned and not notarized, so Gatekeeper blocks it the first time: right-click the app in Finder and choose **Open** (or run `xattr -dr com.apple.quarantine /Applications/Hablar.app`), then allow it under **System Settings → Privacy & Security**.

Hablar also asks for **Microphone** (to hear you) and **Accessibility** (to type the text for you), and only listens while you dictate. If nothing is typed, check both under **System Settings → Privacy & Security**.

</details>

<details>
<summary><b>Windows SmartScreen warning</b></summary>

The current builds are unsigned, so SmartScreen warns about an unknown publisher: click **More info → Run anyway**. You can check the installer against `SHA256SUMS` first.

</details>

<details>
<summary><b>Linux: the shortcut or the paste doesn't work</b></summary>

Global shortcuts work on X11. On Wayland, bind a shortcut in your desktop settings to this command:

```sh
hablar --toggle
```

Pasting on Wayland uses `wtype` or `ydotool` when one of them is installed. Otherwise, the text stays on your clipboard for you to paste.

If the AppImage doesn't start, make it executable (`chmod +x`) and check that FUSE is installed; `--appimage-extract-and-run` works without it.

</details>

<details>
<summary><b>Updates don't install</b></summary>

If you still run an older unsigned build (0.2.0), in-app updates are off in it: install the latest version once from the [Releases page](https://github.com/Hembitec/Hablar/releases) over the old one. From 0.2.1 on, Hablar updates itself; the `.rpm` is always updated from the Releases page.

</details>

<details>
<summary><b>A model on this computer won't load</b></summary>

**Use a model already on this computer** accepts GGUF files (and Whisper `.bin` files), but the engine only runs the architectures it supports: Cohere Transcribe 2, Whisper and Parakeet. A model from another family can be listed, then refused when it loads. Hablar's own three models always work: pick one under **On this computer → Models you can download**.

</details>

<details>
<summary><b>Where is the log?</b></summary>

**Settings → About → Show log file** opens it. Nothing is sent anywhere automatically.

</details>

## Privacy

- Audio is recorded only while you dictate and sent only to the provider you picked; on this computer, it isn't sent at all. It is never written to disk, except a dictation that couldn't be sent (no connection, say): its audio is kept on this computer, readable only by your user account, until it's sent or you delete it, for 7 days at most. If the service you picked fails and a model is ready on this computer, the dictation is transcribed locally instead of being lost.
- Recordings without speech are never sent.
- Your API key and settings live in a local file that only your user account can read.
- Your transcripts (the last 5,000) stay on your computer so you can search and copy them again. Clear them anytime.
- No analytics, no telemetry. Your audio goes only to the service you picked: your provider directly. On this computer, it goes nowhere: Hablar only connects to Hugging Face once, to download the model.
- Hablar checks GitHub for new versions and downloads them from there (packagers can turn that off with `HABLAR_DISABLE_UPDATER=1`).
- **Settings → About → Show log file** opens Hablar's technical log in your file manager, for troubleshooting. Nothing is sent automatically.
- **Optional AI cleanup**: when you turn it on, each transcript is sent to the cleanup service you configure (an OpenAI-compatible language model, which you pay directly). Hablar still collects nothing.
- What a provider does with your audio is set by its own policy. With your own server, nothing leaves your network.

## Languages

**Spoken:** Hablar detects the language you speak, or you can pick one of 31: English, French, Spanish, German, Italian, Portuguese, Dutch, Breton, Catalan, Basque, Polish, Czech, Romanian, Hungarian, Swedish, Danish, Norwegian, Finnish, Greek, Turkish, Ukrainian, Russian, Arabic, Hebrew, Hindi, Indonesian, Vietnamese, Thai, Chinese, Japanese and Korean. Accuracy depends on the provider and model. On this computer, Cohere Transcribe 2.0 Nano is recommended for its 14 languages, Parakeet Ultra knows 25 European languages, and Whisper Large v3 Turbo handles all the others (and uses your vocabulary).

**Interface:** English, French, Spanish, German, Italian, Portuguese, Dutch, Polish, Turkish, Japanese, Chinese and Korean. [Add yours](docs/contributing.md#conventions).

## FAQ

<details>
<summary><b>Is Hablar free?</b></summary>

Yes. The app is free and open source under the MIT licence. You connect it to your own account at a speech-to-text service and pay that service directly, at its own rates; Groq offers free sign-up to get you started. Transcribing on this computer costs nothing at all.

</details>

<details>
<summary><b>Which provider should I choose?</b></summary>

On this computer if you want privacy and offline use, and don't mind a little less accuracy. With your own key, Groq is the default: it runs Whisper large-v3 turbo, answers fast and has free sign-up. Google's Gemini Transcribe has a free tier (its free-tier audio is used to improve Google's products), and Deepgram's Nova 3 comes with $200 of free credit that doesn't expire. Or use your own server for full control. You can switch at any time in Settings.

</details>

<details>
<summary><b>Does it work offline?</b></summary>

Yes, if you choose **On this computer**: after a one-time model download, transcription happens on your computer, without the internet. The other services need a connection, unless you run an OpenAI-compatible server on your own network (speaches, LocalAI…).

</details>

<details>
<summary><b>How is it different from Wispr Flow, SuperWhisper or macOS Dictation?</b></summary>

Same idea: talk instead of type, in any app. Hablar's take: the code is open (MIT), the app is free, it runs on macOS, Windows and Linux, and you choose who transcribes your voice: your own computer, offline, or Groq, OpenAI, Fireworks or a server you run yourself. Hablar types what you said; it doesn't rewrite it.

</details>

<details>
<summary><b>Is my voice stored or used to train models?</b></summary>

Hablar doesn't keep your audio, except a dictation that couldn't be sent: that one waits on your computer until it's sent or you delete it, for 7 days at most. Otherwise it keeps only the text of your dictations, which you can clear at any time. What the provider does with the audio depends on its own policy, so give it a read before you choose. On this computer, there is no provider: the audio stays with you.

</details>

## Contributing

Bug reports, translations and pull requests are welcome. Start with [docs/contributing.md](docs/contributing.md) (setup, checks, conventions), then read the [architecture](docs/architecture.md) and the [design system](docs/design-system.md). Hablar aims to stay small and obvious: before adding a setting, ask whether a better default would do.

- [Report a bug](https://github.com/Hembitec/Hablar/issues/new?template=bug_report.yml)
- [Suggest an improvement](https://github.com/Hembitec/Hablar/issues/new?template=feature_request.yml)
- Found a security issue? See [SECURITY.md](SECURITY.md).
- Anything else: [open an issue](https://github.com/Hembitec/Hablar/issues)

If Hablar saves you some typing, a star helps other people find it.

## Credits

Hablar is a fork of [Parler](https://github.com/Synapsr/Parler), the open-source dictation app built by Synapsr and its contributors. We're grateful for the foundation they gave us: the dictation engine, the interface and the cross-platform desktop integration. We're shaping Hablar our own way from there: Groq by default, a refreshed interface, no Cloud service. Third-party notices are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## License

[MIT](LICENSE) © Hembitec

