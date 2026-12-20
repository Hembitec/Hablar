import {
  ArrowUpRight,
  AudioLines,
  Check,
  Download,
  Eye,
  EyeOff,
  Info,
  Keyboard,
  Mic,
  SlidersHorizontal,
  Sparkles,
  Type,
} from "lucide-react";
import { disable, enable, isEnabled } from "@tauri-apps/plugin-autostart";
import { open } from "@tauri-apps/plugin-dialog";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect, useState, type ReactNode } from "react";
import { LocalModelCard, LocalModelSelect } from "../components/LocalModel";
import { useLocalModels, useSize, type LocalModels } from "../components/useLocalModels";
import { ShortcutField } from "../components/ShortcutField";
import { usePercent, useUpdate, useUpdateError } from "../components/useUpdate";
import { useProviderForm } from "../components/useProviderForm";
import { useT } from "../i18n/context";
import {
  api,
  LOCAL,
  type Cleanup,
  type FoundModel,
  type Microphone,
  type Output,
  type PasteChord,
  type ShortcutMode,
  type Theme,
  type TranscribeError,
  type UiLanguage,
} from "../lib/api";
import { LOCALES } from "../i18n";
import { LANGUAGES } from "../lib/languages";
import { providerName } from "../lib/look";
import { describeProblem } from "../lib/problems";
import type { Check as TestCheck } from "../components/useProviderForm";
import { useHablar } from "../state";
import {
  Banner,
  Button,
  Disclosure,
  Field,
  Input,
  PillTabs,
  SectionCard,
  Segmented,
  Select,
  TextArea,
  Toggle,
  type Tint,
} from "../ui";
import type { LucideIcon } from "lucide-react";

const REPOSITORY = "https://github.com/Hembitec/Hablar";

function Section({
  icon,
  tint,
  title,
  description,
  children,
  delay,
}: {
  icon: LucideIcon;
  tint: Tint;
  title: string;
  description: string;
  children: ReactNode;
  delay: number;
}) {
  return (
    <div className="rise" style={{ animationDelay: `${delay}ms` }}>
      <SectionCard icon={icon} tint={tint} title={title} description={description}>
        <div className="flex flex-col divide-y divide-border">{children}</div>
      </SectionCard>
    </div>
  );
}

type Filter = "all" | "engine" | "ai" | "general";

export function SettingsPage() {
  const { t } = useT();
  const [filter, setFilter] = useState<Filter>("all");
  const show = (category: Exclude<Filter, "all">) => filter === "all" || filter === category;
  return (
    <div className="flex flex-col gap-5">
      <header className="rise flex flex-col gap-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="font-display text-title text-text">{t("settings.title")}</h1>
            <p className="mt-1.5 text-[14px] text-text-2">{t("settings.subtitle")}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-surface px-3 py-1.5 font-mono text-[11.5px] text-text-3 shadow-[inset_0_0_0_1px_var(--border)]">
            <Check className="size-3.5 text-success" />
            {t("settings.savedLocally")}
          </span>
        </div>
        <PillTabs
          label={t("settings.filters.label")}
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: t("settings.filters.all") },
            { value: "engine", label: t("settings.filters.engine") },
            { value: "ai", label: t("settings.filters.ai") },
            { value: "general", label: t("settings.filters.general") },
          ]}
        />
      </header>
      {/* Two cards to a row on wide windows; a filtered view uses the width. */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className={`flex flex-col gap-5 ${filter === "all" ? "lg:col-span-7" : "lg:col-span-12"}`}>
          {show("engine") && <Transcription />}
          {show("ai") && <CleanupSection />}
        </div>
        <div className={`flex flex-col gap-5 ${filter === "all" ? "lg:col-span-5" : "lg:col-span-12"}`}>
          {show("engine") && <Shortcut />}
          {show("engine") && <MicrophoneSection />}
          {show("engine") && <TextSection />}
          {show("general") && <General />}
          {show("general") && <About />}
        </div>
      </div>
    </div>
  );
}

function Transcription() {
  const { t } = useT();
  const { settings, providers, update } = useHablar();
  const form = useProviderForm();
  const local = useLocalModels();
  const [revealed, setRevealed] = useState(false);
  const provider = form.provider;
  if (!provider) return null;
  const custom = provider.id === "custom";
  // On this computer: a model to download, no key at all.
  const onLocal = provider.id === LOCAL;
  // On this computer first, then the services that take a key.
  const ordered = [
    ...providers.filter((p) => p.id === LOCAL),
    ...providers.filter((p) => p.id !== LOCAL),
  ];

  return (
    <Section
      icon={AudioLines}
      tint="mint"
      title={t("settings.transcription.title")}
      description={t("settings.transcription.what")}
      delay={0}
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
          <LocalModelField local={local} />
          <ImportedModel local={local} />
        </>
      ) : (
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
          <div className="flex gap-2">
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

      {onLocal && local.chosen && (
        <div className="py-3.5 last:pb-0">
          <Disclosure label={t("settings.transcription.advanced")}>
            <LocalAdvanced local={local} />
          </Disclosure>
        </div>
      )}

      {!onLocal && (
        <div className="py-3.5 last:pb-0">
          <Disclosure label={t("settings.transcription.advanced")}>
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
          </Disclosure>
        </div>
      )}
    </Section>
  );
}

/** The model on this computer: its state, the honest trade-off, and a test once it's here. */
function LocalModelField({ local }: { local: LocalModels }) {
  const { t } = useT();
  const { settings } = useHablar();
  const [check, setCheck] = useState<TestCheck>({ state: "idle" });
  const [confirming, setConfirming] = useState(false);
  const model = local.chosen;
  const ready = model?.state.state === "ready";
  const imported = model?.imported ?? false;

  // A new model, or one gone, needs testing again.
  useEffect(() => {
    setCheck({ state: "idle" });
    setConfirming(false);
  }, [model?.id, model?.path, ready]);

  if (!model) return null;

  /** Loads the model and runs half a second of silence through it. */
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

  const remove = () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    local.remove(model.id);
  };

  return (
    <Field label={t("settings.transcription.model")} hint={t("local.tradeoff")}>
      <LocalModelCard local={local} model={model} inset showBackend />
      {imported && model.state.state === "missing" && (
        <Banner tone="warning">{t("local.importedMissing")}</Banner>
      )}
      {ready && (
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={test} busy={check.state === "checking"}>
            {check.state === "checking" ? t("common.testing") : t("common.test")}
          </Button>
          <div className="flex-1" />
          {imported ? (
            <Button size="sm" variant="ghost" onClick={() => local.forgetFile()}>
              {t("local.forgetModel")}
            </Button>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onClick={remove}
              onBlur={() => setConfirming(false)}
              className={confirming ? "text-accent-text hover:text-accent-text" : ""}
            >
              {confirming ? t("local.confirmDelete") : t("common.delete")}
            </Button>
          )}
        </div>
      )}
      {check.state === "ok" && <Banner tone="success">{t("common.works")}</Banner>}
      {check.state === "failed" && <Banner tone="error">{check.message}</Banner>}
    </Field>
  );
}

/** The other model, and any model kept on disk that isn't in use. */
function LocalAdvanced({ local }: { local: LocalModels }) {
  const { t } = useT();
  const size = useSize();
  const idle = local.models.filter((m) => m.id !== local.chosen?.id && m.state.state === "ready");
  return (
    <Field label={t("settings.transcription.model")} hint={t("local.pickHint")}>
      <LocalModelSelect local={local} />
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
    </Field>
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

/**
 * "Use a model already on this computer": finds the GGUF files other
 * dictation apps keep (HEX, Handy), or takes a path, and points the engine at
 * it instead of downloading the same model again.
 */
function ImportedModel({ local }: { local: LocalModels }) {
  const { t } = useT();
  const { settings } = useHablar();
  const size = useSize();
  const [found, setFound] = useState<FoundModel[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [path, setPath] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inUse = settings.localModelPath.trim();
  const imported = local.models.find((m) => m.imported && m.path === inUse);
  // Once the list has loaded: a file that is gone (the backend then falls
  // back to one of Hablar's own models).
  const missing = imported !== undefined && imported.state.state !== "ready";

  const find = async () => {
    setBusy(true);
    setError(null);
    try {
      setFound(await api.findLocalModels());
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  const use = async (file: string) => {
    setError(null);
    const refused = await local.useFile(file);
    if (refused) setError(refused);
  };

  /** A file from the system dialog, instead of typing a path. */
  const choose = async () => {
    try {
      const picked = await open({
        filters: [
          {
            name: "Speech models",
            extensions: ["gguf", "bin"],
          },
          { name: "All files", extensions: ["*"] },
        ],
      });
      if (picked) setPath(picked);
    } catch {
      // The dialog was refused; the typed path still works.
    }
  };

  /** A path typed by hand: checked first, so a typo says why. */
  const useTyped = async () => {
    const candidate = path.trim();
    if (!candidate) return;
    setBusy(true);
    setError(null);
    try {
      await api.inspectLocalModel(candidate);
      const refused = await local.useFile(candidate);
      if (refused) setError(refused);
      else setPath("");
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Field label={t("local.importedTitle")} hint={t("local.importedHint")}>
      {inUse && (
        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className="min-w-0 flex-1 truncate font-mono text-text-2" title={inUse}>
            {inUse}
          </span>
          <Button size="sm" variant="ghost" onClick={() => local.forgetFile()}>
            {t("local.forgetModel")}
          </Button>
        </div>
      )}
      {missing && <Banner tone="warning">{t("local.importedMissing")}</Banner>}
      <div className="flex flex-col gap-2">
        <div className="flex gap-2">
          <Input
            value={path}
            onChange={(e) => setPath(e.target.value)}
            placeholder={t("local.pathPlaceholder")}
            className="font-mono text-[13px]"
          />
          <Button size="sm" onClick={useTyped} disabled={!path.trim()} busy={busy}>
            {t("local.useThisFile")}
          </Button>
        </div>
        <Button size="sm" variant="ghost" onClick={choose}>
          {t("local.chooseFile")}
        </Button>
        <Button size="sm" onClick={find} busy={busy}>
          {busy ? t("local.searching") : t("local.findModels")}
        </Button>
      </div>
      {error && <Banner tone="error">{error}</Banner>}
      {found && found.length === 0 && (
        <p className="text-[12.5px] leading-snug text-text-3">{t("local.noModelsFound")}</p>
      )}
      {found && found.length > 0 && (
        <div className="flex flex-col gap-2">
          {found.map((model) => (
            <div
              key={model.path}
              className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-[13px] font-medium text-text">
                  <span className="truncate">{model.name}</span>
                  {model.source && (
                    <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10.5px] font-medium whitespace-nowrap text-success">
                      {model.source}
                    </span>
                  )}
                </div>
                <div className="truncate text-[11.5px] text-text-3" title={model.path}>
                  {size(model.sizeBytes)} · {model.architecture ?? t("local.languagesUnknown")} ·{" "}
                  {model.path}
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => use(model.path)}
                disabled={model.path === inUse}
              >
                {model.path === inUse ? t("local.inUse") : t("local.useThisFile")}
              </Button>
            </div>
          ))}
        </div>
      )}
    </Field>
  );
}

/** The optional language model that tidies each transcript before it is delivered. */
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
      icon={Sparkles}
      tint="sage"
      title={t("settings.cleanup.title")}
      description={t("settings.cleanup.description")}
      delay={160}
    >
      <Field inline label={t("settings.cleanup.enabled")} hint={t("settings.cleanup.enabledHint")}>
        <Toggle
          checked={cleanup.enabled}
          onChange={(enabled) => patch({ enabled })}
          label={t("settings.cleanup.enabled")}
        />
      </Field>
      <p className="py-3 text-[12.5px] leading-snug text-text-3 last:pb-0">
        {t("settings.cleanup.privacy")}
      </p>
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
          placeholder="llama-3.3-70b-versatile"
          className="font-mono text-[13px]"
        />
      </Field>
      <Field label={t("settings.cleanup.apiKey")} hint={t("settings.cleanup.apiKeyHint")}>
        <div className="flex gap-2">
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
          rows={5}
          value={cleanup.prompt}
          onChange={(e) => patch({ prompt: e.target.value })}
          placeholder={t("settings.cleanup.promptPlaceholder")}
          className="font-mono text-[12.5px] leading-relaxed"
        />
      </Field>
    </Section>
  );
}

function Shortcut() {
  const { t } = useT();
  const { settings, info, update } = useHablar();
  const modes: ShortcutMode[] = ["smart", "hold", "toggle"];
  return (
    <Section
      icon={Keyboard}
      tint="lime"
      title={t("settings.shortcut.title")}
      description={t("settings.shortcut.description")}
      delay={40}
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
  const { settings, update } = useHablar();
  const [microphones, setMicrophones] = useState<Microphone[]>([]);
  useEffect(() => {
    api.listMicrophones().then(setMicrophones);
  }, []);

  return (
    <Section
      icon={Mic}
      tint="teal"
      title={t("settings.microphone.title")}
      description={t("settings.microphone.description")}
      delay={80}
    >
      <div>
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
      </div>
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
      icon={Type}
      tint="forest"
      title={t("settings.output.title")}
      description={t("settings.output.description")}
      delay={120}
    >
      <div className="flex flex-col gap-2">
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
      icon={SlidersHorizontal}
      tint="stone"
      title={t("settings.general.title")}
      description={t("settings.general.description")}
      delay={200}
    >
      <Field inline label={t("settings.general.sounds")} hint={t("settings.general.soundsHint")}>
        <Toggle
          checked={settings.sounds}
          onChange={(sounds) => update({ sounds })}
          label={t("settings.general.sounds")}
        />
      </Field>
      <Field inline label={t("settings.general.muteAudio")} hint={t("settings.general.muteAudioHint")}>
        <Toggle
          checked={settings.muteAudio}
          onChange={(muteAudio) => update({ muteAudio })}
          label={t("settings.general.muteAudio")}
        />
      </Field>
      <Field inline label={t("settings.general.autostart")} hint={t("settings.general.autostartHint")}>
        <Toggle checked={autostart} onChange={toggleAutostart} label={t("settings.general.autostart")} />
      </Field>
      <Field inline label={t("settings.general.theme")}>
        <Segmented<Theme>
          options={(["system", "light", "dark"] as const).map((theme) => ({
            value: theme,
            label: t(`settings.general.theme_${theme}`),
          }))}
          value={settings.theme}
          onChange={(theme) => update({ theme })}
        />
      </Field>
      <Field inline label={t("settings.general.interfaceLanguage")}>
        <Select
          value={settings.uiLanguage}
          onChange={(e) => update({ uiLanguage: e.target.value as UiLanguage })}
          className="w-40 max-w-full"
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
  const { info } = useHablar();
  return (
    <Section icon={Info} tint="stone" title={t("settings.about.title")} description={t("settings.about.version", { version: info.version })} delay={240}>
      <div className="flex flex-col items-start gap-3">
        <Updates />
        <p className="text-[13px] leading-relaxed text-text-2">{t("settings.about.thanks")}</p>
        <Button size="sm" onClick={() => openUrl(REPOSITORY)}>
          {t("settings.about.source")}
          <ArrowUpRight className="size-3.5" />
        </Button>
        <Button size="sm" onClick={() => api.revealLog()}>
          {t("settings.about.log.showFile")}
        </Button>
      </div>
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
    return <p className="text-[13px] text-text-3">{t("updates.disabled")}</p>;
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
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px]">
      <Button size="sm" onClick={check} busy={status.state === "checking"} disabled={busy}>
        {status.state === "checking" ? t("updates.checking") : t("updates.check")}
      </Button>
      {outcome}
    </div>
  );
}
