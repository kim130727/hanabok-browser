import { OS_ORIGIN } from "./hanabokOs";
import { invoke } from "@tauri-apps/api/core";
import { listen, UnlistenFn } from "@tauri-apps/api/event";
import { openPath } from "@tauri-apps/plugin-opener";
import {
  AppMeta,
  BookmarkItem,
  BrowserSettings,
  DownloadItem,
  ErrorLogItem,
  HistoryItem,
  LocalBrowserStore,
  TrustZone,
  ViewportBounds,
} from "./contracts";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

const FALLBACK_STORAGE_KEY = "hanabok_browser_web_fallback_v1";

const DEFAULT_SETTINGS: BrowserSettings = {
  theme: "light",
  searchEngine: "google",
  homeUrl: "hanabok://home",
  activeChurchId: "saenuree3",
  sidebarCollapsed: false,
  sharedPcMode: false,
  fontScale: 1.0,
};

function readFallbackStore(): LocalBrowserStore {
  try {
    const raw = localStorage.getItem(FALLBACK_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as LocalBrowserStore;
  } catch {
    // ignore
  }
  const now = new Date().toISOString();
  return {
    bookmarks: [
      {
        id: "bm-1",
        churchId: "saenuree3",
        title: "하나복 OS 대시보드",
        url: "hanabok://home",
        folder: "업무 기본",
        createdAt: now,
      },
      {
        id: "bm-2",
        churchId: "saenuree3",
        title: "네이버 (외부 웹 테스트)",
        url: "https://www.naver.com",
        folder: "외부 웹",
        createdAt: now,
      },
    ],
    history: [],
    downloads: [],
    errorLogs: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

function writeFallbackStore(store: LocalBrowserStore): void {
  try {
    localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore
  }
}

export interface NormalizedUrlResult {
  url: string;
  trustZone: TrustZone;
  isHttps: boolean;
  host: string;
}

export async function normalizeUrl(
  input: string,
  searchEngine: string
): Promise<NormalizedUrlResult> {
  if (isTauriRuntime()) {
    return invoke<NormalizedUrlResult>("normalize_url_cmd", {
      input,
      searchEngine,
    });
  }
  const trimmed = input.trim();
  if (!trimmed || trimmed.startsWith("hanabok://")) {
    const url = trimmed || "hanabok://home";
    return {
      url,
      trustZone: "internal_page",
      isHttps: true,
      host: url.replace("hanabok://", "").split("/")[0] || "home",
    };
  }
  if (/^(javascript|file|vbscript|data):/i.test(trimmed)) {
    return {
      url: "hanabok://blocked",
      trustZone: "blocked",
      isHttps: false,
      host: "blocked",
    };
  }
  const hasScheme = trimmed.includes("://");
  const looksLikeHost =
    !trimmed.includes(" ") &&
    (trimmed.includes(".") ||
      trimmed.startsWith("localhost") ||
      trimmed.startsWith("127.0.0.1"));
  let finalUrl = trimmed;
  if (!hasScheme && looksLikeHost) {
    finalUrl =
      trimmed.startsWith("localhost") || trimmed.startsWith("127.0.0.1")
        ? `http://${trimmed}`
        : `https://${trimmed}`;
  } else if (!hasScheme) {
    const q = encodeURIComponent(trimmed);
    finalUrl =
      searchEngine === "naver"
        ? `https://search.naver.com/search.naver?query=${q}`
        : searchEngine === "duckduckgo"
        ? `https://duckduckgo.com/?q=${q}`
        : `https://www.google.com/search?q=${q}`;
  }
  try {
    const u = new URL(finalUrl);
    const host = u.hostname.toLowerCase();
    const isTrusted =
      u.origin === OS_ORIGIN ||
      host === "hanabok.kr" ||
      host.endsWith(".hanabok.kr") ||
      host === "localhost" ||
      host === "127.0.0.1";
    return {
      url: u.toString(),
      trustZone: isTrusted ? "trusted_app" : "external_web",
      isHttps: u.protocol === "https:",
      host,
    };
  } catch {
    return {
      url: "hanabok://blocked",
      trustZone: "blocked",
      isHttps: false,
      host: "blocked",
    };
  }
}

export async function tabNavigate(
  tabId: string,
  url: string,
  bounds: ViewportBounds
): Promise<TrustZone> {
  if (!isTauriRuntime()) {
    return url.startsWith("hanabok://") ? "internal_page" : "external_web";
  }
  return invoke<TrustZone>("tab_navigate_cmd", { tabId, url, bounds });
}

export async function tabShow(
  tabId: string,
  bounds: ViewportBounds
): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("tab_show_cmd", { tabId, bounds });
}

export async function tabSetBounds(
  tabId: string,
  bounds: ViewportBounds
): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("tab_set_bounds_cmd", { tabId, bounds });
}

export async function tabHideAll(): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("tab_hide_all_cmd");
}

export async function tabClose(tabId: string): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke("tab_close_cmd", { tabId });
}

export function checkYoutubeSkip(tabId: string): Promise<string> {
  return invoke<string>("youtube_skip_cmd", { tabId });
}

export type OpenInFreetubeStatus =
  | "requested"
  | "not_installed"
  | "invalid_url"
  | "inactive"
  | "busy"
  | "shared_pc_disabled"
  | "failed";

export interface OpenInFreetubeResult {
  status: OpenInFreetubeStatus;
  pausedOriginal: boolean;
  cleanUrl: string | null;
}

export async function openInFreetube(
  tabId: string
): Promise<OpenInFreetubeResult> {
  if (!isTauriRuntime()) {
    return {
      status: "not_installed",
      pausedOriginal: false,
      cleanUrl: null,
    };
  }
  return invoke<OpenInFreetubeResult>("open_in_freetube_cmd", { tabId });
}

export async function resumeYoutubeVideo(tabId: string): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  return invoke<boolean>("resume_youtube_video_cmd", { tabId });
}

export async function setAdblockEnabled(
  enabled: boolean,
  tabId?: string
): Promise<boolean> {
  if (!isTauriRuntime()) return enabled;
  return invoke<boolean>("set_adblock_enabled_cmd", {
    enabled,
    tabId: tabId ?? null,
  });
}

export async function getAdblockEnabled(): Promise<boolean> {
  if (!isTauriRuntime()) return true;
  return invoke<boolean>("get_adblock_enabled_cmd");
}

export async function tabAction(
  tabId: string,
  action: "back" | "forward" | "reload" | "print"
): Promise<void> {
  if (!isTauriRuntime()) {
    if (action === "print") window.print();
    return;
  }
  await invoke("tab_action_cmd", { tabId, action });
}

export async function loadStore(): Promise<LocalBrowserStore> {
  if (isTauriRuntime()) {
    return invoke<LocalBrowserStore>("load_store_cmd");
  }
  return readFallbackStore();
}

export async function saveSettings(
  settings: BrowserSettings
): Promise<BrowserSettings> {
  if (isTauriRuntime()) {
    return invoke<BrowserSettings>("save_settings_cmd", { settings });
  }
  const store = readFallbackStore();
  store.settings = settings;
  writeFallbackStore(store);
  return settings;
}

export async function addBookmark(
  churchId: string,
  title: string,
  url: string,
  folder = "일반"
): Promise<BookmarkItem> {
  if (isTauriRuntime()) {
    return invoke<BookmarkItem>("add_bookmark_cmd", {
      churchId,
      title,
      url,
      folder,
    });
  }
  const store = readFallbackStore();
  const item: BookmarkItem = {
    id: `bm-${Date.now()}`,
    churchId,
    title,
    url,
    folder,
    createdAt: new Date().toISOString(),
  };
  store.bookmarks.unshift(item);
  writeFallbackStore(store);
  return item;
}

export async function removeBookmark(id: string): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("remove_bookmark_cmd", { id });
    return;
  }
  const store = readFallbackStore();
  store.bookmarks = store.bookmarks.filter((b) => b.id !== id);
  writeFallbackStore(store);
}

export async function recordHistory(
  churchId: string,
  title: string,
  url: string
): Promise<HistoryItem> {
  if (isTauriRuntime()) {
    return invoke<HistoryItem>("record_history_cmd", { churchId, title, url });
  }
  const store = readFallbackStore();
  const item: HistoryItem = {
    id: `his-${Date.now()}`,
    churchId,
    title,
    url,
    visitedAt: new Date().toISOString(),
  };
  store.history.unshift(item);
  store.history = store.history.slice(0, 200);
  writeFallbackStore(store);
  return item;
}

export async function clearHistory(churchId?: string): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("clear_history_cmd", { churchId: churchId ?? null });
    return;
  }
  const store = readFallbackStore();
  store.history = churchId
    ? store.history.filter((h) => h.churchId !== churchId)
    : [];
  writeFallbackStore(store);
}

export async function logError(
  level: string,
  source: string,
  message: string
): Promise<ErrorLogItem> {
  if (isTauriRuntime()) {
    return invoke<ErrorLogItem>("log_error_cmd", { level, source, message });
  }
  const store = readFallbackStore();
  const item: ErrorLogItem = {
    id: `err-${Date.now()}`,
    level,
    source,
    message,
    timestamp: new Date().toISOString(),
  };
  store.errorLogs.unshift(item);
  writeFallbackStore(store);
  return item;
}

export async function clearSensitiveSession(): Promise<void> {
  if (isTauriRuntime()) {
    await invoke("clear_sensitive_session_cmd");
  }
}

export async function openDownloadedFile(filePath: string): Promise<void> {
  if (isTauriRuntime() && filePath) {
    await openPath(filePath);
  }
}

export async function getAppMeta(): Promise<AppMeta> {
  if (isTauriRuntime()) {
    return invoke<AppMeta>("get_app_meta_cmd");
  }
  return {
    name: "Hanabok Browser (Web Preview)",
    version: "0.1.0",
    engine: "Standard Web Browser",
    os: "web",
    arch: "browser",
  };
}

export async function subscribeBrowserEvents(handlers: {
  onNavigated: (payload: {
    tabId: string;
    url: string;
    trustZone: TrustZone;
  }) => void;
  onTitleChanged: (payload: { tabId: string; title: string }) => void;
  onDownloadUpdated: (payload: DownloadItem) => void;
  onFullscreenChanged?: (payload: { tabId: string; fullscreen: boolean }) => void;
  onShieldUpdated?: (payload: { tabId: string; blockedCount: number }) => void;
}): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => {};
  }
  const un1 = await listen<{
    tabId: string;
    url: string;
    trustZone: TrustZone;
  }>("tab-navigated", (e) => handlers.onNavigated(e.payload));
  const un2 = await listen<{ tabId: string; title: string }>(
    "tab-title-changed",
    (e) => handlers.onTitleChanged(e.payload)
  );
  const un3 = await listen<DownloadItem>("download-updated", (e) =>
    handlers.onDownloadUpdated(e.payload)
  );
  const un4 = await listen<{ tabId: string; fullscreen: boolean }>(
    "tab-fullscreen-changed",
    (e) => handlers.onFullscreenChanged?.(e.payload)
  );
  const un5 = await listen<{ tabId: string; blockedCount: number }>(
    "tab-shield-updated",
    (e) => handlers.onShieldUpdated?.(e.payload)
  );
  return () => {
    un1();
    un2();
    un3();
    un4();
    un5();
  };
}
