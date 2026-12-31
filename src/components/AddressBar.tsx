import React, { useEffect, useState } from "react";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Download,
  History,
  Home,
  LogOut,
  Moon,
  PanelRight,
  Printer,
  RotateCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import {
  BrowserTab,
  Church,
  UserProfile,
  UserRole,
} from "../core/contracts";
import { ROLE_LABELS } from "../core/dataProvider";

interface AddressBarProps {
  activeTab: BrowserTab;
  inputRef: React.RefObject<HTMLInputElement>;
  isBookmarked: boolean;
  churches: Church[];
  activeChurchId: string;
  user: UserProfile | null;
  activeRole: UserRole | undefined;
  theme: "dark" | "light";
  rightPanelOpen: boolean;
  onNavigate: (rawInput: string) => void;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onHome: () => void;
  onToggleBookmark: () => void;
  onOpenInternal: (route: string) => void;
  onPrint: () => void;
  onSwitchChurch: (churchId: string) => void;
  onToggleTheme: () => void;
  onToggleRightPanel: () => void;
  onLogout: () => void;
}

export const AddressBar: React.FC<AddressBarProps> = ({
  activeTab,
  inputRef,
  isBookmarked,
  churches,
  activeChurchId,
  user,
  activeRole,
  theme,
  rightPanelOpen,
  onNavigate,
  onBack,
  onForward,
  onReload,
  onHome,
  onToggleBookmark,
  onOpenInternal,
  onPrint,
  onSwitchChurch,
  onToggleTheme,
  onToggleRightPanel,
  onLogout,
}) => {
  const [draftUrl, setDraftUrl] = useState(activeTab.url);

  useEffect(() => {
    setDraftUrl(activeTab.url);
  }, [activeTab.id, activeTab.url]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigate(draftUrl);
  };

  const renderTrustPill = () => {
    switch (activeTab.trustZone) {
      case "internal_page":
        return (
          <span
            className="trust-pill internal"
            title="하나복 브라우저 내장 페이지 (안전한 내부 컨텍스트)"
          >
            <Sparkles size={11} />
            Hanabok OS
          </span>
        );
      case "trusted_app":
        return (
          <span
            className="trust-pill trusted"
            title="하나복 OS 또는 신뢰된 하나복 앱 도메인"
          >
            <ShieldCheck size={11} />
            신뢰된 앱
          </span>
        );
      case "blocked":
        return (
          <span
            className="trust-pill blocked"
            title="보안 정책으로 차단된 스킴입니다."
          >
            <ShieldAlert size={11} />
            차단됨
          </span>
        );
      default:
        return (
          <span
            className="trust-pill external"
            title="외부 웹 격리 모드: Tauri 네이티브 명령·내부 토큰·MCP 접근이 차단됩니다."
          >
            <ShieldAlert size={11} />
            외부 웹 (격리)
          </span>
        );
    }
  };

  return (
    <div className="address-bar">
      <div className="nav-controls">
        <button
          type="button"
          className="icon-btn"
          onClick={onBack}
          title="뒤로"
          aria-label="뒤로"
        >
          <ChevronLeft size={17} strokeWidth={1.8} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={onForward}
          title="앞으로"
          aria-label="앞으로"
        >
          <ChevronRight size={17} strokeWidth={1.8} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={onReload}
          title="새로고침 (Ctrl+R)"
          aria-label="새로고침"
        >
          <RotateCw size={14} strokeWidth={1.8} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={onHome}
          title="하나복 OS 홈"
          aria-label="홈"
        >
          <Home size={14} strokeWidth={1.8} />
        </button>
      </div>

      <form className="omnibox-form" onSubmit={handleSubmit}>
        {renderTrustPill()}
        <input
          ref={inputRef}
          className="omnibox-input"
          type="text"
          value={draftUrl}
          onChange={(e) => setDraftUrl(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          placeholder="URL 입력 또는 검색어 입력 (예: hanabok://home, naver.com)"
          aria-label="주소 및 검색창"
        />
        <button
          type="button"
          className={`icon-btn ${isBookmarked ? "active" : ""}`}
          onClick={onToggleBookmark}
          title={isBookmarked ? "북마크 해제" : "북마크 추가"}
          aria-label="북마크 토글"
          style={{ width: 26, height: 26 }}
        >
          <Bookmark
            size={14}
            fill={isBookmarked ? "currentColor" : "none"}
          />
        </button>
      </form>

      <div className="nav-controls">
        <button
          type="button"
          className="icon-btn"
          onClick={() => onOpenInternal("hanabok://bookmarks")}
          title="북마크"
          aria-label="북마크 열기"
        >
          <Bookmark size={15} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => onOpenInternal("hanabok://history")}
          title="방문 기록"
          aria-label="방문 기록 열기"
        >
          <History size={15} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => onOpenInternal("hanabok://downloads")}
          title="다운로드"
          aria-label="다운로드 열기"
        >
          <Download size={15} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={onPrint}
          title="인쇄 (Ctrl+P)"
          aria-label="인쇄"
        >
          <Printer size={15} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => onOpenInternal("hanabok://settings")}
          title="설정 및 오류 로그"
          aria-label="설정 열기"
        >
          <Settings size={15} />
        </button>
      </div>

      <select
        className="church-select"
        value={activeChurchId}
        onChange={(e) => onSwitchChurch(e.target.value)}
        aria-label="교회 업무 공간 선택"
        title="멀티 테넌트 교회 업무 공간 전환"
      >
        {churches.map((c) => (
          <option key={c.id} value={c.id}>
            ⛪ {c.name}
          </option>
        ))}
      </select>

      {user && (
        <div className="user-chip" title={`${user.email}`}>
          <span>{user.displayName}</span>
          {activeRole && (
            <span className="role-tag">{ROLE_LABELS[activeRole]}</span>
          )}
          <button
            type="button"
            className="icon-btn"
            style={{ width: 22, height: 22 }}
            onClick={onLogout}
            title="세션 로그아웃 (공유 PC 민감 세션 정리)"
            aria-label="로그아웃"
          >
            <LogOut size={13} />
          </button>
        </div>
      )}

      <button
        type="button"
        className="icon-btn"
        onClick={onToggleTheme}
        title={theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환"}
        aria-label="테마 전환"
      >
        {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
      </button>

      <button
        type="button"
        className={`icon-btn ${rightPanelOpen ? "active" : ""}`}
        onClick={onToggleRightPanel}
        title="AI · 알림 우측 패널 토글"
        aria-label="우측 패널 토글"
      >
        <PanelRight size={15} />
      </button>
    </div>
  );
};
