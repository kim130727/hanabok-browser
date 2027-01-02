# Hanabok Browser (MVP)

[기술 문서](docs/README.md) · [향후 개발](todo/README.md)

[브라우저·OS 통합 기획안](todo/Hanabok_Browser_OS_Development_Plan_v1.0.md)를 기반으로 개발된 **Rust + Tauri v2 + Wry(WebView2) + React/TypeScript** 하나복 전용 업무 브라우저 MVP입니다.

## 주요 구현 기능

- **YouTube 광고 자동 건너뛰기** · 데스크톱의 AI 패널에서 켜면 현재 탭의 YouTube 플레이어에서 활성화된 건너뛰기 버튼을 한 번 누릅니다. 패널을 닫아도 유지되며 앱을 재시작하면 꺼집니다. 광고 횟수는 조절하지 않습니다. [YouTube 약관](https://www.youtube.com/static?template=terms&gl=KR)은 자동화된 접근을 제한하므로 사용에 유의하세요.
- **네이티브 다중 웹뷰 브라우저 엔진 (Rust / Tauri v2 / Wry)**
  - 다중 탭 생성·전환·닫기 (`Ctrl+T`, `Ctrl+W`, `Ctrl+L`, `Ctrl+R`, `Ctrl+P`)
  - 주소창 URL 정규화 및 검색(Google / Naver / DuckDuckGo), 뒤로/앞으로/새로고침/홈/인쇄
  - 다운로드 추적 및 로컬 파일 열기, 로컬 상태(북마크·방문 기록·설정·오류 로그) 영구 저장
- **신뢰 영역 및 보안 격리 (기획안 5.1 & 11장)**
  - `src-tauri/capabilities/default.json` 권한을 `main` 크롬 웹뷰에만 제한
  - 외부 웹 탭(`tab-*`)은 Tauri IPC 명령·내부 토큰·MCP 권한이 완전히 차단된 격리 WebView로 실행
  - `javascript:`, `file:`, `vbscript:`, `data:` 최상위 탐색 차단
  - 공유 PC 모드 로그아웃 시 활성 웹뷰 세션 및 방문 기록 정리
- **멀티 테넌트 교회 업무 공간 및 Hanabok OS 통합 UI (기획안 5.4 & 6.3장)**
  - 초기 실증 테넌트 **새누리3교회(`saenuree3`)** 및 테스트 테넌트(**은혜샘교회**) 전환
  - 역할 기반 메뉴/관리자 화면 제어 (`system_admin`, `church_admin`, `accountant`, `approver`, `member`)
  - 좌측 업무 사이드바 (홈, Office, ERP, Members, 전자결재, Drive, 일정, 웹 탐색, AI, 관리자)
  - 우측 선택적 패널 (MCP 읽기·초안 전용 AI 어시스턴트, 알림, 보안/테넌트 상태)
  - 다크/라이트 모드, 한글 글꼴 및 접근성 글꼴 배율 조절

## 실행 방법

> Rust 설치 직후에는 새 터미널을 열거나 `$env:PATH = "$env:USERPROFILE\.cargo\bin;$env:PATH"`를 적용하세요.

```powershell
# 1. 의존성 설치
npm install

# 2. 데스크톱 앱 개발 실행 (Vite + Tauri/WebView2)
npm run tauri:dev

# 3. 프로덕션 Windows 설치 파일 빌드
npm run tauri:build

# 4. Rust 보안/URL 분류 단위 테스트
cargo test --manifest-path src-tauri/Cargo.toml
```

## Firebase 연동 준비

현재는 별도 키 없이 즉시 실행 가능한 **로컬 Mock 어댑터(`src/core/dataProvider.ts`)**로 동작합니다. 추후 `.env`에 `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_API_KEY` 등을 설정하고 `FirebaseDataProvider`를 연결하여 Phase 1(Firebase First)로 전환할 수 있습니다.
