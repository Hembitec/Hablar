import { openUrl } from "@tauri-apps/plugin-opener";
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  ClipboardPaste,
  Download,
  Globe,
  Mic,
  RotateCw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useMemo } from "react";
import { LocalBanner } from "../components/LocalModel";
import { useLocalModels, useSize, type LocalModels } from "../components/useLocalModels";
import { usePercent, useUpdate, useUpdateError } from "../components/useUpdate";
import { requestAccessibilityPermission } from "tauri-plugin-macos-permissions-api";
import { joinSentences } from "../i18n";
import { useT } from "../i18n/context";
import { EmptyHistory, HistoryDays } from "../components/HistoryList";
import { KeysSentence } from "../components/KeysSentence";
import { useKeycaps } from "../components/useKeycaps";
import { api, modelFor, type HistoryEntry, type Problem } from "../lib/api";
import { formatDuration, minutesSaved, wordsPerMinute } from "../lib/insights";
import { LANGUAGES } from "../lib/languages";
import { providerName } from "../lib/look";
import { describeProblem, isMicrophoneProblem } from "../lib/problems";
import { useHablar } from "../state";
import { Banner, Button, FlowPill, IconTile, Keycaps, Segmented } from "../ui";

/** Dictations shown on the home page. */
const RECENT = 5;

const CHIP =
  "inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-[12px] font-medium text-text-2 shadow-[inset_0_0_0_1px_var(--border)]";

export function Home({
  openSettings,
  openHistory,
}: {
  openSettings: () => void;
  openHistory: () => void;
}) {
  const { t } = useT();
  const local = useLocalModels();
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? t("home.morning") : hour < 18 ? t("home.afternoon") : t("home.evening");

  return (
    <div className="flex flex-col gap-5">
      <header className="rise flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-title text-text">{greeting}</h1>
          <p className="mt-1.5 text-[14px] text-text-2">{t("home.subtitle")}</p>
        </div>
        <HeaderChips />
      </header>
      <Problems openSettings={openSettings} local={local} />
      <LocalBanner local={local} />
      <UpdateBanner />
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        <div className="flex flex-col lg:col-span-7">
          <Hero />
        </div>
        <div className="flex flex-col lg:col-span-5">
          <Stats />
        </div>
      </div>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <Recent openHistory={openHistory} />
        </div>
        <div className="lg:col-span-4">
          <Pipeline openSettings={openSettings} />
        </div>
      </div>
    </div>
  );
}

/** The microphone and spoken language, said once under the greeting. */
function HeaderChips() {
  const { t } = useT();
  const { settings } = useHablar();
  const language =
    settings.language === "auto"
      ? t("settings.transcription.languageAuto")
      : (LANGUAGES.find((l) => l.code === settings.language)?.name ??
        settings.language.toUpperCase());
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={CHIP}>
        <Mic className="size-3.5 text-accent" />
        {settings.microphone ? t("home.selectedMic") : t("settings.microphone.default")}
      </span>
      <span className={CHIP}>
        <Globe className="size-3.5 text-accent" />
        {language}
      </span>
    </div>
  );
}

/** The one thing to remember, on an ink card. Its pill follows the dictation. */
function Hero() {
  const { t, locale } = useT();
  const { settings, status, update } = useHablar();
  const keys = useKeycaps()(settings.shortcut);

  let title;
  let hint;
  let pill: "idle" | "listening" | "writing" = "idle";
  if (status.state === "recording") {
    title = t("home.listening");
    hint = t("home.listeningHint");
    pill = "listening";
  } else if (status.state === "transcribing") {
    title = t("home.writing");
    hint = " ";
    pill = "writing";
  } else {
    title = (
      <KeysSentence
        text={t(settings.shortcutMode === "toggle" ? "home.pressToSpeak" : "home.holdToSpeak")}
        keys={<Keycaps keys={keys} size="lg" dark />}
      />
    );
    hint = joinSentences(locale, t(`home.hint.${settings.shortcutMode}`), t(`home.hint.${settings.output}`));
  }

  return (
    <section className="rise relative flex h-full flex-col justify-between gap-6 overflow-hidden rounded-[20px] bg-ink p-6 text-on-ink shadow-raised">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-20 size-80 rounded-full bg-[radial-gradient(circle,rgb(var(--accent-rgb)/0.35),transparent_65%)]"
      />
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <span className="text-[10.5px] font-semibold tracking-[0.14em] text-accent uppercase">
          {t("home.studio")}
        </span>
        <Segmented
          tone="ink"
          value={settings.shortcutMode}
          onChange={(mode) => update({ shortcutMode: mode })}
          options={[
            { value: "smart", label: t("settings.shortcut.smart") },
            { value: "hold", label: t("settings.shortcut.hold") },
            { value: "toggle", label: t("settings.shortcut.toggle") },
          ]}
        />
      </div>
      <div className="relative flex flex-col gap-2">
        <h2 className="font-display text-[29px] leading-[1.12] text-on-ink">{title}</h2>
        <p className="max-w-[42ch] text-[13px] leading-relaxed text-on-ink-2">{hint}</p>
      </div>
      <div className="relative flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
        <span className="flex items-center gap-2 text-[12px] text-on-ink-2">
          <Sparkles className="size-4 text-accent" />
          {settings.cleanup.enabled ? t("home.cleanupOn") : t("home.cleanupOff")}
        </span>
        <FlowPill state={pill} />
      </div>
    </section>
  );
}

/**
 * The last dictation's problem, and microphone access the system took away
 * since then, said once in place of a problem the microphone was behind.
 */
function Problems({ openSettings, local }: { openSettings: () => void; local: LocalModels }) {
  const { status, microphone } = useHablar();
  if (status.state !== "idle") return null;
  const denied = microphone === "denied";
  let last = status.problem;
  if (last && isMicrophoneProblem(last)) {
    const allowedAgain = last.kind === "microphoneDenied" && microphone === "granted";
    if (denied || allowedAgain) last = null;
  }
  // A model on its way, here, or failing to arrive says so on its own banner.
  const missing = last?.kind === "transcription" && last.error.kind === "modelMissing";
  if (missing && local.chosen && local.chosen.state.state !== "missing") last = null;
  return (
    <>
      {last && (
        <ProblemBanner problem={last} canRetry={status.canRetry} openSettings={openSettings} local={local} />
      )}
      {denied && (
        <ProblemBanner
          problem={{ kind: "microphoneDenied" }}
          canRetry={false}
          openSettings={openSettings}
          local={local}
        />
      )}
    </>
  );
}

function ProblemBanner({
  problem: shown,
  canRetry,
  openSettings,
  local,
}: {
  problem: Problem;
  canRetry: boolean;
  openSettings: () => void;
  local: LocalModels;
}) {
  const { t } = useT();
  const { info } = useHablar();
  const problem = describeProblem(shown, t("providers.customName"));
  // Linux has no microphone privacy settings to open.
  const microphoneSettings = problem.needsMicrophone && info.platform !== "linux";
  const size = useSize();
  const model = problem.needsModel ? local.chosen : undefined;

  return (
    <Banner
      tone="error"
      actions={
        <>
          {model && (
            <Button size="sm" variant="primary" onClick={() => local.download(model.id)}>
              <Download className="size-3.5" />
              {t("local.downloadSize", { size: size(model.sizeBytes) })}
            </Button>
          )}
          {canRetry && !model && (
            <Button size="sm" variant="primary" onClick={() => api.retryDictation()}>
              <RotateCw className="size-3.5" />
              {t("problems.retry")}
            </Button>
          )}
          {problem.needsSettings && (
            <Button size="sm" onClick={openSettings}>
              {t("problems.openSettings")}
            </Button>
          )}
          {problem.needsAccessibility && (
            <Button size="sm" onClick={() => requestAccessibilityPermission()}>
              {t("problems.openAccessibility")}
            </Button>
          )}
          {microphoneSettings && (
            <Button size="sm" onClick={() => api.openMicrophoneSettings()}>
              {t("problems.openMicrophone")}
            </Button>
          )}
        </>
      }
    >
      {t(problem.key, problem.params)}
    </Banner>
  );
}

/** A newer Hablar, quietly offered; the download and restart follow here. */
const RELEASES = "https://github.com/Hembitec/Hablar/releases";

function UpdateBanner() {
  const { t } = useT();
  const { status, install } = useUpdate();
  const explain = useUpdateError();
  const percent = usePercent();

  switch (status.state) {
    case "available":
      return (
        <Banner
          tone="info"
          actions={
            <>
              <Button size="sm" variant="primary" onClick={install}>
                <Download className="size-3.5" />
                {t("updates.update")}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => openUrl(`${RELEASES}/tag/v${status.version}`)}>
                {t("updates.whatsNew")}
                <ArrowUpRight className="size-3.5" />
              </Button>
            </>
          }
        >
          {t("updates.available", { version: status.version })}
        </Banner>
      );
    case "downloading":
      return (
        <Banner tone="info">
          <span className="flex flex-col gap-2">
            <span className="flex items-baseline justify-between gap-3">
              {t("updates.downloading", { version: status.version })}
              {status.progress !== null && (
                <span className="text-[12.5px] text-text-2 tabular-nums">{percent(status.progress)}</span>
              )}
            </span>
            <span className="block h-1.5 overflow-hidden rounded-full bg-text/10">
              <span
                className="block h-full rounded-full bg-text transition-[width] duration-200"
                style={{ width: `${Math.round((status.progress ?? 0) * 100)}%` }}
              />
            </span>
          </span>
        </Banner>
      );
    case "restarting":
      return (
        <Banner tone="info">
          {status.waiting
            ? t("updates.waiting", { version: status.version })
            : t("updates.restarting")}
        </Banner>
      );
    case "failed":
      // A failed check is for the settings; a failed install can be retried here.
      if (!status.version) return null;
      return (
        <Banner
          tone="error"
          actions={
            <Button size="sm" onClick={install}>
              <RotateCw className="size-3.5" />
              {t("problems.retry")}
            </Button>
          }
        >
          {explain(status.error)}
        </Banner>
      );
    default:
      return null;
  }
}

function Stats() {
  const { t, locale } = useT();
  const { stats, history } = useHablar();
  const number = new Intl.NumberFormat(locale);
  const speed = wordsPerMinute(stats);
  return (
    <section className="rise flex h-full flex-col justify-between gap-5 rounded-card bg-surface p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[10.5px] font-semibold tracking-[0.12em] text-text-3 uppercase">
            {t("home.stats.words")}
          </span>
          <span className="font-display text-[38px] leading-none text-text tabular-nums">
            {number.format(stats.words)}
          </span>
        </div>
        <IconTile icon={TrendingUp} tint="mint" />
      </div>
      <WeekBars history={history} />
      <div className="grid grid-cols-2 gap-4 border-t border-border pt-4">
        <div className="flex flex-col gap-1">
          <span className="font-display text-[19px] leading-none text-text tabular-nums">
            {formatDuration(minutesSaved(stats), locale)}
          </span>
          <span className="text-[12px] text-text-3">{t("home.stats.saved")}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="font-display text-[19px] leading-none text-text tabular-nums">
            {speed ? number.format(speed) : "-"}
          </span>
          <span className="text-[12px] text-text-3">{t("home.stats.speed")}</span>
        </div>
      </div>
    </section>
  );
}

/** This week's dictations, from the history's timestamps: one bar per day. */
function WeekBars({ history }: { history: HistoryEntry[] }) {
  const { locale } = useT();
  const days = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const day = 86_400_000;
    return Array.from({ length: 7 }, (_, i) => {
      const from = start.getTime() - (6 - i) * day;
      const words = history
        .filter((entry) => entry.id >= from && entry.id < from + day)
        .reduce((n, entry) => n + entry.text.trim().split(/\s+/).filter(Boolean).length, 0);
      return { from, words };
    });
  }, [history]);
  const max = Math.max(1, ...days.map((d) => d.words));
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
  return (
    <div className="flex h-24 items-end justify-between gap-2" aria-hidden="true">
      {days.map((d) => (
        <div key={d.from} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          <div
            className={`w-full rounded-sm ${d.words > 0 && d.words === max ? "bg-accent" : "bg-surface-2"}`}
            style={{ height: `${Math.max(6, Math.round((d.words / max) * 64))}px` }}
          />
          <span className="font-mono text-[9.5px] text-text-3">{weekday.format(d.from)}</span>
        </div>
      ))}
    </div>
  );
}

/** What happens to each dictation, from microphone to text, in one glance. */
function Pipeline({ openSettings }: { openSettings: () => void }) {
  const { t } = useT();
  const { settings, provider, info } = useHablar();
  const mac = info.platform === "macos";
  const output = {
    paste: "settings.output.paste",
    copy: "settings.output.copy",
    pasteAndCopy: "settings.output.pasteAndCopy",
  }[settings.output];
  const rows = [
    {
      icon: Mic,
      title: t("home.pipeline.capture"),
      detail: settings.microphone ? t("home.selectedMic") : t("settings.microphone.default"),
    },
    {
      icon: AudioLines,
      title: t("home.pipeline.transcribe"),
      detail: `${providerName(provider, t)} · ${provider ? modelFor(settings, provider) : ""}`,
    },
    {
      icon: Sparkles,
      title: t("home.pipeline.cleanup"),
      detail: settings.cleanup.enabled ? settings.cleanup.model : t("home.off"),
    },
    {
      icon: ClipboardPaste,
      title: t("home.pipeline.output"),
      detail: mac
        ? t(output)
        : `${t(output)} (${settings.pasteChord === "ctrlV" ? "Ctrl+V" : "Ctrl+Shift+V"})`,
    },
  ];
  return (
    <aside className="rise flex flex-col gap-4 rounded-card bg-surface p-5 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-heading text-text">{t("home.pipeline.title")}</h2>
        <button
          type="button"
          onClick={openSettings}
          className="text-[12px] font-medium text-accent-text hover:underline"
        >
          {t("home.pipeline.configure")}
        </button>
      </div>
      <ol className="flex flex-col gap-4">
        {rows.map(({ icon: Icon, title, detail }) => (
          <li key={title} className="flex items-start gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-accent">
              <Icon className="size-4" strokeWidth={1.9} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-[13px] font-medium text-text">{title}</span>
              <span className="truncate text-[12px] text-text-3" title={detail}>
                {detail}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </aside>
  );
}

/** The last few dictations; the History page has them all. */
function Recent({ openHistory }: { openHistory: () => void }) {
  const { t } = useT();
  const { history } = useHablar();

  return (
    <section className="rise flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-heading text-text">{t("home.recent")}</h2>
        {history.length > 0 && (
          <Button size="sm" variant="ghost" onClick={openHistory}>
            {t("home.seeAll")}
            <ArrowRight className="size-3.5" />
          </Button>
        )}
      </div>
      {history.length === 0 ? (
        <EmptyHistory>
          <p className="text-[14px] font-medium text-text">{t("home.empty")}</p>
          <p className="mt-1 text-[13px] text-text-3">{t("home.emptyHint")}</p>
        </EmptyHistory>
      ) : (
        <HistoryDays entries={history.slice(0, RECENT)} clamp />
      )}
    </section>
  );
}
