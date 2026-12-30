import React from "react";
import {
  Bot,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  FileCheck2,
  FileSpreadsheet,
  FolderKanban,
  HardDrive,
  Home,
  Shield,
  Tv,
  Users,
  Youtube,
} from "lucide-react";
import { AppRegistryItem, UserRole } from "../core/contracts";
import { dataProvider } from "../core/dataProvider";
import { OS_ORIGIN } from "../core/hanabokOs";

const tvHome = "https://invidious.tiekoetter.com/";

function youtubeFallback(currentUrl: string) {
  const url = new URL(currentUrl);
  const id = url.searchParams.get("v");
  if (url.pathname === "/watch" && id && /^[\w-]{11}$/.test(id)) {
    return `https://www.youtube.com/watch?v=${id}`;
  }
  const query = url.searchParams.get("q") || url.searchParams.get("search_query");
  if (url.pathname === "/search" && query) {
    return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  }
  return "https://www.youtube.com/";
}

interface SidebarProps {
  collapsed: boolean;
  apps: AppRegistryItem[];
  activeRole: UserRole | undefined;
  currentUrl: string;
  rightPanelOpen: boolean;
  onToggleCollapse: () => void;
  onOpenRoute: (route: string) => void;
  onOpenAiPanel: () => void;
}

function renderIcon(iconKey: AppRegistryItem["iconKey"]) {
  switch (iconKey) {
    case "home":
      return <Home size={16} />;
    case "office":
      return <FileSpreadsheet size={16} />;
    case "erp":
      return <FolderKanban size={16} />;
    case "members":
      return <Users size={16} />;
    case "approval":
      return <FileCheck2 size={16} />;
    case "drive":
      return <HardDrive size={16} />;
    case "calendar":
      return <Calendar size={16} />;
    default:
      return <Compass size={16} />;
  }
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  apps,
  activeRole,
  currentUrl,
  rightPanelOpen,
  onToggleCollapse,
  onOpenRoute,
  onOpenAiPanel,
}) => {
  const isAdmin =
    activeRole === "system_admin" || activeRole === "church_admin";
  const isTv = currentUrl.startsWith(tvHome);

  return (
    <aside
      className={`sidebar ${collapsed ? "collapsed" : ""}`}
      aria-label="교회 업무 사이드바"
    >
      <div className="sidebar-section-label">업무 공간</div>

      {apps.map((app) => {
        if (!dataProvider.canAccessApp(activeRole, app)) {
          return null;
        }
        const isActive =
          currentUrl === app.internalRoute ||
          (app.id !== "approval" && currentUrl.split(/[?#]/)[0] === app.url);
        return (
          <button
            key={app.id}
            type="button"
            className={`sidebar-item ${isActive ? "active" : ""}`}
            onClick={() => onOpenRoute(app.url.startsWith(OS_ORIGIN + "/") ? app.url : app.internalRoute)}
            title={`${app.name} — ${app.description}`}
          >
            {renderIcon(app.iconKey)}
            <span>{app.shortName}</span>
          </button>
        );
      })}

      <div className="sidebar-section-label">확장 기능</div>

      <button
        type="button"
        className={`sidebar-item ${
          currentUrl.startsWith("https://www.naver.com") ||
          currentUrl.startsWith("https://www.google.com")
            ? "active"
            : ""
        }`}
        onClick={() => onOpenRoute("https://www.naver.com")}
        title="외부 웹 탐색 (격리된 Wry WebView)"
      >
        <Compass size={16} />
        <span>웹 탐색</span>
      </button>

      <button
        type="button"
        className={`sidebar-item ${isTv ? "active" : ""}`}
        onClick={() => onOpenRoute(tvHome)}
        title="하나복 TV — 검색 및 시청 정보가 외부 Invidious 공개 서버에 전달됩니다"
      >
        <Tv size={16} />
        <span>하나복 TV</span>
      </button>

      {isTv && (
        <button
          type="button"
          className="sidebar-item"
          onClick={() => onOpenRoute(youtubeFallback(currentUrl))}
          title="재생이 안 되면 YouTube에서 열기"
        >
          <Youtube size={16} />
          <span>YouTube에서 열기</span>
        </button>
      )}

      <button
        type="button"
        className={`sidebar-item ${rightPanelOpen ? "active" : ""}`}
        onClick={onOpenAiPanel}
        title="Hanabok AI 에이전트 (MCP Ready)"
      >
        <Bot size={16} />
        <span>AI 어시스턴트</span>
      </button>

      {isAdmin && (
        <button
          type="button"
          className={`sidebar-item ${
            currentUrl === "hanabok://admin" ? "active" : ""
          }`}
          onClick={() => onOpenRoute("hanabok://admin")}
          title="교회 관리자 설정 (역할 기반 접근 제어)"
        >
          <Shield size={16} />
          <span>관리자</span>
        </button>
      )}

      <div className="sidebar-spacer" />

      <button
        type="button"
        className="sidebar-item"
        onClick={onToggleCollapse}
        title={collapsed ? "사이드바 펼치기" : "사이드바 접기"}
      >
        {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        <span>사이드바 접기</span>
      </button>
    </aside>
  );
};
