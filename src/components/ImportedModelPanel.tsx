import { FolderSearch, Laptop, RefreshCw } from "lucide-react";
import { open } from "@tauri-apps/plugin-dialog";
import { useEffect, useState } from "react";
import { useT } from "../i18n/context";
import { api, type FoundModel } from "../lib/api";
import { useHablar } from "../state";
import { Banner, Button, Disclosure, IconTile, Input } from "../ui";
import { useSize, type LocalModels } from "./useLocalModels";

/**
 * "Use a model already on this computer": scans the folders other dictation
 * apps use (HEX, Handy) plus Downloads/Documents/Desktop, and can also take a
 * path or a file chosen from a dialog. Shared by Settings and Onboarding so
 * nobody has to hunt for it.
 */
export function ImportedModelPanel({
  local,
  compact = false,
}: {
  local: LocalModels;
  compact?: boolean;
}) {
  const { t } = useT();
  const { settings } = useHablar();
  const size = useSize();
  const [found, setFound] = useState<FoundModel[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [path, setPath] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inUse = settings.localModelPath.trim();
  const imported = local.models.find((m) => m.imported && m.path === inUse);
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

  // Scan right away: the feature is worth seeing before anyone asks for it.
  useEffect(() => {
    find();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const use = async (file: string) => {
    setError(null);
    const refused = await local.useFile(file);
    if (refused) setError(refused);
  };

  const choose = async () => {
    try {
      const picked = await open({
        filters: [
          { name: "Speech models", extensions: ["gguf", "bin"] },
          { name: "All files", extensions: ["*"] },
        ],
      });
      if (picked) setPath(picked);
    } catch {
      // The dialog was refused; the typed path still works.
    }
  };

  return (
    <div
      className={`rounded-card flex flex-col bg-surface-2 ${
        compact ? "gap-2.5 p-3" : "gap-3.5 p-4 shadow-[inset_0_0_0_1px_var(--border)]"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <IconTile icon={Laptop} tint="teal" size="sm" />
        <div className="min-w-0 flex-1">
          <h3 className="text-[13.5px] font-semibold text-text">{t("local.importedTitle")}</h3>
          {!compact && (
            <p className="mt-0.5 text-[12.5px] leading-snug text-text-3">
              {t("local.importedHint")}
            </p>
          )}
        </div>
        <Button size="sm" variant="primary" onClick={find} busy={busy}>
          {found && !busy ? <RefreshCw className="size-3.5" /> : <FolderSearch className="size-3.5" />}
          {busy
            ? t("local.searching")
            : found
              ? t("local.scanAgain")
              : t("local.findModels")}
        </Button>
      </div>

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

      {found && found.length === 0 && (
        <p className="text-[12.5px] leading-snug text-text-3">{t("local.noModelsFound")}</p>
      )}
      {found && found.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-[12px] font-medium text-text-2">
            {found.length === 1 ? t("local.foundOne") : t("local.foundCount", { n: found.length })}
          </p>
          {found.map((model) => (
            <div
              key={model.path}
              className="flex flex-wrap items-center gap-3 rounded-xl bg-surface px-3.5 py-2.5 shadow-card"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-text">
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
                variant={model.path === inUse ? "ghost" : "secondary"}
                onClick={() => use(model.path)}
                disabled={model.path === inUse}
              >
                {model.path === inUse ? t("local.inUse") : t("local.useThisFile")}
              </Button>
            </div>
          ))}
        </div>
      )}

      {error && <Banner tone="error">{error}</Banner>}

      <Disclosure label={t("local.pointToFile")}>
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            <Input
              value={path}
              onChange={(e) => setPath(e.target.value)}
              placeholder={t("local.pathPlaceholder")}
              className="min-w-0 flex-1 font-mono text-[13px]"
            />
            <Button size="sm" onClick={() => use(path)} disabled={!path.trim()} busy={busy}>
              {t("local.useThisFile")}
            </Button>
          </div>
          <Button size="sm" variant="ghost" className="self-start" onClick={choose}>
            {t("local.chooseFile")}
          </Button>
        </div>
      </Disclosure>
    </div>
  );
}
