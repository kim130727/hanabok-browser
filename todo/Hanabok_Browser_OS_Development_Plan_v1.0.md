# 하나복 브라우저 및 웹 OS 통합 개발 기획안 v1.0

- 작성일: 2026-12-29
- 상태: 기획 초안
- 대상: 하나복 개발팀 및 서비스 운영자
- 초기 실증 대상: 새누리3교회

## 1. 개발 배경 및 목표

하나복 Office, ERP, Members 등 기존 애플리케이션을 각각 독립적으로 개발·배포하고, 하나복 브라우저와 웹 기반 OS를 통해 통합 운영하는 업무 생태계를 구축한다.

독립적인 운영체제 커널과 드라이버 개발은 보류한다. 대신 Windows, macOS, Linux 등 기존 운영체제에서 실행되는 경량 브라우저를 개발하고, 브라우저 설치 여부와 무관하게 접근할 수 있는 웹 기반 업무 플랫폼(Hanabok OS)을 제공한다.

### 개발 원칙

1. **Rust First**: 브라우저 및 오피스 핵심 엔진에 Rust 활용.
2. **Firebase First**: 초기 인증·DB·권한 인프라는 Firebase 우선.
3. **Web First**: 일반 브라우저와 전용 브라우저에서 공통 서비스 제공.
4. **Modular Architecture**: 웹앱별 독립 저장소·배포·릴리스.
5. **Multi-Tenant**: 교회별 업무 데이터 및 파일 권한 분리.
6. **MCP Ready**: AI 에이전트의 도구 연동 및 권한 제어.
7. **Contract First**: 공통 데이터 규격과 검증 명세를 먼저 정의.

## 2. 통합 서비스 구조

```mermaid
flowchart TD
    HB["Hanabok Browser (Rust / Tauri / Wry)"]
    WB["일반 브라우저 (Chrome / Edge / Safari)"]
    HB --> OS["Hanabok OS / Workspace"]
    WB --> OS
    OS --> A["Office"]
    OS --> B["ERP"]
    OS --> C["Members"]
    OS --> D["Approval"]
    OS --> E["Drive"]
    OS --> F["Website / Calendar / Vote"]
    OS --> G["Hanabok AI"]
    A --> CORE["Hanabok Core: SDK / 인증 / 권한 / 데이터 계약"]
    B --> CORE
    C --> CORE
    D --> CORE
    E --> CORE
    F --> CORE
    G --> CORE
    CORE --> FB["Firebase Auth / Firestore / Security Rules"]
    CORE --> ST["교회별 Object Storage"]
    FB --> T1["새누리3교회"]
    FB --> T2["A교회"]
    FB --> T3["B교회"]
```

일반 웹브라우저는 모든 기본 업무 기능을 제공하고, 전용 브라우저는 네이티브 파일 연동·워크스페이스·로컬 LLM·MCP 등의 확장 기능을 제공한다. 브라우저는 데이터베이스가 아니라 업무 서비스에 접속하는 클라이언트다.

## 3. 제품별 역할

| 제품 | 역할 | 기술 방향 |
|---|---|---|
| Hanabok Browser | 전용 브라우저 | Rust, Tauri, Wry |
| Hanabok OS | 통합 업무 플랫폼 | React, TypeScript |
| Hanabok Core | 인증·권한·데이터 공통 모듈 | Firebase SDK, TypeScript |
| Hanabok Office | 문서·시트·프레젠테이션 | 기존 Rust WASM 엔진 유지 |
| Hanabok ERP | 재정·회계·행정 | 독립 웹앱 |
| Hanabok Members | 교적·조직 관리 | 독립 웹앱 |
| Hanabok Approval | 전자결재 | ERP와 계약 기반 연동 |
| Hanabok Drive | 파일 및 문서 관리 | Object Storage 연동 |
| Hanabok AI | 업무 자동화 | MCP, LLM |
| Hanabok Website | 홈페이지·전자주보 | 독립 웹앱 |
| Calendar / Vote | 일정·전자투표 | 후속 모듈 |

## 4. 브라우저 기술 검토 및 선정

| 후보 | 기술 | 활용 방향 |
|---|---|---|
| [Tauri](https://github.com/tauri-apps/tauri) | Rust | 핵심 앱 프레임워크 |
| [Wry](https://github.com/tauri-apps/wry) | 플랫폼 WebView | 웹 렌더링 연동 |
| [Ferrite](https://github.com/doktorigi/ferrite) | Rust, WebView2 | 탭·북마크·다운로드 구현 참고 |
| [Ferdium](https://github.com/ferdium/ferdium-app) | Electron | 업무 공간·웹앱 통합 참고 |
| [BrowserOS](https://github.com/browseros-ai/BrowserOS) | Chromium | 에이전트·MCP 구조 참고 |
| [Pake](https://github.com/tw93/Pake) | Rust, Tauri | 웹앱 데스크톱 배포 참고 |
| [Floorp](https://github.com/floorp-Projects/floorp) | Firefox | 탭·분할 화면·워크스페이스 참고 |
| [CEF](https://github.com/chromiumembedded/cef) | Chromium | 동일 엔진 번들링 필요 시 대안 |
| [Servo](https://github.com/servo/servo) | Rust 독립 엔진 | 장기 독립 엔진 연구 |
| [Ladybird](https://github.com/LadybirdBrowser/ladybird) | 독립 엔진 | 장기 연구 후보 |
| [Blood Browser](https://github.com/context-dot-dev/blood-browser) | Blood | 경량 헤드리스 자동화 연구 |
| [Assemblium](https://github.com/abedelez/assemblium) | x86-64 NASM | 초경량 엔진 연구 |
| [NanoBrowser](https://github.com/zhoujungis/NanoBrowser) | Tauri, WebView2, MCP | 자동화 설계 개념 참고 |

### 선정안

- 초기 기반: Tauri + Wry.
- Windows 우선: WebView2 Evergreen.
- macOS: WKWebView, Linux: WebKitGTK. 운영체제별 웹 엔진 차이를 고려한 회귀 테스트 필요.
- Ferrite, Ferdium, BrowserOS의 기능 구조를 참고하되 하나복만의 독창적인 화면을 설계한다.
- WebView2를 이용해 설치 파일 크기를 줄일 수 있지만 웹 엔진 자체를 제거하는 것은 아니므로 전체 RAM 사용량은 실측한다.
- Servo는 독립 엔진 장기 연구용으로 유지한다. Blood와 Assemblium은 초기 운영 환경이 아닌 실험·검증 환경에서 평가한다.
- 소스 재사용 전 라이선스와 의존성 의무를 검토한다. Ferrite는 MIT, Ferdium은 Apache-2.0, BrowserOS는 AGPL-3.0을 명시한다. NanoBrowser는 조사 시점에 라이선스가 명시되지 않아 허가 없이 코드를 복제·배포하지 않는다.

## 5. 브라우저 및 웹 OS 기능 명세

### 5.1 브라우저 MVP

- 주소창 및 검색, 뒤로/앞으로/새로고침
- 다중 탭, 세션 관리, 북마크, 방문 기록
- 다운로드, 파일 열기, 인쇄
- 교회별 업무 공간 및 사이드바
- 다크 모드, 한글 입력·글꼴, 접근성
- 앱 업데이트 및 오류 로그
- 외부 사이트와 신뢰된 내부 앱의 권한 분리

### 5.2 OS MVP

- 교회별 업무 대시보드
- 앱 등록 및 실행 (Office, ERP, Members, Approval, Drive)
- 역할별 메뉴 표시와 서버 측 접근 제어
- 통합 로그인 연동, 로그아웃 및 세션 만료
- 알림, 즐겨찾기, 최근 문서, 사용자 설정
- 교회 관리 화면

### 5.3 전용 브라우저와 일반 브라우저 비교

| 기능 | 전용 브라우저 | 일반 브라우저 |
|---|---|---|
| 하나복 OS 접속 | 지원 목표 | 지원 목표 |
| Office, ERP, Members, 결재 | 지원 목표 | 지원 목표 |
| 클라우드 데이터 동기화 | 지원 목표 | 지원 목표 |
| 교회 관리자 기능 | 지원 목표 | 지원 목표 |
| 로컬 파일 시스템 연동 | 확장 가능 | 웹 API의 범위로 제한 |
| 네이티브 MCP | 후속 개발 | 별도 연결 방식 필요 |
| 로컬 LLM | 후속 개발 | 별도 연결 방식 필요 |
| OS 연동 | 후속 개발 | 제한적 |

### 5.4 UI 개념

상단: 브라우저 탭, 주소창, 탐색 버튼, 교회 선택 및 프로필.
좌측: 홈, Office, ERP, Members, 전자결재, Drive, 일정, 웹 탐색, AI, 관리자.
중앙: 업무 대시보드 및 선택한 앱.
선택적 우측 패널: AI 에이전트, 알림, 업무 진행 상황.

## 6. Firebase First 데이터 인프라

### 6.1 서비스 구성

| 서비스 | 용도 | 초기 정책 |
|---|---|---|
| Firebase Authentication | 로그인 및 사용자 식별 | 무료 범위 활용 |
| Cloud Firestore | 업무 데이터 | Spark 무료 범위 활용 |
| Security Rules | 로그인·소속·역할별 접근 제어 | 필수 |
| Firebase Cloud Messaging | 알림 | 필요 시 도입 |
| Firebase Storage | 문서·이미지·첨부파일 | Blaze 등록 필요, 별도 검토 |
| Cloud Functions | 서버 검증 및 자동화 | Blaze 등록 필요, 후속 검토 |
| Backblaze B2 | 대체 파일 저장소 | 필요 시 안전한 서버 연동 |
| SQLite | 데스크톱 로컬 설정·캐시 | 선택적 도입 |

초기에는 별도 Django/PostgreSQL 서버를 새로 만들지 않는다. 단, 관리자 권한이 필요한 업무, 외부 저장소 접근, 인증 토큰 발급 등 신뢰된 서버 실행이 필요한 경우 최소한의 서버 기능을 별도 도입한다.

### 6.2 Firestore 무료 할당량

공식 문서 기준 (2026-12-29 검토):

| 항목 | 무료 할당량 |
|---|---:|
| 저장 데이터 | 1 GiB |
| 문서 읽기 | 50,000회/일 |
| 문서 쓰기 | 20,000회/일 |
| 문서 삭제 | 20,000회/일 |
| 아웃바운드 전송 | 10 GiB/월 |

프로젝트당 무료 DB는 하나이며, 추가 DB 및 관리형 백업·복구 등의 기능에 결제 등록이 필요할 수 있다. 무료 범위 초과 시 사용 제한 또는 요금 발생 가능성을 운영 정책에 반영한다. Firebase Storage는 2026년 2월 3일부터 Blaze 요금제 등록이 요구된다. Blaze 등록과 실제 사용료 발생은 구분한다.

### 6.3 교회별 논리적 분리 예시

```text
Firestore
├── churches/{churchId}
│   ├── users/{uid}
│   ├── members/{memberId}
│   ├── departments/{departmentId}
│   ├── permissions/{permissionId}
│   ├── office_documents/{documentId}
│   ├── budgets/{budgetId}
│   ├── transactions/{transactionId}
│   ├── approvals/{approvalId}
│   ├── files/{fileId}
│   └── audit_logs/{logId}
└── system
    ├── app_registry
    ├── app_versions
    └── settings
```

새누리3교회를 첫 테넌트로 사용하고, 이후 교회를 추가한다. 교회마다 각각 DB가 존재하는 물리적 분리 구조는 아니며, 공통 프로젝트 내 경로와 Security Rules에 의한 논리적 분리다. 고객 요구나 보안 수준에 따라 교회별 독립 Firebase 프로젝트를 지원할 수 있도록 데이터 접근 계층을 추상화한다.

### 6.4 파일 및 문서 저장

- Firestore: 교적·회계·결재 데이터, 문서 제목·버전·권한·파일 참조.
- Object Storage: DOCX, XLSX, HWP, PDF, 사진, 영상, 영수증.
- SQLite/로컬 저장소: 비민감 설정 및 필요한 캐시. 민감 캐시는 최소화하고 공유 PC 로그아웃 정책을 적용한다.
- Backblaze B2 이용 시 private 버킷 및 권한 검증 후 단기 서명 URL 등을 활용한다. 비밀 키를 웹앱이나 데스크톱 실행 파일에 넣지 않는다.
- 백업 정책: 교회별 데이터 내보내기, 암호화된 별도 백업, 복원 검증. 관리형 백업을 사용하지 않을 경우 자체 백업 방안 및 운영 책임을 명시한다.

### 6.5 인증 및 권한

같은 Firebase 프로젝트를 사용한다고 서로 다른 웹 도메인의 로그인 상태가 자동 공유되는 것은 아니다. 동일 출처 앱 구성 또는 검증된 통합 로그인 흐름을 설계하고, 별도 도메인으로 독립 배포할 경우 세션 교환·로그아웃·토큰 만료 정책을 검증한다.

초기 권한 모델: 시스템 운영자, 교회 관리자, 회계 담당자, 결재권자, 일반 사용자. 사용자 자신이 교회 소속이나 역할을 바꿀 수 없어야 하며, 모든 데이터 조회·수정은 권한 규칙 또는 신뢰된 백엔드에서 검증한다.

## 7. 서비스 간 데이터 계약 및 ERP 연계

공통 SDK에 Church, User, Membership, Role, Document, Approval, Budget, Transaction, FileReference 등 데이터 규격을 정의한다. 교회 ID, 사용자 ID, 생성·수정 시각, 스키마 버전, 감사 정보를 공통 필드로 관리한다.

전자결재 → ERP 연동 흐름:

1. 사용자가 결재 문서를 작성한다.
2. 지정된 승인자가 단계별로 결재한다.
3. 최종 승인 시 검증된 트랜잭션으로 ERP 지출 대기 레코드를 생성한다.
4. 회계 담당자가 확인하고 장부에 반영한다.
5. 승인 이력과 전표 참조를 보존한다.

Firestore 트랜잭션과 batched write를 활용할 수 있으나 결재 상태 전이·승인 권한·금액 변경 금지·중복 전표 방지·감사 기록의 무결성을 함께 설계한다. AI는 승인 권한을 대체하지 않는다.

장기적으로 복잡한 관계형 보고서, 회계 정합성 및 대규모 질의가 요구되면 PostgreSQL을 병행하거나 전환한다.

## 8. GitHub 저장소 및 릴리스 관리

```text
hanabok-browser
hanabok-os
hanabok-core
hanabok-office
hanabok-erp
hanabok-members
hanabok-drive
hanabok-ai
hanabok-website
saenuree3
```

위 목록은 목표 구조이며 기존 저장소가 모두 존재한다는 뜻이 아니다. 기존 Office, ERP, Members 및 교회 시스템 코드를 최대한 유지한다. 공통 SDK는 버전이 지정된 패키지 형태로 배포한다.

- 각 웹앱 독립 CI/CD 및 독립 릴리스.
- GitHub Actions로 테스트, 빌드, 호환성 검사, 배포.
- 통합 플랫폼은 앱 URL, 지원 스키마 버전, 버전 정보, 권한 요구사항을 앱 레지스트리에서 관리.
- 운영 배포 전 스테이징과 Firebase Emulator Suite에서 검증.
- 버전 호환성 및 DB 변경 마이그레이션 검증.
- 실패 시 배포 이전 버전으로 롤백할 수 있도록 관리. DB 변경 롤백 가능 여부 별도 검증.
- 관리자 승인 필요한 운영 변경은 배포 승인 절차를 적용한다.

### 배포 주소 예시

hanabok.kr 도메인을 확보했다고 가정한 주소 예시이며 실제 소유·배포 여부는 확인되지 않았다.

| 주소 | 서비스 |
|---|---|
| os.hanabok.kr | 통합 업무 플랫폼 |
| office.hanabok.kr | 웹오피스 |
| erp.hanabok.kr | ERP |
| members.hanabok.kr | 교적관리 |
| saenuree3.hanabok.kr | 새누리3교회 업무 공간 |

Cloudflare Pages 등 정적 프런트엔드 배포 서비스를 활용할 수 있다.

## 9. AI 에이전트 및 MCP

```mermaid
flowchart TD
  AI["Hanabok AI Agent"] --> GW["MCP Gateway: 도구·권한·승인·감사"]
  GW --> O["Office MCP"]
  GW --> E["ERP MCP"]
  GW --> M["Members MCP"]
  GW --> D["Drive MCP"]
  GW --> B["Browser MCP"]
  GW --> A["Approval MCP"]
```

활용 사례: 월간 재정보고서 초안, 예산 대비 집행 분석, 교적 통계, 회의록 요약, 주보 초안, 문서 편집, 업무 시스템 회귀 검사.

- 기본은 읽기 전용 또는 초안 생성 권한.
- 재정 기록 확정, 개인정보 수정, 문서 전송, 전자결재 승인 등 중요 행위는 명시적 사용자 승인 및 해당 업무 권한 검사 필요.
- 외부 웹페이지 콘텐츠를 신뢰하지 않으며 도구 권한과 사용자 지시를 구분한다.
- 교회별 AI 데이터 경계, 외부 모델 전달 정책, 감사 로그, API 비용 한도를 적용한다.
- 로컬 LLM은 후속 확장으로 검토한다.

## 10. 사업화 및 운영 모델

일반 인터넷 브라우저와 경쟁하기보다 조직 특화 업무 브라우저 및 서비스 플랫폼으로 공급한다. 브라우저 무료 배포를 진입점으로 하고, 통합 앱·저장공간·관리·AI 서비스를 구독형 또는 계약형으로 제공하는 방안을 검토한다.

### 대상 고객

- 교회 및 교단: 교적, 재정, 전자결재, 주보.
- 비영리단체·협동조합: 회원, 행정, 예산.
- 중소기업: 문서, 회계, 업무 자동화.
- 교육기관: 온쉼에듀 연계 및 학습 전용 환경.

### 가격 가설

| 상품 | 월 이용료 예시 | 기능 가설 |
|---|---:|---|
| Free | 무료 | 브라우저 및 기본 기능 |
| Basic | 9,900원 | 소규모 조직 업무 관리 |
| Standard | 29,900원 | Office, ERP, Members, 전자결재 |
| Pro | 59,900원 | AI 자동화 및 확장 저장공간 |
| Enterprise | 별도 협의 | 전용 인프라, 맞춤 개발, 기술지원 |

### 매출 시나리오 (Standard 월 29,900원 가정)

| 기관 수 | 월 매출 | 연 매출 |
|---:|---:|---:|
| 10 | 299,000원 | 3,588,000원 |
| 100 | 2,990,000원 | 35,880,000원 |
| 500 | 14,950,000원 | 179,400,000원 |
| 1,000 | 29,900,000원 | 358,800,000원 |

위 가격 및 매출은 시장 검증 또는 실제 계약에 근거한 예측이 아닌 사업모델 가설이다. 세금, 결제 수수료, 인건비, 서버·Storage·AI 비용, 지원 비용을 차감하지 않았다.

### 추가 수익원

화이트라벨 브라우저, 조직별 브랜딩, DB·Storage·서버 관리 대행, 데이터 이전, 백업 및 복구, 맞춤 개발, 유지보수 계약.

운영형 서비스와 교회 자체 관리형 서비스를 제공할 수 있도록 설계한다. 교회 데이터의 소유권과 내보내기 정책, 계약 종료 시 인계 절차를 마련한다.

## 11. 보안 및 품질 검증

- 교회 간 읽기·쓰기·목록 조회·파일 접근 차단 테스트.
- 기본 거부 방식의 역할 기반 권한 및 Security Rules.
- 역할 자체 변경 및 관리자 권한 상승 차단.
- Firebase 관리자 자격 증명과 B2 비밀 키를 클라이언트에 배포하지 않음.
- 외부 브라우저 탭에는 Tauri 네이티브 명령·내부 앱 토큰·MCP 고권한 접근을 허용하지 않음.
- TLS 검증을 비활성화하지 않으며 브라우저와 OS의 보안 업데이트 적용.
- 개인정보 최소 수집, 보존 기간, 삭제·내보내기·접근 이력 정책.
- 공유 PC 세션 만료, 로그아웃 시 민감 캐시 정리.
- 결재 및 회계 트랜잭션의 중복·동시 수정·오류 복구 테스트.
- 개발·스테이징·운영 Firebase 프로젝트 분리.
- 정기 백업 및 복구 훈련.
- 기존 Chromium/Playwright 기반 테스트를 기준으로 유지하고 경량 검증 엔진은 결과 일치성을 검증한 이후 병행 도입.

## 12. 단계별 로드맵 및 완료 기준

| 단계 | 개발 내용 | 완료 기준 |
|---|---|---|
| 1. Core | Firebase SDK, 소속·역할, 공통 데이터 계약 | 테스트 교회 간 접근 차단 검증 |
| 2. OS | 웹 대시보드, 앱 레지스트리 및 독립 웹앱 연결 | 일반 브라우저에서 Office·ERP·Members 접속 |
| 3. Browser | Rust/Tauri/Wry, 탭, 주소창, 업무 공간, 파일·인쇄 | Windows에서 핵심 앱 호환성 시험 통과 |
| 4. 업무 통합 | 전자결재-ERP, Storage, 알림 | 승인-지출 대기 생성 흐름 및 중복 방지 통과 |
| 5. AI | MCP, 읽기/초안 도구, 승인 관리 | 권한 밖 접근 차단과 감사 로그 확인 |
| 6. 실증 | 새누리3교회 제한적 시범 운영 | 사용자 피드백, 보안, 백업, 장애 대응, 비용 검증 |
| 7. 상업화 | 교회 온보딩, 구독, 화이트라벨 | 운영 약관·데이터 인계·지원 정책 및 실제 수요 검증 |
| 8. 장기 연구 | Servo, Blood, Assemblium, PostgreSQL 확장 | 기능·보안·비용 벤치마크 후 별도 채택 결정 |

초기 성능 검증 항목: 설치 파일 크기와 웹 엔진 포함 여부, 콜드 스타트, 전체 프로세스 RAM, 페이지 로딩, 한글 렌더링, Rust WASM, Canvas, 파일 저장·다운로드, 인쇄, 다중 탭 자원 사용량. 측정 전에는 특정 성능 수치를 보장하지 않는다.

## 13. 종합 평가

기획 방향 기준 주관적 평가 (실행 검증 점수 아님):

| 항목 | 점수 |
|---|---:|
| 기술적 실현 가능성 | 93 |
| 기존 프로젝트 재활용성 | 95 |
| 개발 및 유지보수 효율성 | 90 |
| AI 에이전트 확장성 | 95 |
| 교회 업무 활용성 | 95 |
| 상업적 잠재력 | 88 |
| 장기 확장성 | 94 |
| 종합 | 약 93/100 |

## 14. 결론

하나복은 독립적인 OS 커널을 개발하는 대신 브라우저와 웹 OS를 분리한 통합 업무 플랫폼으로 발전시킨다. 기존 하나복 Office, ERP, Members를 독립적으로 유지하고 Firebase 공통 모듈을 통해 연결한다.

우선 새누리3교회를 실증 대상으로 삼아 Core와 OS를 구축하고, 전용 브라우저는 선택형 고급 클라이언트로 개발한다. 상업화는 검증된 업무 기능, 데이터 보호 및 운영 지원을 기반으로 확대한다.

이 문서는 설계 초안으로, 실제 저장소 코드 변경이나 Firebase 배포를 완료했다는 의미가 아니다. 세부 라이선스, 브라우저 호환성, 비용 및 기존 시스템 마이그레이션 검증 후 구현 명세를 확정한다.

## 15. 공식 참고 자료

- Tauri: https://github.com/tauri-apps/tauri
- Wry: https://github.com/tauri-apps/wry
- WebView2 배포 및 업데이트: https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/evergreen-vs-fixed-version
- WebView2 보안: https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/security
- Servo: https://servo.org/about/
- Blood Browser 제한사항: https://bloodbrowser.context.dev/docs/about/limitations
- Firebase 요금제: https://firebase.google.com/docs/projects/billing/firebase-pricing-plans
- Firestore 사용량: https://firebase.google.com/docs/firestore/quotas
- Firebase Storage 결제 요구사항: https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024
- Firebase 인증 상태 유지: https://firebase.google.com/docs/auth/web/auth-state-persistence
- Firestore 트랜잭션: https://firebase.google.com/docs/firestore/manage-data/transactions
- Firebase Cloud Functions 할당량: https://firebase.google.com/docs/functions/quotas
