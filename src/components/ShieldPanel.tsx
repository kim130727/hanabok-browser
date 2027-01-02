import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Play,
  Shield,
  X,
} from "lucide-react";
import { BrowserTab } from "../core/contracts";
import {
  isTauriRuntime,
  OpenInFreetubeResult,
} from "../core/tauriBridge";
import {
  FREETUBE_DOWNLOAD_URL,
  getCleanYoutubeWatchUrl,
  getDisplaySiteName,
  SKIP_STATUS_MESSAGES,
} from "../core/youtubeUrl";

export interface ShieldLaunchFeedback {
  tabId: string;
  videoUrl: string;
  result: OpenInFreetubeResult;
}

interface ShieldPanelProps {
  activeTab: BrowserTab;
  adblockEnabled: boolean;
  blockedCount: number;
  autoSkip: boolean;
  skipState: string;
  sharedPcMode: boolean;
  launching: boolean;
  feedback: ShieldLaunchFeedback | null;
  onAdblockChange: (enabled: boolean) => void;
  onAutoSkipChange: (enabled: boolean) => void;
  onOpenInFreetube: () => void;
  onResumeOriginal: () => void;
  onDismissFeedback: () => void;
  onOpenDownloadPage: (url: string) => void;
  onCopyCleanLink: (cleanUrl: string) => Promise<boolean>;
  onClose: () => void;
}

export const ShieldPanel: React.FC<ShieldPanelProps> = ({
  activeTab,
  adblockEnabled,
  blockedCount,
  autoSkip,
  skipState,
  sharedPcMode,
  launching,
  feedback,
  onAdblockChange,
  onAutoSkipChange,
  onOpenInFreetube,
  onResumeOriginal,
  onDismissFeedback,
  onOpenDownloadPage,
  onCopyCleanLink,
  onClose,
}) => {
  const panelRef = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);

  const siteName = getDisplaySiteName(activeTab.url);
  const cleanYoutubeUrl = getCleanYoutubeWatchUrl(activeTab.url);
  const isWatchPage = cleanYoutubeUrl !== null;
  const isDesktop = isTauriRuntime();

  const canLaunchFreetube =
    isDesktop && isWatchPage && !sharedPcMode && !launching;

  // Only show feedback that belongs to the currently active tab and video URL.
  const activeFeedback =
    feedback &&
    feedback.tabId === activeTab.id &&
    feedback.videoUrl === activeTab.url
      ? feedback.result
      : null;

  useEffect(() => {
    setCopied(false);
  }, [activeTab.id, activeTab.url]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  const handleCopy = async () => {
    if (!cleanYoutubeUrl) return;
    const ok = await onCopyCleanLink(cleanYoutubeUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <aside
      ref={panelRef}
      id="hanabok-shield-panel"
      className="right-panel shield-panel"
      role="region"
      aria-label="Hanabok Shield"
      tabIndex={-1}
    >
      <div className="shield-header">
        <div className="shield-title-wrap">
          <Shield size={16} className="shield-icon" />
          <span className="shield-title">Hanabok Shield</span>
        </div>
        <div className="shield-header-right">
          <span className="shield-site" title={siteName}>
            {siteName}
          </span>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            title="Hanabok Shield 닫기 (Esc)"
            aria-label="Hanabok Shield 닫기"
            style={{ width: 24, height: 24 }}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="right-panel-body">
        <section className="shield-section" aria-label="내장 광고 차단">
          <div className="shield-section-label">브라우저 내장 차단</div>
          <div className="shield-toggle-row">
            <div className="shield-toggle-info">
              <div className="shield-toggle-title">광고·추적 요청 차단</div>
              <div className="shield-toggle-desc">
                외부 웹과 YouTube의 광고 요청·배너를 차단합니다. 재생에 문제가 생기면 끄고 다시 시도하세요.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={adblockEnabled}
              aria-label="광고·추적 요청 차단"
              className={`shield-switch ${adblockEnabled ? "on" : ""}`}
              onClick={() => onAdblockChange(!adblockEnabled)}
            >
              {adblockEnabled ? "켜짐" : "꺼짐"}
            </button>
          </div>
          {activeTab.trustZone === "external_web" && (
            <div className="shield-skip-status" role="status">
              이 탭에서 차단된 네트워크 요청: {blockedCount}건
            </div>
          )}
        </section>

        <section className="shield-section" aria-label="외부 앱에서 시청">
          <button
            type="button"
            className="btn btn-primary shield-primary-btn"
            disabled={!canLaunchFreetube}
            onClick={onOpenInFreetube}
          >
            <span>{launching ? "FreeTube에 요청 중..." : "FreeTube로 열기"}</span>
            <ExternalLink size={14} />
          </button>

          {sharedPcMode ? (
            <p className="shield-hint shield-hint-warn">
              공유 PC 모드에서는 외부 앱 연결이 비활성화됩니다.
            </p>
          ) : !isWatchPage ? (
            <p className="shield-hint">영상을 먼저 열어 주세요.</p>
          ) : !isDesktop ? (
            <p className="shield-hint">데스크톱 앱에서 사용할 수 있습니다.</p>
          ) : null}

          <p className="shield-note">
            별도 앱에서 열립니다. 로그인과 시청 기록은 공유되지 않습니다.
          </p>

          {isWatchPage && (
            <button
              type="button"
              className="btn shield-secondary-btn"
              onClick={handleCopy}
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              <span>{copied ? "영상 링크를 복사했습니다" : "영상 링크 복사"}</span>
            </button>
          )}

          {activeFeedback && (
            <div className="shield-feedback" role="status">
              {activeFeedback.status === "requested" && (
                <>
                  <div className="shield-feedback-title">
                    FreeTube에 열기 요청을 보냈습니다.
                  </div>
                  <p className="shield-feedback-desc">
                    {activeFeedback.pausedOriginal
                      ? "원본 탭 재생을 일시정지했습니다. 필요하면 이 탭에서 바로 이어서 볼 수 있습니다."
                      : "원본 탭을 유지했습니다. 댓글이나 구독 관리가 필요할 때 바로 돌아올 수 있습니다."}
                  </p>
                  <div className="shield-feedback-actions">
                    <button
                      type="button"
                      className="btn shield-action-btn"
                      onClick={onResumeOriginal}
                    >
                      <Play size={12} />
                      <span>이 탭에서 계속 보기</span>
                    </button>
                  </div>
                </>
              )}

              {activeFeedback.status === "not_installed" && (
                <>
                  <div className="shield-feedback-title">
                    FreeTube가 설치되어 있지 않습니다.
                  </div>
                  <p className="shield-feedback-desc">
                    원본 탭 재생은 유지됩니다. 공식 페이지에서 직접 설치하거나 현재 탭에서 계속 시청하세요.
                  </p>
                  <div className="shield-feedback-actions">
                    <button
                      type="button"
                      className="btn btn-primary shield-action-btn"
                      onClick={() => onOpenDownloadPage(FREETUBE_DOWNLOAD_URL)}
                    >
                      <ExternalLink size={12} />
                      <span>공식 다운로드 페이지</span>
                    </button>
                    <button
                      type="button"
                      className="btn shield-action-btn"
                      onClick={onDismissFeedback}
                    >
                      <span>현재 탭에서 계속 보기</span>
                    </button>
                  </div>
                </>
              )}

              {activeFeedback.status !== "requested" &&
                activeFeedback.status !== "not_installed" && (
                  <>
                    <div className="shield-feedback-title">
                      {activeFeedback.status === "shared_pc_disabled"
                        ? "공유 PC 모드에서는 FreeTube 실행이 제한됩니다."
                        : activeFeedback.status === "invalid_url"
                        ? "일반 YouTube 영상 페이지에서만 열 수 있습니다."
                        : activeFeedback.status === "busy"
                        ? "이전 실행 요청을 처리 중입니다."
                        : "FreeTube를 실행하지 못했습니다."}
                    </div>
                    <p className="shield-feedback-desc">
                      원본 탭 재생은 그대로 유지됩니다.
                    </p>
                    <div className="shield-feedback-actions">
                      <button
                        type="button"
                        className="btn shield-action-btn"
                        onClick={onDismissFeedback}
                      >
                        <span>현재 탭에서 계속 보기</span>
                      </button>
                    </div>
                  </>
                )}
            </div>
          )}
        </section>

        <section className="shield-section" aria-label="현재 탭 설정">
          <div className="shield-section-label">현재 탭</div>
          <div className="shield-toggle-row">
            <div className="shield-toggle-info">
              <div className="shield-toggle-title">광고 자동 건너뛰기</div>
              <div className="shield-toggle-desc">
                건너뛰기 버튼이 표시될 때만 작동합니다.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoSkip}
              aria-label="광고 자동 건너뛰기"
              disabled={!isDesktop}
              className={`shield-switch ${autoSkip ? "on" : ""}`}
              onClick={() => onAutoSkipChange(!autoSkip)}
            >
              {autoSkip ? "켜짐" : "꺼짐"}
            </button>
          </div>
          {autoSkip && (
            <div className="shield-skip-status" role="status">
              {SKIP_STATUS_MESSAGES[skipState] ?? SKIP_STATUS_MESSAGES.error}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
};
