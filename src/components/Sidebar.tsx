import { BookA, History, House, Settings2, type LucideIcon } from "lucide-react";
import { useT } from "../i18n/context";
import { LOCAL } from "../lib/api";
import { providerName } from "../lib/look";
import { useLocalModels } from "./useLocalModels";
import { useHablar } from "../state";
import { LogoMark, StatusDot, Wordmark, type DotTone } from "../ui";

export type Page = "home" | "history" | "vocabulary" | "settings";

const NAV: { page: Page; icon: LucideIcon; label: string }[] = [
  { page: "home", icon: House, label: "nav.home" },
  { page: "history", icon: History, label: "nav.history" },
  { page: "vocabulary", icon: BookA, label: "nav.vocabulary" },
  { page: "settings", icon: Settings2, label: "nav.settings" },
];

export function Sidebar({
  page,
  onNavigate,
}: {
  page: Page;
  onNavigate: (page: Page) => void;
}) {
  const { t } = useT();
  const { info, settings, status, provider, microphone } = useHablar();
  const mac = info.platform === "macos";

  const missingKey = (provider?.requiresApiKey ?? false) && !settings.apiKeys[settings.provider]?.trim();
  // On this computer, the model has to be here first.
  const onLocal = settings.provider === LOCAL;
  const model = useLocalModels().chosen;
  const modelState = onLocal ? model?.state.state : undefined;
  const fetching = modelState === "downloading" || modelState === "verifying";
  const modelMissing = modelState !== undefined && modelState !== "ready" && !fetching;
  const [tone, label]: [DotTone, string] =
    status.state === "recording"
      ? ["listening", t("status.listening")]
      : status.state === "transcribing"
        ? ["busy", t("status.writing")]
        : fetching
          ? ["busy", t("status.downloading")]
          : status.problem || missingKey || modelMissing || microphone === "denied"
            ? ["attention", t("status.attention")]
            : ["ready", t("status.ready")];

  const item = ({ page: target, icon: Icon, label: key }: (typeof NAV)[number]) => {
    const active = target === page;
    return (
      <button
        key={target}
        type="button"
        onClick={() => onNavigate(target)}
        aria-current={active ? "page" : undefined}
        className={`flex h-9 items-center gap-2.5 rounded-xl px-3 text-[13px] font-medium transition-colors ${
          active
            ? "bg-surface-2 text-text shadow-[inset_0_0_0_1px_var(--border)]"
            : "text-sidebar-text-2 hover:bg-text/5 hover:text-sidebar-text"
        }`}
      >
        <Icon className="size-[17px]" strokeWidth={active ? 2.1 : 1.8} />
        {t(key)}
      </button>
    );
  };

  return (
    <aside className="relative z-10 flex w-[260px] shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar">
      {/* macOS draws its window buttons here. */}
      <div data-tauri-drag-region className={mac ? "h-[52px]" : "h-5"} />
      <div data-tauri-drag-region className="flex items-center justify-between gap-2 px-4">
        <div className="flex items-center gap-2.5">
          <LogoMark size={30} live={status.state === "recording"} />
          <div className="flex flex-col leading-none">
            <Wordmark className="text-sidebar-text" />
            <span className="mt-1 font-mono text-[9.5px] tracking-wide text-sidebar-text-3">
              {t("nav.voiceStudio")}
            </span>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2 py-1 text-[10px] font-medium text-text-2">
          <StatusDot tone={tone} />
          {label}
        </span>
      </div>

      <nav className="mt-6 flex min-h-0 flex-1 flex-col gap-5 px-3">
        <div className="flex flex-col gap-1">
          <span className="px-3 text-[10px] font-semibold tracking-[0.12em] text-sidebar-text-3 uppercase">
            {t("nav.workspace")}
          </span>
          {NAV.slice(0, 3).map(item)}
        </div>
        <div className="flex flex-col gap-1">
          <span className="px-3 text-[10px] font-semibold tracking-[0.12em] text-sidebar-text-3 uppercase">
            {t("nav.system")}
          </span>
          {NAV.slice(3).map(item)}
        </div>
      </nav>

      <div className="flex flex-col gap-2 px-3 pb-3">
        <button
          type="button"
          onClick={() => onNavigate("settings")}
          className="flex flex-col gap-0.5 rounded-xl bg-surface-2 px-3 py-2.5 text-left shadow-[inset_0_0_0_1px_var(--border)] transition-shadow hover:shadow-card"
        >
          <span className="truncate text-[12px] font-semibold text-text" title={info.computerName}>
            {info.computerName}
          </span>
          <span className="truncate font-mono text-[10px] text-text-3" title={info.spec}>
            {info.spec}
          </span>
          <span className="mt-1 flex items-center gap-1.5 border-t border-border pt-1.5 text-[10.5px] text-text-2">
            <StatusDot tone={tone} />
            <span className="truncate">
              {onLocal ? t("providers.localName") : providerName(provider, t)}
            </span>
          </span>
        </button>
        <div className="flex items-center justify-between px-2">
          <span className="font-mono text-[10px] text-sidebar-text-3">Hablar {info.version}</span>
          <span className="font-mono text-[10px] text-sidebar-text-3">MIT</span>
        </div>
      </div>
    </aside>
  );
}
