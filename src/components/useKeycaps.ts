import { useT } from "../i18n/context";
import { keycaps } from "../lib/shortcut";
import { useHablar } from "../state";

/** Turns a shortcut into keycaps for this system, named in the interface language. */
export function useKeycaps(): (accelerator: string) => string[] {
  const { t } = useT();
  const { info } = useHablar();
  const windows = info.platform === "windows";
  return (accelerator) =>
    keycaps(accelerator, info.platform, {
      space: t("common.space"),
      ctrl: t("common.ctrl"),
      rightCommand: t("settings.shortcut.caps.rightCommand"),
      rightOption: t(
        windows ? "settings.shortcut.keys.rightAlt" : "settings.shortcut.caps.rightOption",
      ),
      rightControl: t(
        windows ? "settings.shortcut.keys.rightCtrl" : "settings.shortcut.caps.rightControl",
      ),
      rightShift: t("settings.shortcut.keys.rightShift"),
      capsLock: t("settings.shortcut.keys.capsLock"),
    });
}
