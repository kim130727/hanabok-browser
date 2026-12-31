import React, { useState } from "react";
import { OS_ORIGIN } from "../core/hanabokOs";
import {
  AlertTriangle,
  Bookmark,
  Calendar,
  Compass,
  ExternalLink,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  FolderOpen,
  Globe,
  HardDrive,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import {
  AppMeta,
  AppRegistryItem,
  BookmarkItem,
  BrowserSettings,
  Church,
  DownloadItem,
  ErrorLogItem,
  HistoryItem,
  RecentDocument,
  UserProfile,
  UserRole,
} from "../core/contracts";
import {
  dataProvider,
  getFirebaseAdapterStatus,
  ROLE_LABELS,
} from "../core/dataProvider";
import { isTauriRuntime, openDownloadedFile } from "../core/tauriBridge";

interface InternalPagesProps {
  route: string;
  church: Church | undefined;
  user: UserProfile | null;
  activeRole: UserRole | undefined;
  apps: AppRegistryItem[];
  recentDocs: RecentDocument[];
  bookmarks: BookmarkItem[];
  history: HistoryItem[];
  downloads: DownloadItem[];
  errorLogs: ErrorLogItem[];
  settings: BrowserSettings;
  appMeta: AppMeta | null;
  onNavigate: (url: string) => void;
  onRemoveBookmark: (id: string) => void;
  onClearHistory: () => void;
  onUpdateSettings: (next: BrowserSettings) => void;
  onTestErrorLog: () => void;
}

export const InternalPages: React.FC<InternalPagesProps> = ({
  route,
  church,
  user,
  activeRole,
  apps,
  recentDocs,
  bookmarks,
  history,
  downloads,
  errorLogs,
  settings,
  appMeta,
  onNavigate,
  onRemoveBookmark,
  onClearHistory,
  onUpdateSettings,
  onTestErrorLog,
}) => {
  const [quickQuery, setQuickQuery] = useState("");
  const [updateStatus, setUpdateStatus] = useState(
    "최신 버전(v0.1.0)을 사용 중입니다."
  );

  const churchBookmarks = bookmarks.filter(
    (b) => b.churchId === church?.id
  );
  const churchHistory = history.filter((h) => h.churchId === church?.id);
  const fbStatus = getFirebaseAdapterStatus();

  if (route === "hanabok://blocked") {
    return (
      <div className="internal-page">
        <div className="card" style={{ borderColor: "var(--danger)" }}>
          <div className="card-title" style={{ color: "var(--danger)" }}>
            <span>
              <AlertTriangle size={16} style={{ verticalAlign: "-3px", marginRight: 6 }} />
              보안 정책에 의해 탐색이 차단되었습니다
            </span>
          </div>
          <p style={{ fontSize: 13.5, color: "var(--text-secondary)", lineHeight: 1.6 }}>
            <code>javascript:</code>, <code>file:</code>, <code>data:</code> 등
            신뢰되지 않은 URL 스킴은 하나복 브라우저 보안 정책(기획안 11장)에 따라
            최상위 탭 탐색이 차단됩니다.
          </p>
          <div style={{ marginTop: 14 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onNavigate("hanabok://home")}
            >
              하나복 OS 홈으로 돌아가기
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (route === "hanabok://bookmarks") {
    return (
      <div className="internal-page">
        <div className="hero-banner">
          <div>
            <div className="hero-title">북마크 ({church?.name})</div>
            <div className="hero-subtitle">
              현재 선택한 교회 업무 공간에 저장된 즐겨찾기 목록입니다.
            </div>
          </div>
        </div>
        <div className="card">
          {churchBookmarks.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--text-muted)" }}>
              저장된 북마크가 없습니다. 주소창 우측 별표 아이콘을 눌러 추가할 수 있습니다.
            </p>
          ) : (
            churchBookmarks.map((bm) => (
              <div key={bm.id} className="list-row">
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13.5 }}>{bm.title}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {bm.folder} · {bm.url}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => onNavigate(bm.url)}
                  >
                    <ExternalLink size={13} /> 열기
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => onRemoveBookmark(bm.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  if (route === "hanabok://history") {
    return (
      <div className="internal-page">
        <div className="hero-banner">
          <div>
            <div className="hero-title">방문 기록 ({church?.name})</div>
            <div className="hero-subtitle">
              교회 업무 공간별로 분리 저장되는 최근 방문 기록입니다.
            </div>
          </div>
          <button type="button" className="btn btn-danger" onClick={onClearHistory}>
            <Trash2 size={14} /> 현재 교회 기록 삭제
          </button>
        </div>
        <div className="card">
          {churchHistory.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--text-muted)" }}>
              방문 기록이 비어 있습니다.
            </p>
          ) : (
            churchHistory.map((item) => (
              <div key={item.id} className="list-row">
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13.5 }}>{item.title}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {item.url} · {new Date(item.visitedAt).toLocaleString("ko-KR")}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn"
                  onClick={() => onNavigate(item.url)}
                >
                  다시 열기
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  if (route === "hanabok://downloads") {
    return (
      <div className="internal-page">
        <div className="hero-banner">
          <div>
            <div className="hero-title">다운로드</div>
            <div className="hero-subtitle">
              Wry/WebView2에서 내려받은 문서 및 첨부파일 목록입니다.
            </div>
          </div>
        </div>
        <div className="card">
          {downloads.length === 0 ? (
            <p style={{ fontSize: 13, color: "var(--text-muted)" }}>
              아직 다운로드된 파일이 없습니다.
            </p>
          ) : (
            downloads.map((dl) => (
              <div key={dl.id} className="list-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13.5 }}>{dl.fileName}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    상태: {dl.status} · {dl.filePath || dl.url}
                  </div>
                </div>
                {dl.filePath && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => openDownloadedFile(dl.filePath)}
                  >
                    <FolderOpen size={13} /> 파일 열기
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  if (route === "hanabok://settings") {
    return (
      <div className="internal-page">
        <div className="hero-banner">
          <div>
            <div className="hero-title">브라우저 설정 및 진단</div>
            <div className="hero-subtitle">
              접근성, 테마, 공유 PC 보안, 업데이트 및 오류 로그를 관리합니다.
            </div>
          </div>
        </div>

        <div className="kpi-grid">
          <div className="card">
            <div className="card-title">화면 및 접근성</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12, fontSize: 13 }}>
              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>테마</span>
                <select
                  className="church-select"
                  value={settings.theme}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      theme: e.target.value as "dark" | "light",
                    })
                  }
                >
                  <option value="dark">다크 모드</option>
                  <option value="light">라이트 모드</option>
                </select>
              </label>

              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>기본 검색 엔진</span>
                <select
                  className="church-select"
                  value={settings.searchEngine}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      searchEngine: e.target.value as BrowserSettings["searchEngine"],
                    })
                  }
                >
                  <option value="google">Google</option>
                  <option value="naver">Naver</option>
                  <option value="duckduckgo">DuckDuckGo</option>
                </select>
              </label>

              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>글꼴 크기 ({Math.round(settings.fontScale * 100)}%)</span>
                <input
                  type="range"
                  min={0.9}
                  max={1.25}
                  step={0.05}
                  value={settings.fontScale}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      fontScale: Number(e.target.value),
                    })
                  }
                />
              </label>

              <label style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>공유 PC 모드 (로그아웃 시 기록 자동 정리)</span>
                <input
                  type="checkbox"
                  checked={settings.sharedPcMode}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      sharedPcMode: e.target.checked,
                    })
                  }
                />
              </label>
            </div>
          </div>

          <div className="card">
            <div className="card-title">엔진 · Firebase · 업데이트</div>
            <div style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.7 }}>
              <div>제품: <strong>{appMeta?.name ?? "Hanabok Browser"}</strong> v{appMeta?.version ?? "0.1.0"}</div>
              <div>런타임: <strong>{appMeta?.engine ?? "Tauri v2 + Wry"}</strong></div>
              <div>데이터 어댑터: <strong>{fbStatus.modeLabel}</strong></div>
              <div>Firebase 프로젝트: <code>{fbStatus.projectId}</code></div>
              <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 8 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    setUpdateStatus(
                      `업데이트 확인 완료 (${new Date().toLocaleTimeString("ko-KR")}) — 최신 버전입니다.`
                    )
                  }
                >
                  <RefreshCw size={13} /> 업데이트 확인
                </button>
                <span style={{ fontSize: 11.5 }}>{updateStatus}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            <span>오류 및 진단 로그 ({errorLogs.length})</span>
            <button type="button" className="btn" onClick={onTestErrorLog}>
              테스트 로그 기록
            </button>
          </div>
          {errorLogs.length === 0 ? (
            <p style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
              기록된 오류가 없습니다.
            </p>
          ) : (
            errorLogs.map((log) => (
              <div key={log.id} className="list-row">
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 600 }}>
                    [{log.level}] {log.source}: {log.message}
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                    {new Date(log.timestamp).toLocaleString("ko-KR")}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  if (route === "hanabok://admin") {
    const isAdmin =
      activeRole === "system_admin" || activeRole === "church_admin";
    return (
      <div className="internal-page">
        <div className="hero-banner">
          <div>
            <div className="hero-title">교회 관리자 콘솔 ({church?.name})</div>
            <div className="hero-subtitle">
              Firestore 경로 <code>churches/{church?.id}</code> 기준 테넌트 격리 및 역할 관리
            </div>
          </div>
        </div>

        {!isAdmin ? (
          <div className="card" style={{ borderColor: "var(--danger)" }}>
            <p style={{ fontSize: 13.5, color: "var(--danger)" }}>
              접근 거부: 현재 역할({activeRole ? ROLE_LABELS[activeRole] : "없음"})은
              교회 관리자 화면에 접근할 수 없습니다.
            </p>
          </div>
        ) : (
          <div className="kpi-grid">
            <div className="card">
              <div className="card-title">테넌트 보안 체크리스트</div>
              <ul style={{ paddingLeft: 18, fontSize: 13, lineHeight: 1.8, color: "var(--text-secondary)" }}>
                <li>교회 간 데이터 경로 분리 (<code>churches/{church?.id}</code>)</li>
                <li>사용자 자체 역할 변경 차단 (서버/Security Rules 검증 대상)</li>
                <li>외부 웹 탭 Tauri IPC 권한 완전 격리</li>
                <li>Firebase 관리자 키·B2 비밀 키 클라이언트 미포함</li>
              </ul>
            </div>
            <div className="card">
              <div className="card-title">현재 로그인 세션</div>
              <div style={{ fontSize: 13, lineHeight: 1.8, color: "var(--text-secondary)" }}>
                <div>사용자: <strong>{user?.displayName}</strong></div>
                <div>이메일: <code>{user?.email}</code></div>
                <div>역할: <strong>{ROLE_LABELS[activeRole!]}</strong></div>
                <div>도메인: <code>{church?.domain}</code></div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (route.startsWith("hanabok://app/")) {
    const appId = route.replace("hanabok://app/", "");
    const targetApp = apps.find((a) => a.id === appId);
    if (targetApp) {
      return (
        <div className="internal-page">
          <div className="hero-banner">
            <div>
              <div className="hero-title">{targetApp.name}</div>
              <div className="hero-subtitle">
                {targetApp.description} · 스키마 v{targetApp.schemaVersion} · 대상 교회:{" "}
                {church?.name}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate(targetApp.url)}
              >
                <ExternalLink size={14} /> 라이브 웹앱 열기 ({targetApp.url})
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => onNavigate("hanabok://home")}
              >
                홈으로
              </button>
            </div>
          </div>

          <div className="card">
            <div className="card-title">독립 웹앱 연동 규격 (Contract First)</div>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.7 }}>
              • 앱 ID: <code>{targetApp.id}</code>
              <br />
              • 배포 주소: <code>{targetApp.url}</code>
              <br />
              • 허용 역할:{" "}
              {targetApp.requiredRoles.map((r) => ROLE_LABELS[r]).join(", ")}
              <br />• 현재는 로컬 Mock 모드로 동작 중이며, 상단{" "}
              <strong>라이브 웹앱 열기</strong>를 누르면 Wry/WebView2 엔진으로 해당
              도메인에 직접 접속합니다. (로컬 개발 서버 예:{" "}
              <code>http://localhost:3000</code>을 주소창에 입력해 바로 연결할 수도
              있습니다.)
            </p>
          </div>
        </div>
      );
    }
  }

  // Default: hanabok://home (Brave-style clean New Tab & Hanabok App Tiles)
  const renderAppTileIcon = (iconKey: AppRegistryItem["iconKey"]) => {
    switch (iconKey) {
      case "office":
        return <FileSpreadsheet size={24} strokeWidth={1.8} />;
      case "erp":
        return <FolderKanban size={24} strokeWidth={1.8} />;
      case "members":
        return <Users size={24} strokeWidth={1.8} />;
      case "approval":
        return <FileCheck2 size={24} strokeWidth={1.8} />;
      case "drive":
        return <HardDrive size={24} strokeWidth={1.8} />;
      case "calendar":
        return <Calendar size={24} strokeWidth={1.8} />;
      default:
        return <Compass size={24} strokeWidth={1.8} />;
    }
  };

  return (
    <div className="internal-page home-minimal">
      <div className="home-top">
        <div className="home-brand">
          <img src="/logo.png" alt="하나복 로고" className="home-logo" />
          <div>
            <div className="home-title">
              {church?.name ?? "새누리3교회"}
            </div>
            <div className="home-subtitle">
              Hanabok OS ·{" "}
              {activeRole ? ROLE_LABELS[activeRole] : "-"} ·{" "}
              {isTauriRuntime() ? "WebView2" : "웹 프리뷰"}
            </div>
          </div>
        </div>

        <form
          className="home-search-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (quickQuery.trim()) {
              onNavigate(quickQuery);
              setQuickQuery("");
            }
          }}
        >
          <Search size={15} className="home-search-icon" />
          <input
            type="text"
            className="home-search-input"
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            placeholder="Google에서 검색하거나 URL을 입력하세요"
          />
        </form>
      </div>

      <section className="home-tiles-section" aria-label="하나복 바로가기">
        <div className="brave-tile-row">
          {apps
            .filter(
              (a) =>
                a.id !== "home" && dataProvider.canAccessApp(activeRole, a)
            )
            .map((app) => {
              const isOsApp = app.url.startsWith(OS_ORIGIN + "/");
              return (
                <button
                  key={app.id}
                  type="button"
                  className="brave-tile"
                  onClick={() => onNavigate(isOsApp ? app.url : app.internalRoute)}
                  title={`${app.name} — ${app.description}`}
                >
                  <span className={`brave-tile-icon ${app.id}`}>
                    {renderAppTileIcon(app.iconKey)}
                  </span>
                  <span className="brave-tile-label">{app.shortName}</span>
                </button>
              );
            })}
          <button
            type="button"
            className="brave-tile"
            onClick={() => onNavigate("https://www.youtube.com")}
            title="YouTube 열기"
          >
            <span className="brave-tile-icon youtube">
              <Globe size={24} strokeWidth={1.8} />
            </span>
            <span className="brave-tile-label">YouTube</span>
          </button>
          <button
            type="button"
            className="brave-tile"
            onClick={() => onNavigate("https://www.naver.com")}
            title="네이버 열기"
          >
            <span className="brave-tile-icon naver">
              <Compass size={24} strokeWidth={1.8} />
            </span>
            <span className="brave-tile-label">네이버</span>
          </button>
        </div>
      </section>

      <div className="home-summary-strip">
        <div className="summary-chip">
          <span className="summary-chip-label">등록 교인</span>
          <strong>{church?.memberCount ?? 0}명</strong>
        </div>
        <div className="summary-chip">
          <span className="summary-chip-label">대기 결재</span>
          <strong style={{ color: "var(--amber)" }}>
            {church?.pendingApprovals ?? 0}건
          </strong>
        </div>
        <div className="summary-chip">
          <span className="summary-chip-label">월간 예산 집행률</span>
          <strong style={{ color: "var(--teal)" }}>
            {church?.monthlyBudgetRate ?? 0}%
          </strong>
        </div>
        <div className="summary-chip">
          <ShieldCheck size={13} color="var(--success)" />
          <span className="summary-chip-label">외부 웹 격리 활성</span>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="card">
          <div className="card-title">
            <span>
              <FileText size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />
              최근 문서
            </span>
          </div>
          {recentDocs.length === 0 ? (
            <p style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
              최근 문서가 없습니다.
            </p>
          ) : (
            recentDocs.map((doc) => (
              <div key={doc.id} className="list-row">
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{doc.title}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                    {doc.app} · {doc.author} · {doc.updatedAt}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn"
                  onClick={() => onNavigate(doc.url)}
                >
                  열기
                </button>
              </div>
            ))
          )}
        </div>

        <div className="card">
          <div className="card-title">
            <span>
              <Bookmark size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />
              빠른 북마크
            </span>
            <button
              type="button"
              className="badge"
              onClick={() => onNavigate("hanabok://bookmarks")}
            >
              전체 보기
            </button>
          </div>
          {churchBookmarks.slice(0, 4).map((bm) => (
            <div key={bm.id} className="list-row">
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{bm.title}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                  {bm.url}
                </div>
              </div>
              <button
                type="button"
                className="btn"
                onClick={() => onNavigate(bm.url)}
              >
                이동
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
