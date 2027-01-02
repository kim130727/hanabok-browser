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
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import { BrowserTab } from "../core/contracts";

interface AddressBarProps {
  activeTab: BrowserTab;
  inputRef: React.RefObject<HTMLInputElement>;
  shieldButtonRef: React.RefObject<HTMLButtonElement>;
  isBookmarked: boolean;
  theme: "dark" | "light";
  rightPanelOpen: boolean;
  shieldOpen: boolean;
  shieldActive: boolean;
  onNavigate: (rawInput: string) => void;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onHome: () => void;
  onToggleBookmark: () => void;
  onToggleShield: () => void;
  onOpenInternal: (route: string) => void;
  onPrint: () => void;
  onToggleTheme: () => void;
  onToggleRightPanel: () => void;
  onLogout: () => void;
}

export const AddressBar: React.FC<AddressBarProps> = ({
  activeTab,
  inputRef,
  shieldButtonRef,
  isBookmarked,
  theme,
  rightPanelOpen,
  shieldOpen,
  shieldActive,
  onNavigate,
  onBack,
  onForward,
  onReload,
  onHome,
  onToggleBookmark,
  onToggleShield,
  onOpenInternal,
  onPrint,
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

      <button
        ref={shieldButtonRef}
        type="button"
        className={`icon-btn shield-trigger-btn ${shieldOpen ? "active" : ""} ${
          shieldActive ? "shield-on" : ""
        }`}
        onClick={onToggleShield}
        title="Hanabok Shield"
        aria-label="Hanabok Shield 열기"
        aria-expanded={shieldOpen}
        aria-controls="hanabok-shield-panel"
      >
        <Shield size={15} />
      </button>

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

      <button
        type="button"
        className="icon-btn"
        onClick={onLogout}
        title="공유 PC 세션 정리 (열린 외부 탭 닫기)"
        aria-label="세션 정리"
      >
        <LogOut size={15} />
      </button>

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
