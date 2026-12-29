export type TrustZone =
  | "internal_page"
  | "trusted_app"
  | "external_web"
  | "blocked";

export type UserRole =
  | "system_admin"
  | "church_admin"
  | "accountant"
  | "approver"
  | "member";

export interface Church {
  id: string;
  name: string;
  code: string;
  domain: string;
  plan: "Free" | "Basic" | "Standard" | "Pro" | "Enterprise";
  schemaVersion: string;
  memberCount: number;
  pendingApprovals: number;
  monthlyBudgetRate: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  memberships: Record<string, UserRole>;
}

export interface AppRegistryItem {
  id: string;
  name: string;
  shortName: string;
  description: string;
  url: string;
  internalRoute: string;
  iconKey:
    | "home"
    | "office"
    | "erp"
    | "members"
    | "approval"
    | "drive"
    | "calendar"
    | "web"
    | "ai"
    | "admin";
  requiredRoles: UserRole[];
  schemaVersion: string;
  status: "active" | "beta" | "planned";
}

export interface BrowserTab {
  id: string;
  title: string;
  url: string;
  trustZone: TrustZone;
  churchId: string;
  isLoading: boolean;
  pinned?: boolean;
}

export interface BookmarkItem {
  id: string;
  churchId: string;
  title: string;
  url: string;
  folder: string;
  createdAt: string;
}

export interface HistoryItem {
  id: string;
  churchId: string;
  title: string;
  url: string;
  visitedAt: string;
}

export interface DownloadItem {
  id: string;
  fileName: string;
  url: string;
  filePath: string;
  status: "downloading" | "completed" | "failed" | string;
  startedAt: string;
}

export interface ErrorLogItem {
  id: string;
  level: string;
  source: string;
  message: string;
  timestamp: string;
}

export interface BrowserSettings {
  theme: "dark" | "light";
  searchEngine: "google" | "naver" | "duckduckgo";
  homeUrl: string;
  activeChurchId: string;
  sidebarCollapsed: boolean;
  sharedPcMode: boolean;
  fontScale: number;
}

export interface LocalBrowserStore {
  bookmarks: BookmarkItem[];
  history: HistoryItem[];
  downloads: DownloadItem[];
  errorLogs: ErrorLogItem[];
  settings: BrowserSettings;
}

export interface NotificationItem {
  id: string;
  churchId: string;
  title: string;
  body: string;
  category: "approval" | "erp" | "system" | "ai";
  createdAt: string;
  unread: boolean;
}

export interface RecentDocument {
  id: string;
  churchId: string;
  title: string;
  app: "Office" | "ERP" | "Approval" | "Drive";
  updatedAt: string;
  author: string;
  url: string;
}

export interface ViewportBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AppMeta {
  name: string;
  version: string;
  engine: string;
  os: string;
  arch: string;
}
