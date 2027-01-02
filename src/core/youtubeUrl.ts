export const FREETUBE_DOWNLOAD_URL = "https://freetubeapp.io/";

export const SKIP_STATUS_MESSAGES: Record<string, string> = {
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

const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const ALLOWED_YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com"]);

/**
 * Extracts a validated 11-character YouTube video ID from a standard HTTPS watch URL.
 * Rejects non-HTTPS schemes, userinfo, non-standard ports, spoofed domains,
 * non-/watch paths, and duplicate/invalid `v` query parameters.
 */
export function extractYoutubeWatchVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return null;
    if (parsed.username !== "" || parsed.password !== "") return null;
    if (parsed.port !== "") return null;
    if (!ALLOWED_YOUTUBE_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    if (parsed.pathname !== "/watch") return null;

    const vValues = parsed.searchParams.getAll("v");
    if (vValues.length !== 1) return null;
    const videoId = vValues[0];
    if (!YOUTUBE_VIDEO_ID_PATTERN.test(videoId)) return null;
    return videoId;
  } catch {
    return null;
  }
}

export function buildCleanYoutubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function getCleanYoutubeWatchUrl(rawUrl: string): string | null {
  const videoId = extractYoutubeWatchVideoId(rawUrl);
  return videoId ? buildCleanYoutubeWatchUrl(videoId) : null;
}

export function getDisplaySiteName(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith("hanabok://")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.hostname.replace(/^www\./i, "") || trimmed;
  } catch {
    return trimmed || "hanabok://home";
  }
}
