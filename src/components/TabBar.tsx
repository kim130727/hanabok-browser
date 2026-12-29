import React from "react";
import { Globe, Plus, ShieldCheck, Sparkles, X } from "lucide-react";
import { BrowserTab } from "../core/contracts";

interface TabBarProps {
  tabs: BrowserTab[];
  activeTabId: string;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: () => void;
}

export const TabBar: React.FC<TabBarProps> = ({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
}) => {
  return (
    <div className="tab-bar" role="tablist" aria-label="브라우저 탭">
      <div className="tab-list">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              className={`tab-item ${isActive ? "active" : ""}`}
              onClick={() => onSelectTab(tab.id)}
              title={`${tab.title} (${tab.url})`}
            >
              {tab.trustZone === "internal_page" ? (
                <Sparkles size={13} color="var(--teal)" />
              ) : tab.trustZone === "trusted_app" ? (
                <ShieldCheck size={13} color="var(--accent)" />
              ) : (
                <Globe size={13} color="var(--amber)" />
              )}
              <span className="tab-title">{tab.title || "새 탭"}</span>
              {tabs.length > 1 && (
                <button
                  type="button"
                  className="tab-close"
                  aria-label="탭 닫기"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          className="tab-new-btn"
          onClick={onNewTab}
          title="새 탭 (Ctrl+T)"
          aria-label="새 탭 열기"
        >
          <Plus size={15} />
        </button>
      </div>

      <div className="tab-bar-meta">
        <span>하나복DNA네트워크</span>
        <span>|</span>
        <span>Hanabok OS</span>
      </div>
    </div>
  );
};
