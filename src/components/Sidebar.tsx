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
  Users,
} from "lucide-react";
import { AppRegistryItem, UserRole } from "../core/contracts";
import { dataProvider } from "../core/dataProvider";
import { OS_ORIGIN } from "../core/hanabokOs";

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
      return <Home size={15} strokeWidth={1.8} />;
    case "office":
      return <FileSpreadsheet size={15} strokeWidth={1.8} />;
    case "erp":
      return <FolderKanban size={15} strokeWidth={1.8} />;
    case "members":
      return <Users size={15} strokeWidth={1.8} />;
    case "approval":
      return <FileCheck2 size={15} strokeWidth={1.8} />;
    case "drive":
      return <HardDrive size={15} strokeWidth={1.8} />;
    case "calendar":
      return <Calendar size={15} strokeWidth={1.8} />;
    default:
      return <Compass size={15} strokeWidth={1.8} />;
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

  return (
    <aside
      className={`sidebar ${collapsed ? "collapsed" : ""}`}
      aria-label="교회 업무 사이드바"
    >
      <div className="sidebar-section-label">업무 공간</div>

      <button
        type="button"
        className={`sidebar-item ${
          currentUrl === `${OS_ORIGIN}/` ? "active" : ""
        }`}
        onClick={() => onOpenRoute(`${OS_ORIGIN}/`)}
        title="하나복 OS 열기 (Firebase 로그인 · 교회 선택 · 로컬 모드)"
      >
        <img
          src="/logo.png"
          alt="하나복 OS"
          style={{ width: 15, height: 15, objectFit: "contain", flexShrink: 0 }}
        />
        <span>하나복 OS</span>
      </button>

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
