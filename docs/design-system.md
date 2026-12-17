# Hablar design system

Hablar should feel obvious to someone who has never heard of an API key, and
calm enough to live on screen all day. Everything below serves that.

The tokens live in [`src/styles.css`](../src/styles.css); the components in
[`src/ui`](../src/ui). To see them all without building the app, run `pnpm dev`
and open <http://localhost:1420/preview.html> (see
[contributing](contributing.md)).

## Principles

1. **Show, don't explain.** A moving example beats a paragraph: the onboarding
   scenes type a message, press the keys, flip the switches.
2. **One thing per screen.** Each onboarding step asks for one decision; each
   settings card covers one subject.
3. **Plain words.** "Your key", not "credentials"; "Type it", not "Paste
   mode". Technical options fold away under *Advanced options*.
4. **Evergreen, calm until you speak.** The interface is soft sage paper
   and deep forest ink in light, and deep forest in dark. Green carries the
   brand: sidebar, primary actions, links, and the recording light. Red and
   amber stay reserved for errors and warnings.
5. **Every problem comes with its fix.** An error names what happened in a
   sentence and offers the button that solves it.

## Tokens

### Colour

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `canvas` | `#edf4ef` | `#08130e` | Window background, a soft sage / deep forest canvas with a faint grain |
| `sidebar` | `#124a35` | `#0c1f17` | Evergreen sidebar; onboarding stage |
| `sidebar-text` / `sidebar-text-2` / `sidebar-text-3` | `#f0f8f3` / `#bfd2c9` / `#a9c0b6` | `#edf6f0` / `#bcc7c0` / `#a5b1ab` | Text on the sidebar |
| `surface` | `#ffffff` | `#10241b` | Cards, active navigation |
| `surface-2` | `#f1f7f2` | `#163023` | Fields, hovered rows, chips |
| `border` / `border-strong` | `rgb(12 59 42 / 0.1)` / `0.2` | `rgb(180 235 205 / 0.09)` / `0.18` | Hairlines, field edges |
| `text` / `text-2` / `text-3` | `#10261c` / `#395447` / `#526b5e` | `#edf6f0` / `#b8d0c2` / `#8ba89a` | Primary, secondary, tertiary text |
| `primary` / `on-primary` | `#136b49` / `#ffffff` | `#4ecf90` / `#052013` | Primary buttons and switches |
| `accent` | `#198457` | `#46c486` | Recording light, brand mark, chosen controls, focus ring |
| `accent-text` | `#126043` | `#83e3b2` | Green text and links, dark enough for WCAG AA |
| `on-accent` | `#ffffff` | `#04170d` | Text on an accent fill (buttons, the cloud badge), readable on both |
| `success` | `#17734c` | `#5cd695` | Done, allowed, switches on |
| `warning` | `#9a5a0d` | `#e7b055` | Working, tips |
| `danger` / `danger-text` | `#b3261e` / `#9c211b` | `#ff8f85` / `#ffa39b` | Errors only, never brand accents |
| `ink` / `ink-2` / `on-ink` | `#0d3a29` / `#185440` / `#f2faf5` | `#071b12` / `#0f3222` / `#f2faf5` | Hero card, key card, the dictation pill |

**Tints** colour the icon tiles and stay in the green family so every tile
belongs to the theme: transcription mint, shortcut lime, cleanup sage,
microphone teal, text forest, general stone. Services: Groq lime, OpenAI
mint, Fireworks forest, custom teal, local stone.
Services are shown with an icon and tint, never a borrowed logo; Hablar Cloud,
being Hablar's own, wears the Hablar mark with a cloud badge (`CloudMark`).
`ProviderMark` picks the right one for a service.

### Type

| Role | Font | Size |
| --- | --- | --- |
| Hero (welcome) | Instrument Serif | 44 px (`text-hero`) |
| Page and step titles | Instrument Serif | 32 px (`text-title`) |
| Section titles | Instrument Serif | 22 px (`text-heading`) |
| Interface | Schibsted Grotesk | 14 px body, 13 px hints, 12 px captions |
| Keys, models, times | IBM Plex Mono | 10.5–13 px |

Serif titles may put their second half in *italics* ("Your voice, *typed
anywhere*."). Fonts are bundled, so Hablar looks the same offline.

**Theme**: light and dark follow the system by default; *Settings → General
→ Appearance* can force either (`data-theme` on the root element, which the
tokens and Tailwind's `dark:` variant both honour).

### Shape, depth, motion

- Radius: fields 12 px, cards 18 px (`rounded-card`), hero and stage 22–26 px,
  buttons and pills fully round.
- Depth: `shadow-card` is a hairline; `shadow-raised` lifts the hero, the
  onboarding scenes and anything floating.
- Motion: entrances rise 10 px and fade in over 0.55 s (`rise`), staggered by
  40–60 ms. The voice bars `dance`, the caret blinks, connectors `flow`.
  Everything stops under *Reduce motion*.

## Components (`src/ui`)

| Component | Use |
| --- | --- |
| `LogoMark`, `Wordmark` | The brand. `LogoMark live` moves its bars while listening. |
| `CloudMark` | Hablar Cloud: the mark with a cloud badge, on surface cards. |
| `Button` | `primary` for the one main action of a screen, `secondary` otherwise, `ghost` for skip (onboarding's back is a round arrow `IconButton`), `accent` sparingly. Sizes `sm`, `md`, `lg` (onboarding). |
| `IconButton` | Icon-only actions; always labelled. |
| `Card` | Every group of content. |
| `IconTile` | An icon on its tint, at the head of a section, choice or stat. |
| `Keycaps` | Shortcuts, drawn as physical keys; `pressed` pushes them down, `dark` for ink surfaces. `fn` carries its globe, as on Apple keyboards. |
| `FlowPill` | The dictation pill as drawn inside the app (`idle`, `listening`, `writing`). |
| `Banner` | A message that needs the user, with its actions (`error`, `warning`, `success`, `info`). |
| `StatusDot` | Ready, listening, busy, needs attention. |
| `Stat` | A number worth being proud of. |
| `Chip` | A removable word (vocabulary). |
| `StepDots` | Progress through the onboarding. |
| `PageHeader`, `SectionHeader` | The title of a page; the head of a settings card. |
| `Field`, `Input`, `TextArea`, `Select`, `Toggle`, `Segmented` | Forms. `Field inline` puts the control on the right. |
| `ChoiceCard` | A big radio option with icon, description and optional badge. |
| `Disclosure` | Folds away what most people never need. |

## Layouts

- **Application**: a 236 px sidebar (brand, navigation: Home, History,
  Vocabulary, Settings; a status card showing state, service and shortcut)
  and a centred column up to 700 px wide.
- **Onboarding**: words on the left (title, one decision, the main action at
  the bottom right), a *stage* on the right where the scene plays.
- **The pill**: a deep-forest capsule centred at the bottom of the screen,
  never focusable: a green dot and live bars while listening, a spinner and a
  wave while writing, a few words when something went wrong.

## Icons

The app and tray icons are the Hablar mark: a green tile with a recording dot
and four voice bars. The tray shows a green waveform mark when idle and a
filled green badge while recording.

## Writing

- Speak to the person: "Hold ⌥ Space and speak", "Your words will appear
  here". French uses *vous*.
- Buttons are verbs: *Continue*, *Try again*, *Open settings*.
- Errors say what happened and what to do, in one or two sentences, without
  codes unless the service sent one.
- Every string exists in all 12 languages (`src/i18n/locales`); a test fails
  when they drift apart. Sentences with keycaps are whole strings with a
  `{keys}` placeholder, never pieces glued together, so each language keeps
  its word order.

## Accessibility

- Text meets WCAG AA contrast (4.5:1) on its surfaces in both themes; that is
  why green text uses `accent-text` rather than `accent`.
- Focus is visible everywhere (a green ring; fields use their own).
- Click targets are at least 32 px; icon-only buttons carry labels.
- Animations respect *Reduce motion*.

