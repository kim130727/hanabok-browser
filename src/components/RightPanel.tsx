import React, { useState } from "react";
import { Bell, Bot, Send, ShieldCheck } from "lucide-react";
import { isTauriRuntime } from "../core/tauriBridge";
import { Church, NotificationItem, TrustZone } from "../core/contracts";

const skipMessages: Record<string, string> = {
  inactive: "활성 탭 연결 대기 중",
  outside: "www.youtube.com에서 영상을 열어 주세요.",
  player: "YouTube 플레이어 대기 중",
  ready: "광고 대기 중",
  waiting: "건너뛰기 버튼 대기 중",
  clicked: "자동 클릭 요청 전송 · 광고 종료 확인 중",
  retry: "버튼이 남아 있어 한 번 더 시도했습니다.",
  ended: "플레이어에서 광고가 종료되었습니다.",
  manual: "자동 클릭 후에도 광고가 계속됩니다. 건너뛰기를 직접 눌러 주세요.",
  error: "플레이어 확인 실패 · 다시 확인 중",
};

interface RightPanelProps {
  skipState: string;
  autoSkip: boolean;
  onAutoSkipChange: (enabled: boolean) => void;
  church: Church | undefined;
  trustZone: TrustZone;
  notifications: NotificationItem[];
  onClose: () => void;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
}

export const RightPanel: React.FC<RightPanelProps> = ({
  autoSkip,
  skipState,
  onAutoSkipChange,
  church,
  trustZone,
  notifications,
}) => {
  const [activeTab, setActiveTab] = useState<"ai" | "notifications" | "status">(
    "ai"
  );
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: `안녕하세요! ${
        church?.name ?? "하나복"
      } 업무 공간의 Hanabok AI입니다.\n\n현재 MCP 읽기·초안 전용 모드로 동작하며, 재정 확정·전자결재 승인·개인정보 수정은 반드시 담당자의 명시적 승인을 거칩니다.`,
    },
  ]);

  const sendPrompt = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const churchName = church?.name ?? "선택된 교회";
    const reply =
      trimmed.includes("재정") || trimmed.includes("예산")
        ? `[${churchName} 초안 생성 — ERP MCP 읽기 전용]\n• 현재 월간 예산 집행률: ${
            church?.monthlyBudgetRate ?? 0
          }%\n• 승인 대기 결재: ${
            church?.pendingApprovals ?? 0
          }건\n• 다음 단계: 담당 회계 확인 후 ERP 장부 반영 필요 (AI 자동 확정 불가)`
        : trimmed.includes("주보")
        ? `[${churchName} 주보 초안 — Office MCP]\n1. 예배 순서 및 설교 제목 확인\n2. 주요 광고 (겨울수련회·신년 기도회)\n3. 교적/부서 안내\n※ 초안이 생성되었습니다. Hanabok Office에서 편집하세요.`
        : `[${churchName} 업무 보조 초안]\n요청하신 "${trimmed}" 내용을 현재 테넌트(${church?.id}) 경계 내에서 검토했습니다. 실제 데이터 변경이나 외부 전송은 수행하지 않았습니다.`;

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: trimmed },
      { id: `a-${Date.now() + 1}`, role: "assistant", text: reply },
    ]);
    setPrompt("");
  };

  return (
    <aside className="right-panel" aria-label="AI 및 알림 패널">
      <div className="right-panel-tabs">
        <button
          type="button"
          className={`right-panel-tab ${activeTab === "ai" ? "active" : ""}`}
          onClick={() => setActiveTab("ai")}
        >
          <Bot size={13} style={{ verticalAlign: "-2px", marginRight: 4 }} />
          AI
        </button>
        <button
          type="button"
          className={`right-panel-tab ${
            activeTab === "notifications" ? "active" : ""
          }`}
          onClick={() => setActiveTab("notifications")}
        >
          <Bell size={13} style={{ verticalAlign: "-2px", marginRight: 4 }} />
          알림 ({notifications.filter((n) => n.unread).length})
        </button>
        <button
          type="button"
          className={`right-panel-tab ${
            activeTab === "status" ? "active" : ""
          }`}
          onClick={() => setActiveTab("status")}
        >
          <ShieldCheck
            size={13}
            style={{ verticalAlign: "-2px", marginRight: 4 }}
          />
          보안
        </button>
      </div>

      {activeTab === "ai" && (
        <div className="right-panel-body">
          <div className="ai-guard-banner">
            <label>
              <input
                type="checkbox"
                disabled={!isTauriRuntime()}
                checked={autoSkip}
                onChange={(event) => onAutoSkipChange(event.target.checked)}
              /> <strong>YouTube 광고 자동 건너뛰기</strong>
            </label>
            {autoSkip && <div role="status"><strong>{skipMessages[skipState] ?? skipMessages.error}</strong></div>}
            <div>
              {isTauriRuntime()
                ? "이번 실행 동안 현재 탭에서 건너뛰기 버튼이 활성화되면 자동으로 누릅니다. YouTube 약관상 자동화가 제한될 수 있습니다."
                : "데스크톱 앱에서 사용할 수 있습니다."}
            </div>
          </div>
          <div className="ai-guard-banner">
            <strong>MCP 읽기/초안 모드</strong> · 테넌트:{" "}
            <strong>{church?.name}</strong>
            <br />
            외부 웹페이지 콘텐츠는 도구 권한과 분리되며, 결재 승인은 AI가
            대체하지 않습니다.
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            <button
              type="button"
              className="badge"
              onClick={() => sendPrompt("월간 재정보고서 초안 작성")}
            >
              + 재정보고서 초안
            </button>
            <button
              type="button"
              className="badge"
              onClick={() => sendPrompt("이번 주 주보 초안")}
            >
              + 주보 초안
            </button>
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: 8,
              overflowY: "auto",
            }}
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`ai-bubble ${m.role === "user" ? "user" : ""}`}
              >
                {m.text}
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(prompt);
            }}
            style={{ display: "flex", gap: 6 }}
          >
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="초안 요청 입력..."
              style={{
                flex: 1,
                height: 32,
                padding: "0 10px",
                borderRadius: 6,
                border: "1px solid var(--border-subtle)",
                background: "var(--bg-surface)",
                color: "var(--text-primary)",
                fontSize: 12.5,
              }}
            />
            <button type="submit" className="btn btn-primary" style={{ padding: "0 10px" }}>
              <Send size={13} />
            </button>
          </form>
        </div>
      )}

      {activeTab === "notifications" && (
        <div className="right-panel-body">
          {notifications.length === 0 ? (
            <p style={{ fontSize: 12.5, color: "var(--text-muted)" }}>
              표시할 알림이 없습니다.
            </p>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="card" style={{ padding: 12 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 12.5,
                    fontWeight: 700,
                    marginBottom: 4,
                  }}
                >
                  <span>{n.title}</span>
                  <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                    {n.createdAt}
                  </span>
                </div>
                <p style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.45 }}>
                  {n.body}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {activeTab === "status" && (
        <div className="right-panel-body">
          <div className="card" style={{ padding: 12 }}>
            <div className="card-title" style={{ marginBottom: 6 }}>
              현재 탭 보안 격리 상태
            </div>
            <p style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              영역: <strong>{trustZone}</strong>
              <br />
              • Tauri Capability: <code>main</code> 크롬 웹뷰 전용
              <br />
              • 외부 탭 (<code>tab-*</code>): Tauri IPC 권한 0
              <br />• TLS 검증: OS/WebView2 기본값 유지 (우회 불가)
            </p>
          </div>
          <div className="card" style={{ padding: 12 }}>
            <div className="card-title" style={{ marginBottom: 6 }}>
              활성 테넌트 경계
            </div>
            <p style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>
              교회 ID: <code>churches/{church?.id}</code>
              <br />
              스키마 버전: <code>v{church?.schemaVersion}</code>
              <br />
              요금제 모델: <strong>{church?.plan}</strong>
            </p>
          </div>
        </div>
      )}
    </aside>
  );
};
