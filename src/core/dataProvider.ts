import {
  AppRegistryItem,
  Church,
  NotificationItem,
  RecentDocument,
  UserProfile,
  UserRole,
} from "./contracts";

export interface DataProvider {
  readonly mode: "mock" | "firebase";
  getCurrentUser(): Promise<UserProfile>;
  getChurches(): Promise<Church[]>;
  getAppRegistry(): Promise<AppRegistryItem[]>;
  getNotifications(churchId: string): Promise<NotificationItem[]>;
  getRecentDocuments(churchId: string): Promise<RecentDocument[]>;
  canAccessApp(role: UserRole | undefined, app: AppRegistryItem): boolean;
}

const ALL_ROLES: UserRole[] = [
  "system_admin",
  "church_admin",
  "accountant",
  "approver",
  "member",
];

const MOCK_USER: UserProfile = {
  uid: "uid-saenuree3-admin-01",
  displayName: "김하나 간사",
  email: "admin@saenuree3.hanabok.kr",
  memberships: {
    saenuree3: "church_admin",
    "grace-spring": "member",
  },
};

const MOCK_CHURCHES: Church[] = [
  {
    id: "saenuree3",
    name: "새누리3교회",
    code: "SN3",
    domain: "saenuree3.hanabok.kr",
    plan: "Standard",
    schemaVersion: "1.0.0",
    memberCount: 412,
    pendingApprovals: 4,
    monthlyBudgetRate: 68,
  },
  {
    id: "grace-spring",
    name: "은혜샘교회 (테스트 테넌트)",
    code: "GSC",
    domain: "gracespring.hanabok.kr",
    plan: "Basic",
    schemaVersion: "1.0.0",
    memberCount: 128,
    pendingApprovals: 1,
    monthlyBudgetRate: 54,
  },
];

const MOCK_APP_REGISTRY: AppRegistryItem[] = [
  {
    id: "home",
    name: "하나복 OS 홈",
    shortName: "홈",
    description: "교회별 통합 업무 대시보드",
    url: "hanabok://home",
    internalRoute: "hanabok://home",
    iconKey: "home",
    requiredRoles: ALL_ROLES,
    schemaVersion: "1.0.0",
    status: "active",
  },
  {
    id: "office",
    name: "Hanabok Office",
    shortName: "Office",
    description: "Rust WASM 기반 문서·시트·프레젠테이션",
    url: "https://office.hanabok.kr",
    internalRoute: "hanabok://app/office",
    iconKey: "office",
    requiredRoles: ALL_ROLES,
    schemaVersion: "1.0.0",
    status: "active",
  },
  {
    id: "erp",
    name: "Hanabok ERP",
    shortName: "ERP",
    description: "교회 재정·회계·예산·전표 관리",
    url: "https://erp.hanabok.kr",
    internalRoute: "hanabok://app/erp",
    iconKey: "erp",
    requiredRoles: ["system_admin", "church_admin", "accountant", "approver"],
    schemaVersion: "1.0.0",
    status: "active",
  },
  {
    id: "members",
    name: "Hanabok Members",
    shortName: "Members",
    description: "교적·부서·조직·출석 관리",
    url: "https://members.hanabok.kr",
    internalRoute: "hanabok://app/members",
    iconKey: "members",
    requiredRoles: ["system_admin", "church_admin", "approver"],
    schemaVersion: "1.0.0",
    status: "active",
  },
  {
    id: "approval",
    name: "전자결재",
    shortName: "전자결재",
    description: "지출결의서·품의서 단계별 승인 및 ERP 연계",
    url: "https://approval.hanabok.kr",
    internalRoute: "hanabok://app/approval",
    iconKey: "approval",
    requiredRoles: ALL_ROLES,
    schemaVersion: "1.0.0",
    status: "active",
  },
  {
    id: "drive",
    name: "Hanabok Drive",
    shortName: "Drive",
    description: "교회별 Object Storage 문서·영수증 보관함",
    url: "https://drive.hanabok.kr",
    internalRoute: "hanabok://app/drive",
    iconKey: "drive",
    requiredRoles: ALL_ROLES,
    schemaVersion: "1.0.0",
    status: "beta",
  },
  {
    id: "calendar",
    name: "일정·주보",
    shortName: "일정",
    description: "교회 사역 일정 및 전자주보",
    url: "https://calendar.hanabok.kr",
    internalRoute: "hanabok://app/calendar",
    iconKey: "calendar",
    requiredRoles: ALL_ROLES,
    schemaVersion: "1.0.0",
    status: "planned",
  },
];

const MOCK_NOTIFICATIONS: NotificationItem[] = [
  {
    id: "noti-1",
    churchId: "saenuree3",
    title: "지출결의서 승인 대기",
    body: "청년부 겨울수련회 간식비 (320,000원) — 2차 결재 요청",
    category: "approval",
    createdAt: "10분 전",
    unread: true,
  },
  {
    id: "noti-2",
    churchId: "saenuree3",
    title: "12월 재정보고서 초안 준비",
    body: "Hanabok AI가 예산 대비 집행 분석 초안을 생성했습니다 (읽기/초안 전용).",
    category: "ai",
    createdAt: "1시간 전",
    unread: true,
  },
  {
    id: "noti-3",
    churchId: "saenuree3",
    title: "ERP 전표 반영 완료",
    body: "주일학교 교재 구입비 전표(#2026-1248)가 장부에 반영되었습니다.",
    category: "erp",
    createdAt: "오늘 오전 9:15",
    unread: false,
  },
  {
    id: "noti-4",
    churchId: "grace-spring",
    title: "은혜샘교회 테넌트 격리 확인",
    body: "새누리3교회 데이터와 논리적으로 분리된 업무 공간입니다.",
    category: "system",
    createdAt: "오늘 오전 8:00",
    unread: true,
  },
];

const MOCK_RECENT_DOCS: RecentDocument[] = [
  {
    id: "doc-1",
    churchId: "saenuree3",
    title: "2026년 12월 4주차 주보 초안.hwp",
    app: "Office",
    updatedAt: "오늘 14:20",
    author: "김하나 간사",
    url: "hanabok://app/office",
  },
  {
    id: "doc-2",
    churchId: "saenuree3",
    title: "2026년 결산 및 2027년 예산안.xlsx",
    app: "ERP",
    updatedAt: "오늘 11:05",
    author: "이재정 집사",
    url: "hanabok://app/erp",
  },
  {
    id: "doc-3",
    churchId: "saenuree3",
    title: "겨울수련회 지출결의서 #AP-2026-089",
    app: "Approval",
    updatedAt: "어제 17:40",
    author: "박청년 전도사",
    url: "hanabok://app/approval",
  },
  {
    id: "doc-4",
    churchId: "grace-spring",
    title: "은혜샘교회 신년 사역 계획서.docx",
    app: "Drive",
    updatedAt: "어제 15:10",
    author: "최은혜 목사",
    url: "hanabok://app/drive",
  },
];

export class MockDataProvider implements DataProvider {
  readonly mode = "mock" as const;

  async getCurrentUser(): Promise<UserProfile> {
    return MOCK_USER;
  }

  async getChurches(): Promise<Church[]> {
    return MOCK_CHURCHES;
  }

  async getAppRegistry(): Promise<AppRegistryItem[]> {
    return MOCK_APP_REGISTRY;
  }

  async getNotifications(churchId: string): Promise<NotificationItem[]> {
    return MOCK_NOTIFICATIONS.filter((n) => n.churchId === churchId);
  }

  async getRecentDocuments(churchId: string): Promise<RecentDocument[]> {
    return MOCK_RECENT_DOCS.filter((d) => d.churchId === churchId);
  }

  canAccessApp(role: UserRole | undefined, app: AppRegistryItem): boolean {
    if (!role) return false;
    return app.requiredRoles.includes(role);
  }
}

export interface FirebaseConfigStub {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
}

/**
 * Firebase Adapter stub ready to be connected in Phase 1/2 (Firebase First).
 * Reads VITE_FIREBASE_* environment variables when enabled.
 */
export function getFirebaseAdapterStatus(): {
  configured: boolean;
  projectId: string;
  modeLabel: string;
} {
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined;
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
  const configured = Boolean(projectId && apiKey);
  return {
    configured,
    projectId: projectId || "(미연결 — 로컬 Mock 모드)",
    modeLabel: configured ? "Firebase Auth / Firestore" : "로컬 Mock 어댑터 (Firebase 준비됨)",
  };
}

export const ROLE_LABELS: Record<UserRole, string> = {
  system_admin: "시스템 운영자",
  church_admin: "교회 관리자",
  accountant: "회계 담당자",
  approver: "결재권자",
  member: "일반 사용자",
};

export const dataProvider: DataProvider = new MockDataProvider();
