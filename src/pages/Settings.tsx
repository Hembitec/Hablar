import {
  ArrowUpRight,
  AudioLines,
  Check,
  ClipboardCopy,
  Download,
  Eye,
  EyeOff,
  Info,
  Keyboard,
  Mic,
  NotebookPen,
  SlidersHorizontal,
  Sparkles,
  Type,
} from "lucide-react";
import { disable, enable, isEnabled } from "@tauri-apps/plugin-autostart";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect, useState, type ReactNode } from "react";
import { ImportedModelPanel } from "../components/ImportedModelPanel";
import { LocalModelCard } from "../components/LocalModel";
import { useKeycaps } from "../components/useKeycaps";
import { useLocalModels, useSize, type LocalModels } from "../components/useLocalModels";
import { ShortcutField } from "../components/ShortcutField";
import { usePercent, useUpdate, useUpdateError } from "../components/useUpdate";
import { useProviderForm, type Check as TestCheck } from "../components/useProviderForm";
import { useT } from "../i18n/context";
import { LOCALES } from "../i18n";
import {
  api,
  LOCAL,
  type Cleanup,
  type Microphone,
  type Output,
  type PasteChord,
  type ShortcutMode,
  type Theme,
  type TranscribeError,
  type UiLanguage,
} from "../lib/api";
import { LANGUAGES } from "../lib/languages";
import { providerName } from "../lib/look";
import { describeProblem } from "../lib/problems";
import { useHablar } from "../state";
import {
  Banner,
  Button,
  Card,
  Disclosure,
  Field,
  Input,
  Keycaps,
  PageHeader,
  SectionCard,
  Segmented,
  StatusDot,
  Select,
  TextArea,
  Toggle,
  type Tint,
} from "../ui";
import type { LucideIcon } from "lucide-react";

const REPOSITORY = "https://github.com/Hembitec/Hablar";

const SECTIONS = [
  { id: "transcription", title: "settings.transcription.title" },
  { id: "microphone", title: "settings.microphone.title" },
  { id: "shortcut", title: "settings.shortcut.title" },
  { id: "output", title: "settings.output.title" },
  { id: "cleanup", title: "settings.cleanup.title" },
  { id: "vocabulary", title: "vocabulary.title" },
  { id: "general", title: "settings.general.title" },
  { id: "about", title: "settings.about.title" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

/** A titled settings card, with the rows inside separated by hairlines. */
function Section({
  id,
  icon,
  tint,
  title,
  description,
  actions,
  children,
  delay = 0,
}: {
  id: SectionId;
  icon: LucideIcon;
  tint: Tint;
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  delay?: number;
}) {
  return (
    <div id={id} className="rise scroll-mt-28" style={{ animationDelay: `${delay}ms` }}>
      <SectionCard icon={icon} tint={tint} title={title} description={description} actions={actions}>
        <div className="flex flex-col divide-y divide-border">{children}</div>
      </SectionCard>
    </div>
  );
}

/**
 * A single, calm column of settings with a sticky jump bar: every feature is
 * one click away, and the important controls are visible without hunting in
 * accordions.
 */
export function SettingsPage({ openVocabulary }: { openVocabulary?: () => void }) {
  const { t } = useT();
  const [active, setActive] = useState<SectionId>("transcription");

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id as SectionId);
      },
      { rootMargin: "-120px 0px -60% 0px" },
    );
    for (const section of SECTIONS) {
      const element = document.getElementById(section.id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, []);

  const jump = (id: SectionId) => {
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="mx-auto flex w-full max-w-[820px] flex-col gap-5">
      <header className="rise flex flex-wrap items-end justify-between gap-3">
        <PageHeader title={t("settings.title")} subtitle={t("settings.subtitle")} />
        <span className="mb-6 inline-flex items-center gap-1.5 self-start rounded-full bg-surface px-3 py-1.5 font-mono text-[11.5px] text-text-3 shadow-[inset_0_0_0_1px_var(--border)]">
          <Check className="size-3.5 text-success" />
          {t("settings.savedLocally")}
        </span>
      </header>

      {/* Sticky jump bar: no card is ever more than a tap away. */}
      <nav
        aria-label={t("settings.title")}
        className="sticky top-11 z-10 -mx-2 flex gap-1.5 overflow-x-auto rounded-2xl bg-canvas/90 px-2 py-2 backdrop-blur-md"
      >
        {SECTIONS.map((section) => (
          <button
            key={section.id}
            type="button"
            onClick={() => jump(section.id)}
            aria-current={active === section.id ? "true" : undefined}
            className={`h-8 shrink-0 rounded-full px-3 text-[12px] font-medium whitespace-nowrap transition-colors ${
              active === section.id
                ? "bg-primary text-on-primary"
                : "bg-surface text-text-2 shadow-[inset_0_0_0_1px_var(--border)] hover:text-text"
            }`}
          >
            {t(section.title)}
          </button>
        ))}
      </nav>

      <QuickCheck jump={jump} />
      <Transcription />
      <MicrophoneSection />
      <Shortcut />
      <TextSection />
      <CleanupSection />
      <VocabularySummary openVocabulary={openVocabulary} />
      <General />
      <About />
    </div>
  );
}

/** The state of the app in one look, with a real check of the current setup. */
function QuickCheck({ jump }: { jump: (id: SectionId) => void }) {
  const { t } = useT();
  const { settings, provider, microphone, status } = useHablar();
  const local = useLocalModels();
  const toKeys = useKeycaps();
  const [check, setCheck] = useState<TestCheck>({ state: "idle" });

  const test = async () => {
    setCheck({ state: "checking" });
    try {
      await api.testProvider(settings);
      setCheck({ state: "ok" });
    } catch (error) {
      const text = describeProblem(
        { kind: "transcription", error: error as TranscribeError },
        t("providers.customName"),
      );
      setCheck({ state: "failed", message: t(text.key, text.params) });
    }
  };

  const micText =
    microphone === "granted"
      ? t("settings.quick.micAllowed")
      : microphone === "denied"
        ? t("settings.quick.micDenied")
        : t("settings.quick.micUnknown");
  const problem = status.problem
    ? describeProblem(status.problem, t("providers.customName"))
    : null;
  const missingKey =
    (provider?.requiresApiKey ?? false) && !settings.apiKeys[settings.provider]?.trim();
  const modelState = settings.provider === LOCAL ? local.chosen?.state.state : undefined;
  const modelMissing =
    modelState !== undefined && modelState !== "ready" && modelState !== "downloading" && modelState !== "verifying";
  const attention = Boolean(problem || missingKey || modelMissing || microphone === "denied");
  const statusLabel =
    status.state === "recording"
      ? t("status.listening")
      : status.state === "transcribing"
        ? t("status.writing")
        : modelState === "downloading" || modelState === "verifying"
          ? t("status.downloading")
          : attention
            ? t("status.attention")
            : t("status.ready");
  const statusTone = statusLabel === t("status.listening")
    ? "listening"
    : status.state === "transcribing" || statusLabel === t("status.downloading")
      ? "busy"
      : attention
        ? "attention"
        : "ready";
  const service = provider ? providerName(provider, t) : "—";
  const model =
    settings.provider === LOCAL
      ? (local.chosen?.name ?? service)
      : settings.models[settings.provider]?.trim() || provider?.defaultModel || "";

  return (
    <Card className="rise flex flex-col gap-3.5 px-5 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-[13.5px] font-semibold text-text">{t("settings.quick.title")}</h2>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-[11.5px] font-medium text-text-2">
          <StatusDot tone={statusTone} />
          {statusLabel}
        </span>
        {settings.cleanup.enabled && (
          <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-medium text-accent-text">
            {t("nav.aiCleanup")}
          </span>
        )}
        <div className="flex-1" />
        <Button size="sm" onClick={test} busy={check.state === "checking"}>
          {t("settings.quick.test")}
        </Button>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2.5">
        <button type="button" onClick={() => jump("transcription")} className="text-left hover:opacity-80">
          <div className="text-[11px] font-medium tracking-wide text-text-3 uppercase">
            {t("settings.transcription.title")}
          </div>
          <div className="text-[13px] font-medium text-text">
            {service}
            {model && <span className="font-normal text-text-2"> · {model}</span>}
          </div>
        </button>
        <button type="button" onClick={() => jump("shortcut")} className="text-left hover:opacity-80">
          <div className="text-[11px] font-medium tracking-wide text-text-3 uppercase">
            {t("settings.shortcut.title")}
          </div>
          <div className="mt-0.5">
            <Keycaps keys={toKeys(settings.shortcut)} size="sm" />
          </div>
        </button>
        <button type="button" onClick={() => jump("microphone")} className="text-left hover:opacity-80">
          <div className="text-[11px] font-medium tracking-wide text-text-3 uppercase">
            {t("settings.microphone.title")}
          </div>
          <div className="text-[13px] font-medium text-text">{micText}</div>
        </button>
      </div>
      {problem && <Banner tone="warning">{t(problem.key, problem.params)}</Banner>}
      {check.state === "ok" && <Banner tone="success">{t("common.works")}</Banner>}
      {check.state === "failed" && <Banner tone="error">{check.message}</Banner>}
    </Card>
  );
}

const MODEL_HINTS: Record<string, string> = {
  "cohere-transcribe-2.0-nano": "local.hints.nano",
  "parakeet-ultra": "local.hints.parakeet",
  "whisper-large-v3-turbo": "local.hints.whisper",
};

function Transcription() {
  const { t } = useT();
  const { settings, providers, update } = useHablar();
  const form = useProviderForm();
  const local = useLocalModels();
  const [revealed, setRevealed] = useState(false);
  const [check, setCheck] = useState<TestCheck>({ state: "idle" });
  const provider = form.provider;
  if (!provider) return null;
  const custom = provider.id === "custom";
  const onLocal = provider.id === LOCAL;
  // On this computer first, then the services that take a key.
  const ordered = [
    ...providers.filter((p) => p.id === LOCAL),
    ...providers.filter((p) => p.id !== LOCAL),
  ];

  return (
    <Section
      id="transcription"
      icon={AudioLines}
      tint="mint"
      title={t("settings.transcription.title")}
      description={t("settings.transcription.what")}
    >
      <Field label={t("settings.transcription.provider")}>
        <Select value={settings.provider} onChange={(e) => update({ provider: e.target.value })}>
          {ordered.map((p) => (
            <option key={p.id} value={p.id}>
              {providerName(p, t)}
            </option>
          ))}
        </Select>
      </Field>

      {custom && (
        <Field label={t("settings.transcription.baseUrl")} hint={t("settings.transcription.baseUrlHint")}>
          <Input
            value={form.baseUrl}
            onChange={(e) => form.setBaseUrl(e.target.value)}
            onBlur={() => form.save()}
            placeholder="http://localhost:8000/v1"
            className="font-mono text-[13px]"
          />
        </Field>
      )}

      {onLocal ? (
        <>
          <Field label={t("local.catalog")} hint={t("local.pickHint")}>
            <div className="flex flex-col gap-2.5">
              {local.models
                .filter((m) => !m.imported)
                .map((model) => (
                  <LocalModelCard
                    key={model.id}
                    local={local}
                    model={model}
                    inset
                    showBackend
                    selected={local.chosen?.id === model.id}
                    hint={MODEL_HINTS[model.id] ? t(MODEL_HINTS[model.id]) : undefined}
                  />
                ))}
            </div>
            {local.chosen && local.chosen.state.state === "ready" && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  onClick={async () => {
                    setCheck({ state: "checking" });
                    try {
                      await api.testProvider(settings);
                      setCheck({ state: "ok" });
                    } catch (error) {
                      const text = describeProblem(
                        { kind: "transcription", error: error as TranscribeError },
                        t("providers.customName"),
                      );
                      setCheck({ state: "failed", message: t(text.key, text.params) });
                    }
                  }}
                  busy={check.state === "checking"}
                >
                  {t("common.test")}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => local.remove(local.chosen!.id)}>
                  {t("common.delete")}
                </Button>
              </div>
            )}
            {check.state === "ok" && <Banner tone="success">{t("common.works")}</Banner>}
            {check.state === "failed" && <Banner tone="error">{check.message}</Banner>}
          </Field>
          <ImportedModelPanel local={local} />
          {local.chosen && (
            <div className="py-3.5 last:pb-0">
              <Disclosure label={t("settings.transcription.advanced")}>
                <LocalAdvanced local={local} />
              </Disclosure>
            </div>
          )}
        </>
      ) : (
        <>
          <Field
            label={t("settings.transcription.apiKey")}
            hint={
              provider.apiKeyUrl && (
                <button
                  type="button"
                  onClick={() => openUrl(provider.apiKeyUrl!)}
                  className="inline-flex items-center gap-0.5 font-medium text-accent-text hover:underline"
                >
                  {t("settings.transcription.getKey")}
                  <ArrowUpRight className="size-3.5" />
                </button>
              )
            }
          >
            <div className="flex flex-wrap gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  type={revealed ? "text" : "password"}
                  value={form.key}
                  onChange={(e) => form.setKey(e.target.value)}
                  onBlur={() => form.save()}
                  placeholder={
                    custom
                      ? t("settings.transcription.apiKeyOptional")
                      : t("settings.transcription.apiKeyPlaceholder")
                  }
                  className="font-mono text-[13px]"
                  trailing={
                    <button
                      type="button"
                      onClick={() => setRevealed((r) => !r)}
                      aria-label={revealed ? t("common.hide") : t("common.show")}
                      className="flex size-8 items-center justify-center rounded-lg text-text-3 hover:text-text"
                    >
                      {revealed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  }
                />
              </div>
              <Button
                className="h-11"
                onClick={() => form.verify()}
                busy={form.check.state === "checking"}
                disabled={form.needsKey}
              >
                {form.check.state === "checking" ? t("common.testing") : t("common.test")}
              </Button>
            </div>
            {form.check.state === "ok" && <Banner tone="success">{t("common.works")}</Banner>}
            {form.check.state === "failed" && <Banner tone="error">{form.check.message}</Banner>}
          </Field>
          <Field label={t("settings.transcription.model")} hint={t("settings.transcription.modelHint")}>
            <Input
              value={form.model}
              list={`models-${provider.id}`}
              onChange={(e) => form.setModel(e.target.value)}
              onBlur={() => form.save()}
              placeholder={provider.defaultModel}
              className="font-mono text-[13px]"
            />
            <datalist id={`models-${provider.id}`}>
              {provider.models.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </Field>
        </>
      )}

      <Field label={t("settings.transcription.language")} hint={t("settings.transcription.languageHint")}>
        <Select value={settings.language} onChange={(e) => update({ language: e.target.value })}>
          <option value="auto">{t("settings.transcription.languageAuto")}</option>
          {LANGUAGES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name}
            </option>
          ))}
        </Select>
        {onLocal && <LanguageMismatch local={local} />}
      </Field>
    </Section>
  );
}

/** Downloaded models that aren't in use, and a way to remove them. */
function LocalAdvanced({ local }: { local: LocalModels }) {
  const { t } = useT();
  const size = useSize();
  const idle = local.models.filter((m) => m.id !== local.chosen?.id && m.state.state === "ready");
  return (
    <div className="flex flex-col gap-2">
      {idle.length === 0 && <p className="text-[12.5px] text-text-3">{t("local.pickHint")}</p>}
      {idle.map((m) => (
        <p key={m.id} className="flex flex-wrap items-center gap-x-2 text-[12.5px] text-text-3">
          {t("local.alsoHere", { model: m.name, size: size(m.sizeBytes) })}
          <button
            type="button"
            onClick={() => local.remove(m.id)}
            className="font-medium text-text-2 hover:text-text"
          >
            {t("common.delete")}
          </button>
        </p>
      ))}
    </div>
  );
}

/** The chosen model doesn't know the spoken language: say which one does. */
function LanguageMismatch({ local }: { local: LocalModels }) {
  const { t } = useT();
  const { settings } = useHablar();
  const model = local.chosen;
  if (!model?.languages || settings.language === "auto" || model.languages.includes(settings.language)) {
    return null;
  }
  const other = local.models.find((m) => !m.languages || m.languages.includes(settings.language));
  if (!other) return null;
  return (
    <p className="rise rounded-xl bg-warning-soft px-3.5 py-2 text-[12.5px] leading-snug text-text">
      {t("local.languageMismatch", { model: model.name, other: other.name })}{" "}
      <button
        type="button"
        onClick={() => local.choose(other.id)}
        className="font-medium whitespace-nowrap text-accent-text hover:underline"
      >
        {t("local.use", { model: other.name })}
      </button>
    </p>
  );
}

/** Cleanup, folded into a compact card when it's off. */
function CleanupSection() {
  const { t } = useT();
  const { settings, update } = useHablar();
  const cleanup = settings.cleanup;
  const [revealed, setRevealed] = useState(false);
  const [check, setCheck] = useState<
    | { state: "idle" }
    | { state: "checking" }
    | { state: "ok"; text: string }
    | { state: "failed"; message: string }
  >({ state: "idle" });

  const patch = (change: Partial<Cleanup>) => update({ cleanup: { ...cleanup, ...change } });
  // An empty cleanup key falls back to the Groq one, for Groq's address only.
  const groqKey = settings.apiKeys.groq?.trim() ?? "";
  const onGroq = /^https:\/\/api\.groq\.com(\/|:|$)/.test(cleanup.baseUrl.trim());
  const hasKey = Boolean(cleanup.apiKey.trim() || (onGroq && groqKey));

  const test = async () => {
    setCheck({ state: "checking" });
    try {
      const text = await api.testCleanup(cleanup);
      setCheck({ state: "ok", text });
    } catch (e) {
      setCheck({ state: "failed", message: String(e) });
    }
  };

  return (
    <Section
      id="cleanup"
      icon={Sparkles}
      tint="sage"
      title={t("settings.cleanup.title")}
      description={t("settings.cleanup.description")}
      actions={
        <Toggle
          checked={cleanup.enabled}
          onChange={(enabled) => patch({ enabled })}
          label={t("settings.cleanup.enabled")}
        />
      }
    >
      {!cleanup.enabled ? (
        <p className="text-[12.5px] leading-snug text-text-3">{t("settings.cleanup.offHint")}</p>
      ) : (
        <>
          <p className="text-[12.5px] leading-snug text-text-3">{t("settings.cleanup.privacy")}</p>
          <Field label={t("settings.cleanup.baseUrl")} hint={t("settings.cleanup.baseUrlHint")}>
            <Input
              value={cleanup.baseUrl}
              onChange={(e) => patch({ baseUrl: e.target.value })}
              placeholder="https://api.groq.com/openai/v1"
              className="font-mono text-[13px]"
            />
          </Field>
          <Field label={t("settings.cleanup.model")} hint={t("settings.cleanup.modelHint")}>
            <Input
              value={cleanup.model}
              onChange={(e) => patch({ model: e.target.value })}
              placeholder="openai/gpt-oss-20b"
              className="font-mono text-[13px]"
            />
          </Field>
          <Field label={t("settings.cleanup.apiKey")} hint={t("settings.cleanup.apiKeyHint")}>
            <div className="flex flex-wrap gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  type={revealed ? "text" : "password"}
                  value={cleanup.apiKey}
                  onChange={(e) => patch({ apiKey: e.target.value })}
                  placeholder={t("settings.cleanup.apiKeyPlaceholder")}
                  className="font-mono text-[13px]"
                  trailing={
                    <button
                      type="button"
                      onClick={() => setRevealed((r) => !r)}
                      aria-label={revealed ? t("common.hide") : t("common.show")}
                      className="flex size-8 items-center justify-center rounded-lg text-text-3 hover:text-text"
                    >
                      {revealed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  }
                />
              </div>
              <Button
                className="h-11"
                onClick={test}
                busy={check.state === "checking"}
                disabled={!hasKey || !cleanup.model.trim() || !cleanup.baseUrl.trim()}
              >
                {check.state === "checking" ? t("common.testing") : t("common.test")}
              </Button>
            </div>
            {check.state === "ok" && (
              <Banner tone="success">{t("settings.cleanup.testResult", { text: check.text })}</Banner>
            )}
            {check.state === "failed" && <Banner tone="error">{check.message}</Banner>}
          </Field>
          <Field label={t("settings.cleanup.prompt")} hint={t("settings.cleanup.promptHint")}>
            <TextArea
              rows={4}
              value={cleanup.prompt}
              onChange={(e) => patch({ prompt: e.target.value })}
              placeholder={t("settings.cleanup.promptPlaceholder")}
              className="font-mono text-[12.5px] leading-relaxed"
            />
          </Field>
        </>
      )}
    </Section>
  );
}

function Shortcut() {
  const { t } = useT();
  const { settings, info, update } = useHablar();
  const modes: ShortcutMode[] = ["smart", "hold", "toggle"];
  return (
    <Section
      id="shortcut"
      icon={Keyboard}
      tint="lime"
      title={t("settings.shortcut.title")}
      description={t("settings.shortcut.description")}
    >
      <Field label={t("settings.shortcut.label")}>
        <ShortcutField />
      </Field>
      <Field label={t("settings.shortcut.mode")} hint={t(`settings.shortcut.${settings.shortcutMode}Hint`)}>
        <Segmented
          options={modes.map((m) => ({ value: m, label: t(`settings.shortcut.${m}`) }))}
          value={settings.shortcutMode}
          onChange={(shortcutMode) => update({ shortcutMode })}
        />
      </Field>
      {info.platform === "linux" && (
        <p className="py-3.5 text-[12.5px] text-text-3 last:pb-0">
          {t("settings.shortcut.wayland", { command: "hablar --toggle" })}
        </p>
      )}
    </Section>
  );
}

function MicrophoneSection() {
  const { t } = useT();
  const { settings, update, microphone } = useHablar();
  const [microphones, setMicrophones] = useState<Microphone[]>([]);
  useEffect(() => {
    api.listMicrophones().then(setMicrophones);
  }, []);

  const access =
    microphone === "granted"
      ? t("settings.quick.micAllowed")
      : microphone === "denied"
        ? t("settings.quick.micDenied")
        : t("settings.quick.micUnknown");

  return (
    <Section
      id="microphone"
      icon={Mic}
      tint="teal"
      title={t("settings.microphone.title")}
      description={t("settings.microphone.description")}
    >
      <Field label={t("settings.microphone.default")} hint={access}>
        <div className="flex flex-col gap-2">
          <Select
            value={settings.microphone ?? ""}
            onChange={(e) => update({ microphone: e.target.value || null })}
          >
            <option value="">{t("settings.microphone.default")}</option>
            {microphones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
          <Button size="sm" variant="ghost" className="self-start" onClick={() => api.openMicrophoneSettings()}>
            {t("problems.openMicrophone")}
          </Button>
        </div>
      </Field>
    </Section>
  );
}

function TextSection() {
  const { t } = useT();
  const { settings, update, info } = useHablar();
  const outputs: Output[] = ["paste", "copy", "pasteAndCopy"];
  const chords: PasteChord[] = ["ctrlV", "ctrlShiftV"];
  return (
    <Section
      id="output"
      icon={Type}
      tint="forest"
      title={t("settings.output.title")}
      description={t("settings.output.description")}
    >
      <div className="flex flex-col gap-2 py-3.5 first:pt-0">
        <Segmented
          options={outputs.map((o) => ({ value: o, label: t(`settings.output.${o}`) }))}
          value={settings.output}
          onChange={(output) => update({ output })}
        />
        <p className="text-[12.5px] text-text-3">{t(`settings.output.${settings.output}Hint`)}</p>
      </div>
      {info.platform !== "macos" && (
        <Field label={t("settings.output.pasteChord")} hint={t("settings.output.pasteChordHint")}>
          <Segmented
            options={chords.map((pasteChord) => ({
              value: pasteChord,
              label: t(`settings.output.pasteChord_${pasteChord}`),
            }))}
            value={settings.pasteChord}
            onChange={(pasteChord) => update({ pasteChord })}
          />
        </Field>
      )}
    </Section>
  );
}

/** A short bridge to the Vocabulary page, with the model-compatibility warning. */
function VocabularySummary({ openVocabulary }: { openVocabulary?: () => void }) {
  const { t } = useT();
  const { settings } = useHablar();
  const local = useLocalModels();
  const words = settings.vocabulary?.length ?? 0;
  const model = local.chosen;
  const other = local.models.find((m) => m.supportsVocabulary);
  const ignored =
    settings.provider === LOCAL &&
    model?.state.state === "ready" &&
    !model.supportsVocabulary &&
    Boolean(other);

  return (
    <div id="vocabulary" className="rise scroll-mt-28">
      <SectionCard
        icon={NotebookPen}
        tint="teal"
        title={t("vocabulary.title")}
        description={t("vocabulary.hint")}
        actions={
          openVocabulary && (
            <Button size="sm" onClick={openVocabulary}>
              <NotebookPen className="size-3.5" />
              {t("vocabulary.count", { n: words })}
            </Button>
          )
        }
      >
        <p className="text-[12.5px] leading-snug text-text-3">{t("vocabulary.how.step2")}</p>
        {ignored && other && (
          <Banner
            tone="warning"
            actions={
              <Button size="sm" onClick={() => local.choose(other.id)}>
                {t("local.use", { model: other.name })}
              </Button>
            }
          >
            {t("local.vocabularyIgnored", { model: model.name, other: other.name })}
          </Banner>
        )}
      </SectionCard>
    </div>
  );
}

function General() {
  const { t } = useT();
  const { settings, update } = useHablar();
  const [autostart, setAutostart] = useState(false);

  useEffect(() => {
    isEnabled().then(setAutostart).catch(() => {});
  }, []);

  const toggleAutostart = async (on: boolean) => {
    setAutostart(on);
    try {
      await (on ? enable() : disable());
    } catch {
      setAutostart(!on);
    }
  };

  return (
    <Section
      id="general"
      icon={SlidersHorizontal}
      tint="stone"
      title={t("settings.general.title")}
      description={t("settings.general.description")}
    >
      <div className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
        <Field inline align="start" label={t("settings.general.sounds")} hint={t("settings.general.soundsHint")}>
          <Toggle
            checked={settings.sounds}
            onChange={(sounds) => update({ sounds })}
            label={t("settings.general.sounds")}
          />
        </Field>
        <Field inline align="start" label={t("settings.general.muteAudio")} hint={t("settings.general.muteAudioHint")}>
          <Toggle
            checked={settings.muteAudio}
            onChange={(muteAudio) => update({ muteAudio })}
            label={t("settings.general.muteAudio")}
          />
        </Field>
        <Field inline align="start" label={t("settings.general.autostart")} hint={t("settings.general.autostartHint")}>
          <Toggle checked={autostart} onChange={toggleAutostart} label={t("settings.general.autostart")} />
        </Field>
        <Field inline align="start" label={t("settings.general.theme")}>
          <Segmented<Theme>
            options={(["system", "light", "dark"] as const).map((theme) => ({
              value: theme,
              label: t(`settings.general.theme_${theme}`),
            }))}
            value={settings.theme}
            onChange={(theme) => update({ theme })}
          />
        </Field>
      </div>
      <Field inline label={t("settings.general.interfaceLanguage")}>
        <Select
          value={settings.uiLanguage}
          onChange={(e) => update({ uiLanguage: e.target.value as UiLanguage })}
          className="w-48 max-w-full"
        >
          <option value="auto">{t("settings.general.system")}</option>
          {LOCALES.map((l) => (
            <option key={l.code} value={l.code}>
              {l.name}
            </option>
          ))}
        </Select>
      </Field>
    </Section>
  );
}

function About() {
  const { t } = useT();
  const { info, settings, microphone } = useHablar();
  const local = useLocalModels();
  const [copied, setCopied] = useState(false);

  const copyDiagnostics = async () => {
    const diagnostics = [
      `Hablar ${info.version} (${info.platform})`,
      `Provider: ${settings.provider}`,
      `Local model: ${local.chosen?.id ?? "none"} (${local.chosen?.state.state ?? "—"})`,
      `Backend: ${local.chosen?.backend ?? "unknown"}`,
      `Microphone access: ${microphone}`,
      `Shortcut: ${settings.shortcut} (${settings.shortcutMode})`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(diagnostics);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      api.revealLog();
    }
  };

  return (
    <Section
      id="about"
      icon={Info}
      tint="stone"
      title={t("settings.about.title")}
      description={t("settings.about.version", { version: info.version })}
    >
      <Updates />
      <div className="flex flex-wrap items-center gap-2 py-3.5">
        <Button size="sm" onClick={() => api.revealLog()}>
          {t("settings.about.log.showFile")}
        </Button>
        <Button size="sm" onClick={copyDiagnostics}>
          <ClipboardCopy className="size-3.5" />
          {copied ? t("settings.about.copied") : t("settings.about.copyDiagnostics")}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => openUrl(REPOSITORY)}>
          {t("settings.about.source")}
          <ArrowUpRight className="size-3.5" />
        </Button>
      </div>
      <p className="py-3.5 text-[12.5px] leading-relaxed text-text-3 last:pb-0">
        {t("settings.about.thanks")}
      </p>
    </Section>
  );
}

/** "Check for updates", and what came of it. */
function Updates() {
  const { t } = useT();
  const { status, check, install } = useUpdate();
  const explain = useUpdateError();
  const percent = usePercent();

  if (status.state === "disabled") {
    return <p className="py-3.5 text-[13px] text-text-3 first:pt-0">{t("updates.disabled")}</p>;
  }
  const busy = ["checking", "downloading", "restarting"].includes(status.state);
  let outcome: ReactNode = null;
  switch (status.state) {
    case "upToDate":
      outcome = (
        <span className="inline-flex items-center gap-1.5 text-success">
          <Check className="size-4" />
          {t("updates.upToDate")}
        </span>
      );
      break;
    case "available":
      outcome = (
        <>
          <span className="text-text">{t("updates.available", { version: status.version })}</span>
          <Button size="sm" variant="primary" onClick={install}>
            <Download className="size-3.5" />
            {t("updates.update")}
          </Button>
        </>
      );
      break;
    case "downloading":
      outcome = (
        <span className="text-text-2 tabular-nums">
          {t("updates.downloading", { version: status.version })}
          {status.progress !== null && ` ${percent(status.progress)}`}
        </span>
      );
      break;
    case "restarting":
      outcome = (
        <span className="text-text-2">
          {status.waiting ? t("updates.waiting", { version: status.version }) : t("updates.restarting")}
        </span>
      );
      break;
    case "failed":
      outcome = <span className="text-accent-text">{explain(status.error)}</span>;
      break;
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3.5 text-[13px] first:pt-0">
      <Button size="sm" onClick={check} busy={status.state === "checking"} disabled={busy}>
        {status.state === "checking" ? t("updates.checking") : t("updates.check")}
      </Button>
      {outcome}
    </div>
  );
}
