import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  api,
  events,
  type AppInfo,
  type HistoryEntry,
  type MicrophoneAccess,
  type Provider,
  type Settings,
  type Stats,
  type Status,
  type Unsent,
} from "./lib/api";

export interface Snapshot {
  info: AppInfo;
  settings: Settings;
  providers: Provider[];
  status: Status;
  history: HistoryEntry[];
  stats: Stats;
  /** Dictations that couldn't be sent, newest first. */
  pending: Unsent[];
}

interface HablarValue extends Snapshot {
  provider: Provider | undefined;
  /** Saves a change; resolves to an error message when it was refused. */
  update: (patch: Partial<Settings>) => Promise<string | null>;
  /** Whether the system lets Hablar use the microphone. */
  microphone: MicrophoneAccess;
}

const HablarContext = createContext<HablarValue | null>(null);

export async function loadSnapshot(): Promise<Snapshot> {
  const [info, settings, providers, status, history, stats, pending] = await Promise.all([
    api.appInfo(),
    api.getSettings(),
    api.getProviders(),
    api.getStatus(),
    api.getHistory(),
    api.getStats(),
    api.getPending(),
  ]);
  return { info, settings, providers, status, history, stats, pending };
}

export function HablarProvider({
  initial,
  children,
}: {
  initial: Snapshot;
  children: ReactNode;
}) {
  const [settings, setSettings] = useState(initial.settings);
  const [status, setStatus] = useState(initial.status);
  const [history, setHistory] = useState(initial.history);
  const [stats, setStats] = useState(initial.stats);
  const [pending, setPending] = useState(initial.pending);
  // Changes made in quick succession build on each other, not on a render
  // that hasn't happened yet.
  const latest = useRef(initial.settings);

  useEffect(() => {
    const subscriptions = [
      events.status(setStatus),
      events.history(setHistory),
      events.stats(setStats),
      events.pending(setPending),
    ];
    return () => {
      subscriptions.forEach((s) => s.then((unlisten) => unlisten()));
    };
  }, []);

  const update = useCallback(async (patch: Partial<Settings>) => {
    const previous = latest.current;
    const next = { ...previous, ...patch };
    latest.current = next;
    setSettings(next);
    try {
      await api.saveSettings(next);
      return null;
    } catch (error) {
      // Only roll back if nothing newer was saved meanwhile.
      if (latest.current === next) {
        latest.current = previous;
        setSettings(previous);
      }
      return String(error);
    }
  }, []);

  const microphone = useMicrophoneAccess(initial.info.platform);

  const value = useMemo<HablarValue>(
    () => ({
      info: initial.info,
      providers: initial.providers,
      settings,
      status,
      history,
      stats,
      pending,
      provider: initial.providers.find((p) => p.id === settings.provider),
      update,
      microphone,
    }),
    [initial, settings, status, history, stats, pending, update, microphone],
  );

  return (
    <HablarContext.Provider value={value}>{children}</HablarContext.Provider>
  );
}

/**
 * Whether the system lets Hablar use the microphone, checked again whenever
 * the window comes back to the front: access taken away in the system
 * settings shows on Home before a dictation runs into it. Linux doesn't say.
 */
function useMicrophoneAccess(platform: string): MicrophoneAccess {
  const [access, setAccess] = useState<MicrophoneAccess>("unknown");

  useEffect(() => {
    if (platform !== "macos" && platform !== "windows") return;
    const check = () =>
      api
        .microphoneAccess()
        .then(setAccess)
        .catch(() => {});
    check();
    const unlisten = getCurrentWindow().onFocusChanged(({ payload: focused }) => {
      if (focused) check();
    });
    return () => {
      unlisten.then((stop) => stop()).catch(() => {});
    };
  }, [platform]);

  return access;
}

export function useHablar(): HablarValue {
  const value = useContext(HablarContext);
  if (!value) throw new Error("useHablar outside HablarProvider");
  return value;
}
