import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Globe } from "lucide-react";
import { AddressBar } from "./components/AddressBar";
import { osAppUrl } from "./core/hanabokOs";
import { InternalPages } from "./components/InternalPages";
import { RightPanel } from "./components/RightPanel";
import { ShieldLaunchFeedback, ShieldPanel } from "./components/ShieldPanel";
import { Sidebar } from "./components/Sidebar";
import { TabBar } from "./components/TabBar";
import {
  AppMeta,
  AppRegistryItem,
  BrowserSettings,
  BrowserTab,
  Church,
  LocalBrowserStore,
  NotificationItem,
  RecentDocument,
  UserProfile,
  ViewportBounds,
} from "./core/contracts";
import { dataProvider } from "./core/dataProvider";
import {
  addBookmark,
  clearHistory,
  clearSensitiveSession,
  getAdblockEnabled,
  getAppMeta,
  isTauriRuntime,
  checkYoutubeSkip,
  loadStore,
  logError,
  normalizeUrl,
  openInFreetube,
  recordHistory,
  removeBookmark,
  resumeYoutubeVideo,
  saveSettings,
  setAdblockEnabled,
  subscribeBrowserEvents,
  tabAction,
  tabClose,
  tabHideAll,
  tabNavigate,
  tabSetBounds,
  tabShow,
} from "./core/tauriBridge";

function createInitialTab(churchId: string): BrowserTab {
  return {
    id: `t-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    title: "하나복 OS 홈",
    url: "hanabok://home",
    trustZone: "internal_page",
    churchId,
    isLoading: false,
  };
}

function titleForInternalRoute(route: string): string {
  if (route === "hanabok://home") return "하나복 OS 홈";
  if (route === "hanabok://bookmarks") return "북마크";
  if (route === "hanabok://history") return "방문 기록";
  if (route === "hanabok://downloads") return "다운로드";
  if (route === "hanabok://settings") return "설정 및 진단";
  if (route === "hanabok://admin") return "교회 관리자";
  if (route === "hanabok://blocked") return "차단된 페이지";
  if (route.startsWith("hanabok://app/")) {
    return `Hanabok ${route.replace("hanabok://app/", "").toUpperCase()}`;
  }
  return "Hanabok OS";
}

export default function App() {
  const [store, setStore] = useState<LocalBrowserStore>({
    bookmarks: [],
    history: [],
    downloads: [],
    errorLogs: [],
    settings: {
      theme: "light",
      searchEngine: "google",
      homeUrl: "hanabok://home",
      activeChurchId: "saenuree3",
      sidebarCollapsed: false,
      sharedPcMode: false,
      fontScale: 1.0,
    },
  });

  const [user, setUser] = useState<UserProfile | null>(null);
  const [churches, setChurches] = useState<Church[]>([]);
  const [registry, setApps] = useState<AppRegistryItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [recentDocs, setRecentDocs] = useState<RecentDocument[]>([]);
  const [appMeta, setAppMeta] = useState<AppMeta | null>(null);

  const [tabs, setTabs] = useState<BrowserTab[]>(() => [
    createInitialTab("saenuree3"),
  ]);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0].id);
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(false);
  const [shieldOpen, setShieldOpen] = useState<boolean>(false);
  const [adblockEnabled, setAdblockEnabledState] = useState<boolean>(true);
  const [blockedCounts, setBlockedCounts] = useState<Record<string, number>>({});
  const [freetubeLaunching, setFreetubeLaunching] = useState<boolean>(false);
  const [shieldFeedback, setShieldFeedback] =
    useState<ShieldLaunchFeedback | null>(null);
  const [isTabFullscreen, setIsTabFullscreen] = useState<boolean>(false);
  const [autoSkip, setAutoSkip] = useState(false);
  const [skipState, setSkipState] = useState("inactive");
  const [statusMessage, setStatusMessage] = useState<string>("준비됨");

  const viewportRef = useRef<HTMLDivElement>(null);
  const addressInputRef = useRef<HTMLInputElement>(null);
  const shieldButtonRef = useRef<HTMLButtonElement>(null);
  const freetubeRequestLockRef = useRef<boolean>(false);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0],
    [tabs, activeTabId]
  );

  const activeChurchId = store.settings.activeChurchId;

  useEffect(() => {
    setSkipState("outside");
    if (!autoSkip || !isTauriRuntime() || activeTab.trustZone !== "external_web") return;
    let stopped = false;
    let pending = false;
    const check = async () => {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const result = await checkYoutubeSkip(activeTab.id);
        if (!stopped) setSkipState(result);
      } catch {
        if (!stopped) setSkipState("error");
      } finally {
        pending = false;
      }
    };
    void check();
    const timer = window.setInterval(check, 750);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [autoSkip, activeTab.id, activeTab.url, activeTab.trustZone]);

  const apps = useMemo(
    () => registry.map(app => ({
      ...app,
      url: osAppUrl(app.internalRoute) ?? app.url,
    })),
    [registry]
  );
  const activeChurch = useMemo(
    () => churches.find((c) => c.id === activeChurchId) ?? churches[0],
    [churches, activeChurchId]
  );
  const activeRole = user?.memberships[activeChurchId];

  const getViewportBounds = useCallback((): ViewportBounds => {
    const el = viewportRef.current;
    if (!el) return { x: 208, y: 84, width: 960, height: 640 };
    const rect = el.getBoundingClientRect();
    return {
      x: Math.round(rect.left),
      y: Math.round(rect.top),
      width: Math.max(100, Math.round(rect.width)),
      height: Math.max(100, Math.round(rect.height)),
    };
  }, []);

  // Initial load of store, tenant data, and app meta
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedStore, currentUser, churchList, appList, meta, adblockOn] =
        await Promise.all([
          loadStore(),
          dataProvider.getCurrentUser(),
          dataProvider.getChurches(),
          dataProvider.getAppRegistry(),
          getAppMeta(),
          getAdblockEnabled(),
        ]);
      if (!mounted) return;
      setStore(loadedStore);
      setUser(currentUser);
      setChurches(churchList);
      setApps(appList);
      setAppMeta(meta);
      setAdblockEnabledState(adblockOn);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Load tenant-scoped notifications & recent docs whenever church changes
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [notis, docs] = await Promise.all([
        dataProvider.getNotifications(activeChurchId),
        dataProvider.getRecentDocuments(activeChurchId),
      ]);
      if (!mounted) return;
      setNotifications(notis);
      setRecentDocs(docs);
    })();
    return () => {
      mounted = false;
    };
  }, [activeChurchId]);

  // Apply theme and accessibility font scale
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", store.settings.theme);
    document.documentElement.style.fontSize = `${Math.round(
      store.settings.fontScale * 16
    )}px`;
  }, [store.settings.theme, store.settings.fontScale]);

  // Subscribe to native Tauri child webview events
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    subscribeBrowserEvents({
      onNavigated: ({ tabId, url, trustZone }) => {
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId ? { ...t, url, trustZone, isLoading: false } : t
          )
        );
      },
      onTitleChanged: ({ tabId, title }) => {
        setTabs((prev) =>
          prev.map((t) =>
            t.id === tabId ? { ...t, title: title || t.url } : t
          )
        );
      },
      onDownloadUpdated: (item) => {
        setStore((prev) => {
          const exists = prev.downloads.some((d) => d.id === item.id);
          const downloads = exists
            ? prev.downloads.map((d) => (d.id === item.id ? item : d))
            : [item, ...prev.downloads];
          return { ...prev, downloads };
        });
        setStatusMessage(`다운로드: ${item.fileName} (${item.status})`);
      },
      onFullscreenChanged: ({ fullscreen }) => {
        setIsTabFullscreen(fullscreen);
      },
      onShieldUpdated: ({ tabId, blockedCount }) => {
        setBlockedCounts((prev) =>
          prev[tabId] === blockedCount ? prev : { ...prev, [tabId]: blockedCount }
        );
      },
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  // Keep native child webview bounds synced on resize / sidebar / right panel changes
  useEffect(() => {
    const syncBounds = () => {
      if (!activeTab) return;
      if (
        activeTab.trustZone === "internal_page" ||
        activeTab.trustZone === "blocked"
      ) {
        tabHideAll().catch(() => {});
      } else {
        tabSetBounds(activeTab.id, getViewportBounds()).catch(() => {});
      }
    };

    const observer = new ResizeObserver(syncBounds);
    if (viewportRef.current) {
      observer.observe(viewportRef.current);
    }
    window.addEventListener("resize", syncBounds);
    syncBounds();

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", syncBounds);
    };
  }, [
    activeTab?.id,
    activeTab?.trustZone,
    store.settings.sidebarCollapsed,
    rightPanelOpen,
    shieldOpen,
    isTabFullscreen,
    getViewportBounds,
  ]);

  const navigateActiveTab = useCallback(
    async (rawInput: string) => {
      if (!activeTab) return;
      try {
        const normalized = await normalizeUrl(
          osAppUrl(rawInput.trim()) ?? rawInput,
          store.settings.searchEngine
        );
        const nextTitle =
          normalized.trustZone === "internal_page" ||
          normalized.trustZone === "blocked"
            ? titleForInternalRoute(normalized.url)
            : normalized.host || normalized.url;

        setTabs((prev) =>
          prev.map((t) =>
            t.id === activeTab.id
              ? {
                  ...t,
                  url: normalized.url,
                  title: nextTitle,
                  trustZone: normalized.trustZone,
                  isLoading:
                    normalized.trustZone === "external_web" ||
                    normalized.trustZone === "trusted_app",
                }
              : t
          )
        );

        if (
          normalized.trustZone === "internal_page" ||
          normalized.trustZone === "blocked"
        ) {
          await tabHideAll();
        } else {
          await tabNavigate(activeTab.id, normalized.url, getViewportBounds());
        }

        if (normalized.trustZone !== "blocked") {
          const hist = await recordHistory(
            activeChurchId,
            nextTitle,
            normalized.url
          );
          setStore((prev) => ({
            ...prev,
            history: [hist, ...prev.history].slice(0, 200),
          }));
        }
        setStatusMessage(`이동: ${normalized.url}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setStatusMessage(`오류: ${msg}`);
        const entry = await logError("ERROR", "navigation", msg);
        setStore((prev) => ({
          ...prev,
          errorLogs: [entry, ...prev.errorLogs],
        }));
      }
    },
    [activeTab, store.settings.searchEngine, activeChurchId, getViewportBounds]
  );

  const handleSelectTab = useCallback(
    async (tabId: string) => {
      setActiveTabId(tabId);
      const target = tabs.find((t) => t.id === tabId);
      if (!target) return;
      if (
        target.trustZone === "internal_page" ||
        target.trustZone === "blocked"
      ) {
        await tabHideAll();
      } else {
        await tabShow(target.id, getViewportBounds());
      }
    },
    [tabs, getViewportBounds]
  );

  const handleNewTab = useCallback(async () => {
    const newTab = createInitialTab(activeChurchId);
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
    await tabHideAll();
    setTimeout(() => addressInputRef.current?.focus(), 30);
  }, [activeChurchId]);

  const handleCloseTab = useCallback(
    async (tabId: string) => {
      await tabClose(tabId);
      setTabs((prev) => {
        if (prev.length <= 1) return prev;
        const idx = prev.findIndex((t) => t.id === tabId);
        const remaining = prev.filter((t) => t.id !== tabId);
        if (tabId === activeTabId) {
          const next = remaining[Math.max(0, idx - 1)];
          setActiveTabId(next.id);
          if (
            next.trustZone === "internal_page" ||
            next.trustZone === "blocked"
          ) {
            tabHideAll().catch(() => {});
          } else {
            tabShow(next.id, getViewportBounds()).catch(() => {});
          }
        }
        return remaining;
      });
    },
    [activeTabId, getViewportBounds]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "t") {
        e.preventDefault();
        handleNewTab();
      } else if (e.ctrlKey && e.key.toLowerCase() === "w") {
        e.preventDefault();
        if (tabs.length > 1) handleCloseTab(activeTabId);
      } else if (e.ctrlKey && e.key.toLowerCase() === "l") {
        e.preventDefault();
        addressInputRef.current?.focus();
        addressInputRef.current?.select();
      } else if (e.ctrlKey && e.key.toLowerCase() === "r") {
        e.preventDefault();
        if (
          activeTab &&
          activeTab.trustZone !== "internal_page" &&
          activeTab.trustZone !== "blocked"
        ) {
          tabAction(activeTab.id, "reload").catch(() => {});
        }
      } else if (e.ctrlKey && e.key.toLowerCase() === "p") {
        e.preventDefault();
        if (
          activeTab &&
          activeTab.trustZone !== "internal_page" &&
          activeTab.trustZone !== "blocked"
        ) {
          tabAction(activeTab.id, "print").catch(() => {});
        } else {
          window.print();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleNewTab, handleCloseTab, tabs.length, activeTabId, activeTab]);

  const updateSettings = async (next: BrowserSettings) => {
    const saved = await saveSettings(next);
    setStore((prev) => ({ ...prev, settings: saved }));
  };

  const isCurrentBookmarked = useMemo(
    () =>
      store.bookmarks.some(
        (b) => b.churchId === activeChurchId && b.url === activeTab?.url
      ),
    [store.bookmarks, activeChurchId, activeTab?.url]
  );

  const handleToggleBookmark = async () => {
    if (!activeTab) return;
    const existing = store.bookmarks.find(
      (b) => b.churchId === activeChurchId && b.url === activeTab.url
    );
    if (existing) {
      await removeBookmark(existing.id);
      setStore((prev) => ({
        ...prev,
        bookmarks: prev.bookmarks.filter((b) => b.id !== existing.id),
      }));
      setStatusMessage("북마크에서 제거되었습니다.");
    } else {
      const added = await addBookmark(
        activeChurchId,
        activeTab.title || activeTab.url,
        activeTab.url,
        activeTab.trustZone === "external_web" ? "외부 웹" : "하나복 앱"
      );
      setStore((prev) => ({
        ...prev,
        bookmarks: [added, ...prev.bookmarks],
      }));
      setStatusMessage("북마크에 추가되었습니다.");
    }
  };

  const handleCloseShield = useCallback(() => {
    setShieldOpen(false);
    window.setTimeout(() => shieldButtonRef.current?.focus(), 0);
  }, []);

  const handleToggleShield = useCallback(() => {
    setShieldOpen((prev) => {
      const next = !prev;
      if (next) {
        setRightPanelOpen(false);
      } else {
        window.setTimeout(() => shieldButtonRef.current?.focus(), 0);
      }
      return next;
    });
  }, []);

  const handleToggleRightPanel = useCallback(() => {
    setRightPanelOpen((prev) => {
      const next = !prev;
      if (next) {
        setShieldOpen(false);
      }
      return next;
    });
  }, []);

  const handleOpenInFreetube = useCallback(async () => {
    if (!activeTab || freetubeRequestLockRef.current) return;
    freetubeRequestLockRef.current = true;
    setFreetubeLaunching(true);
    const requestTabId = activeTab.id;
    const requestVideoUrl = activeTab.url;
    try {
      const result = await openInFreetube(requestTabId);
      setShieldFeedback({
        tabId: requestTabId,
        videoUrl: requestVideoUrl,
        result,
      });
      // Diagnostic log records ONLY feature name and result code (no video ID or URL).
      const entry = await logError("INFO", "shield", `open_in_freetube:${result.status}`);
      setStore((prev) => ({
        ...prev,
        errorLogs: [entry, ...prev.errorLogs].slice(0, 100),
      }));
      if (result.status === "requested") {
        setStatusMessage("FreeTube에 열기 요청을 보냈습니다.");
      } else if (result.status === "not_installed") {
        setStatusMessage("FreeTube가 설치되어 있지 않습니다.");
      } else if (result.status === "shared_pc_disabled") {
        setStatusMessage("공유 PC 모드에서는 외부 앱 연결이 비활성화됩니다.");
      }
    } catch {
      setShieldFeedback({
        tabId: requestTabId,
        videoUrl: requestVideoUrl,
        result: { status: "failed", pausedOriginal: false, cleanUrl: null },
      });
      const entry = await logError("ERROR", "shield", "open_in_freetube:error");
      setStore((prev) => ({
        ...prev,
        errorLogs: [entry, ...prev.errorLogs].slice(0, 100),
      }));
      setStatusMessage("FreeTube 실행 요청 중 오류가 발생했습니다.");
    } finally {
      freetubeRequestLockRef.current = false;
      setFreetubeLaunching(false);
    }
  }, [activeTab]);

  const handleResumeOriginalVideo = useCallback(async () => {
    if (!activeTab) return;
    try {
      await resumeYoutubeVideo(activeTab.id);
    } catch {
      // ignore resume errors; user can still click play in the tab
    }
    setShieldFeedback(null);
    setStatusMessage("현재 탭에서 계속 시청합니다.");
  }, [activeTab]);

  const handleOpenExternalInNewTab = useCallback(
    async (rawUrl: string) => {
      const normalized = await normalizeUrl(rawUrl, store.settings.searchEngine);
      if (normalized.trustZone === "blocked") return;
      const newTab: BrowserTab = {
        id: `t-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        title: normalized.host || normalized.url,
        url: normalized.url,
        trustZone: normalized.trustZone,
        churchId: activeChurchId,
        isLoading: true,
      };
      setTabs((prev) => [...prev, newTab]);
      setActiveTabId(newTab.id);
      await tabNavigate(newTab.id, normalized.url, getViewportBounds());
      setStatusMessage(`새 탭 열기: ${normalized.host || normalized.url}`);
    },
    [store.settings.searchEngine, activeChurchId, getViewportBounds]
  );

  const handleCopyCleanLink = useCallback(async (cleanUrl: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(cleanUrl);
      setStatusMessage("영상 링크를 클립보드에 복사했습니다.");
      return true;
    } catch {
      setStatusMessage("클립보드 복사에 실패했습니다.");
      return false;
    }
  }, []);

  const handleAdblockChange = useCallback(
    async (enabled: boolean) => {
      setAdblockEnabledState(enabled);
      try {
        await setAdblockEnabled(
          enabled,
          activeTab?.trustZone === "external_web" ? activeTab.id : undefined
        );
        setStatusMessage(
          enabled
            ? "Hanabok Shield 광고 차단을 켰습니다."
            : "Hanabok Shield 광고 차단을 껐습니다."
        );
      } catch {
        setStatusMessage("광고 차단 설정 변경 중 오류가 발생했습니다.");
      }
    },
    [activeTab?.id, activeTab?.trustZone]
  );

  const handleLogout = async () => {
    await clearSensitiveSession();
    setAutoSkip(false);
    setSkipState("inactive");
    setShieldFeedback(null);
    setBlockedCounts({});
    setShieldOpen(false);
    const freshTab = createInitialTab(activeChurchId);
    setTabs([freshTab]);
    setActiveTabId(freshTab.id);
    if (store.settings.sharedPcMode) {
      setStore((prev) => ({ ...prev, history: [] }));
    }
    setStatusMessage(
      store.settings.sharedPcMode
        ? "공유 PC 로그아웃 완료: 활성 탭 세션, Shield 임시 설정 및 방문 기록이 정리되었습니다."
        : "세션 로그아웃 완료: 외부 웹뷰 세션이 정리되었습니다."
    );
  };

  const isExternalViewportActive =
    activeTab.trustZone === "external_web" ||
    activeTab.trustZone === "trusted_app";

  return (
    <div className="browser-shell">
      {!isTabFullscreen && (
        <TabBar
          tabs={tabs}
          activeTabId={activeTab.id}
          onSelectTab={handleSelectTab}
          onCloseTab={handleCloseTab}
          onNewTab={handleNewTab}
        />
      )}

      {!isTabFullscreen && (
        <AddressBar
          activeTab={activeTab}
          inputRef={addressInputRef}
          shieldButtonRef={shieldButtonRef}
          isBookmarked={isCurrentBookmarked}
          theme={store.settings.theme}
          rightPanelOpen={rightPanelOpen}
          shieldOpen={shieldOpen}
          shieldActive={adblockEnabled || autoSkip}
          onNavigate={navigateActiveTab}
          onBack={() => tabAction(activeTab.id, "back").catch(() => {})}
          onForward={() => tabAction(activeTab.id, "forward").catch(() => {})}
          onReload={() => {
            if (isExternalViewportActive) {
              tabAction(activeTab.id, "reload").catch(() => {});
            }
          }}
          onHome={() => navigateActiveTab("hanabok://home")}
          onToggleBookmark={handleToggleBookmark}
          onToggleShield={handleToggleShield}
          onOpenInternal={(route) => navigateActiveTab(route)}
          onPrint={() => {
            if (isExternalViewportActive) {
              tabAction(activeTab.id, "print").catch(() => {});
            } else {
              window.print();
            }
          }}
          onToggleTheme={() =>
            updateSettings({
              ...store.settings,
              theme: store.settings.theme === "dark" ? "light" : "dark",
            })
          }
          onToggleRightPanel={handleToggleRightPanel}
          onLogout={handleLogout}
        />
      )}

      <div className="workspace-body">
        {!isTabFullscreen && (
          <Sidebar
            collapsed={store.settings.sidebarCollapsed}
            apps={apps}
            activeRole={activeRole}
            currentUrl={activeTab.url}
            rightPanelOpen={rightPanelOpen}
            onToggleCollapse={() =>
              updateSettings({
                ...store.settings,
                sidebarCollapsed: !store.settings.sidebarCollapsed,
              })
            }
            onOpenRoute={(route) => navigateActiveTab(route)}
            onOpenAiPanel={() => {
              setShieldOpen(false);
              setRightPanelOpen(true);
            }}
          />
        )}

        <main className="viewport-host" ref={viewportRef}>
          {isExternalViewportActive ? (
            <div className="webview-placeholder">
              <Globe size={36} color="var(--accent)" />
              <div style={{ fontSize: 15, fontWeight: 700, color: "var(--text-primary)" }}>
                {isTauriRuntime()
                  ? `네이티브 Wry/WebView2 렌더링 중: ${activeTab.url}`
                  : `웹 프리뷰 모드 — 외부 URL: ${activeTab.url}`}
              </div>
              <p style={{ fontSize: 13, maxWidth: 480, lineHeight: 1.6 }}>
                {isTauriRuntime()
                  ? "격리된 자식 WebView가 이 영역에 표시됩니다. (Tauri IPC 권한 0)"
                  : "Tauri 데스크톱 앱(`npm run tauri:dev` 또는 빌드된 실행 파일)에서 실행하면 X-Frame-Options 제약 없이 모든 웹페이지가 이 영역에 네이티브 WebView2로 렌더링됩니다."}
              </p>
              <button
                type="button"
                className="btn"
                onClick={() => navigateActiveTab("hanabok://home")}
              >
                하나복 OS 홈으로 돌아가기
              </button>
            </div>
          ) : (
            <InternalPages
              route={activeTab.url}
              church={activeChurch}
              user={user}
              activeRole={activeRole}
              apps={apps}
              recentDocs={recentDocs}
              bookmarks={store.bookmarks}
              history={store.history}
              downloads={store.downloads}
              errorLogs={store.errorLogs}
              settings={store.settings}
              appMeta={appMeta}
              onNavigate={navigateActiveTab}
              onRemoveBookmark={async (id) => {
                await removeBookmark(id);
                setStore((prev) => ({
                  ...prev,
                  bookmarks: prev.bookmarks.filter((b) => b.id !== id),
                }));
              }}
              onClearHistory={async () => {
                await clearHistory(activeChurchId);
                setStore((prev) => ({
                  ...prev,
                  history: prev.history.filter(
                    (h) => h.churchId !== activeChurchId
                  ),
                }));
                setStatusMessage("현재 교회의 방문 기록이 삭제되었습니다.");
              }}
              onUpdateSettings={updateSettings}
              onTestErrorLog={async () => {
                const entry = await logError(
                  "INFO",
                  "diagnostics",
                  `진단 테스트 로그 (${activeChurch?.name})`
                );
                setStore((prev) => ({
                  ...prev,
                  errorLogs: [entry, ...prev.errorLogs],
                }));
              }}
            />
          )}
        </main>

        {!isTabFullscreen && shieldOpen && (
          <ShieldPanel
            activeTab={activeTab}
            adblockEnabled={adblockEnabled}
            blockedCount={blockedCounts[activeTab.id] ?? 0}
            autoSkip={autoSkip}
            skipState={skipState}
            sharedPcMode={store.settings.sharedPcMode}
            launching={freetubeLaunching}
            feedback={shieldFeedback}
            onAdblockChange={handleAdblockChange}
            onAutoSkipChange={setAutoSkip}
            onOpenInFreetube={handleOpenInFreetube}
            onResumeOriginal={handleResumeOriginalVideo}
            onDismissFeedback={() => setShieldFeedback(null)}
            onOpenDownloadPage={handleOpenExternalInNewTab}
            onCopyCleanLink={handleCopyCleanLink}
            onClose={handleCloseShield}
          />
        )}

        {!isTabFullscreen && rightPanelOpen && (
          <RightPanel
            autoSkip={autoSkip}
            skipState={skipState}
            onAutoSkipChange={setAutoSkip}
            church={activeChurch}
            trustZone={activeTab.trustZone}
            notifications={notifications}
            onClose={() => setRightPanelOpen(false)}
          />
        )}
      </div>

      {!isTabFullscreen && (
        <footer className="status-bar">
          <span>{statusMessage}</span>
          <span>
            Hanabok OS (Firebase 세션 연동) · {appMeta?.engine ?? "Tauri v2 + Wry"} ·{" "}
            {tabs.length}개 탭
          </span>
        </footer>
      )}
    </div>
  );
}
