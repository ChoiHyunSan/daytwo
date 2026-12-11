# 작업 기록

작업마다 한 줄을 기록한다. 대상은 저장소 상대 경로로 적고 경로로 검색한다.
작업 처리 기준은 [작업 규약](workflow.md)을 따른다.

- 종류는 개발, QA, 리뷰, 디자인, 계획, 문서 중 하나를 적는다.
- 상태는 `진행 중` 또는 `완료`로 기록한다.
- QA와 리뷰는 확인한 커밋의 짧은 해시를 적는다. 미커밋 변경을 포함해 봤다면 결과에 범위를 덧붙인다.
  그 밖의 작업은 커밋 칸에 `-`를 적는다.

| 날짜 | 종류 | 대상 | 상태 | 결과 또는 남은 일 | 커밋 | 담당 |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-12-10 | 문서 | `AGENTS.md`, `docs/agents/ledger.md` | 완료 | 샘플의 작업 순서와 검증 기준을 프로젝트에 맞게 반영했다. | - | Codex |
| 2026-12-10 | 문서 | `AGENTS.md`, `CLAUDE.md`, `docs/agents/` | 완료 | 샘플의 문서 구성과 도토리데이의 검증 절차를 맞추고 링크와 테스트 명령을 확인했다. | - | Codex |
| 2026-12-10 | 개발 | `src/`, `App.tsx`, `test/`, `package.json` | 완료 | 소스를 기능·공통·서비스로 나눴다. 타입 검사, 테스트 9개, 커버리지 검사, Android·iOS·웹 번들이 통과했다. | - | Codex |
| 2026-12-10 | 개발 | `App.tsx`, `src/features/couple-journal/`, `src/features/avatar/` | 완료 | 첨부 .fig의 31개 프레임을 대조했다. API 차단 상태의 일반·데모 저장과 복원, 웹 5개 화면 크기의 스모크 테스트, Android·iOS 시뮬레이터 홈 실행을 확인했다. | - | Codex |
| 2026-12-10 | 개발 | `app.json`, `package.json`, `../도토리데이-api/` | 완료 | 앱과 API 프로젝트 이름을 DayTwo로 통일하고 앱·데모 설정 및 API 테스트를 확인했다. | - | Codex |
| 2026-12-10 | 개발 | `App.tsx`, `src/`, `assets/`, `docs/`, `test/`, `app.json` | 완료 | 도토리데이 구버전 코드·리소스·문서·테스트를 전면 제거하고 `JournalRepository` 로컬 구조와 `.fig` 31프레임 기반 DayTwo 화면·기능을 구현해 타입·커버리지·웹 4개 해상도 스모크를 통과했다. | - | Antigravity |
| 2026-12-10 | 개발 | `App.tsx`, `src/features/couple-journal/`, `assets/prototype/` | 완료 | 위젯 드래그 앤 드롭, 일정 편집 시트 피그마 정합, 기본 상징색(`기연` 분홍·`현산` 보라), `.fig` 사진 5종 교체, 메모 글씨 색상 전용 기능 구현 후 타입·커버리지·Playwright 4해상도 통과 | - | Antigravity |
| 2026-12-10 | 개발 | `.github/workflows/`, `scripts/build-android-apk.sh`, `app.config.js`, `release-please-config.json` | 완료 | 프라이빗 저장소 `ChoiHyunSan/daytwo` 생성, 서명 키 시크릿 설정, `CI`·`Release Please`(PR #1 생성)·`Build Android APK`(일반·데모 28.2MB APK 병렬 빌드) 원격 실행 통과를 확인했다. | `a4f6cd2` | Antigravity |
| 2026-12-10 | 개발 | `App.tsx`, `src/features/`, `scripts/build-demo.sh`, `scripts/build-android-apk.sh`, `assets/prototype/climbing.jpeg` | 완료 | 메모 위젯 배경·글씨색, ★ 홈 표시 토글, 홈/메모 독립 정렬, 세로 크기 조절, 제목 기준 접기, 개별 커플 코디 세트, 데이로그 1/2/3·프로필 이동, 파트너 상징색 읽기 전용, R8·리소스·네이티브 압축 APK(44MB→18.9MB) 구현 및 타입·커버리지·Playwright 4해상도 통과 | - | Antigravity |
| 2026-12-11 | 개발 | `App.tsx`, `src/features/couple-journal/`, `src/shared/ui/ui.tsx`, `test/domain.test.mjs`, `scripts/couple-demo-smoke.cjs` | 완료 | `library-4.fig` 기준 아이콘·하단바·동적 말풍선·캘린더 직각 테이프 및 `캘린더 2` 1:1 재구성, 컴팩트 핑크 설정 팝오버, `154:100:46` 테두리 드래그 크기 조절·완료 하단 정렬·삼성노트 백스페이스 체크리스트, `Compact-9/10` 5색 말풍선 팔레트, 사용자 정의 메모 카테고리(`전체/요리/+`), 데이로그 댓글 2개+`-더보기` 시트·`•••` 편집/삭제 구현 후 타입·테스트·4해상도 스모크·최적화 APK(19MB) 빌드 통과 | - | Antigravity |
| 2026-12-10 | 개발 | `artifacts/` | 완료 | 과거 임시 빌드 폴더(`ios-demo-test.*`, `oidc-web.*`, `web-coverage.*`, `coverage`, `reference-preview`, `verification`, `demo/qa`)를 삭제해 2.6GB→28MB로 줄이고 현재 데모 출력물과 서명 키는 유지했다. | - | Antigravity |
| 2026-12-10 | 개발 | `App.tsx`, `src/features/couple-journal/CouplePhotos.tsx`, `src/features/couple-journal/MemoBoard.tsx` | 완료 | `App.tsx`(1497→436줄), `CouplePhotos.tsx`(961→4줄 배럴·5개 모듈), `MemoBoard.tsx`(875→332줄·2개 모듈)로 분리하고 타입 검사, 커버리지 테스트(10/10·네이티브 2/2), 웹 데모 번들 및 Playwright 4개 해상도 스모크 통과를 확인했다. | - | Antigravity |
| 2026-12-11 | 개발 | `src/shared/ui/ui.tsx`, `src/features/couple-journal/DraggableWidgetGrid.tsx`, `MemoCard.tsx`, `HomeScreen.tsx`, `MemoBoard.tsx`, `scripts/couple-demo-smoke.cjs` | 완료 | Android Yoga auto-height `Sheet` 붕괴 버그(`flex: 1` 래퍼) 수정, 홈·메모 2열 유지 드래그 순서 변경 및 내부 경계 테두리 리사이즈 개선 후 타입·커버리지·Playwright 4해상도·Android 에뮬레이터 실기 검증 및 APK(19MB) 재빌드를 완료했다. | - | Antigravity |
| 2026-12-11 | 개발 | `App.tsx`, `src/features/couple-journal/`, `src/features/avatar/`, `assets/design/pink-home/space-bg.png` | 완료 | `library-5.fig` 반영(4번째 `메모` 탭+FAB, 홈 `내 프로필` 팝오버·이름 시트, `15~19` 글자 크기 드롭다운·6색 팔레트, 우주/UFO 투명 배경+`StudioAvatar` 내부 마스킹) 및 위젯 편집 후 일시 빈 화면 버그·정렬/설정 팝오버 흰 배경 통일·데이로그 선두 제목 중복 수정 후 타입·커버리지·4해상도 스모크·APK(19MB) 빌드를 완료했다. | - | Antigravity |
| 2026-12-11 | 개발 | `App.tsx`, `src/features/couple-journal/MemoCard.tsx`, `HomeScreen.tsx`, `MemoBoard.tsx`, `HomeFeed.tsx`, `DaylogFeedCard.tsx`, `scripts/couple-demo-smoke.cjs` | 완료 | 위젯 꾹 누르기(450ms) 위치 편집 자동 진입(홈·메모 탭), 홈 피드 멀티 사진 스와이프/페이징 및 홈·상세 화살표 투명도 낮춤 구현 후 타입·커버리지·Playwright 4해상도·로컬/CI APK 빌드를 완료했다. | - | Antigravity |
| 2026-12-11 | 개발 | `App.tsx`, `src/shared/ui/haptics.ts`, `src/features/couple-journal/`, `package.json` | 완료 | 시각 디자인 변경 없이 조작성 6종(Android `BackHandler` 단계별 복귀, `expo-haptics` 촉각 피드백, 캘린더 좌우 스와이프·선택일 재탭/롱프레스 일정 추가·탭 재탭 오늘 복귀, 활성 탭 재탭 상단 스크롤, 메모 제목→본문 포커스·팔레트 외부 탭 닫기·댓글 자동 포커스, 편집 중 빈 공간 탭 종료)을 구현하고 테스트·4해상도 스모크·푸시·로컬/CI APK 빌드를 완료했다. | - | Antigravity |
| 2026-12-11 | 문서 | `docs/specs/`, `.agents/skills/daytwo-spec-authoring/`, `docs/agents/spec.md`, `docs/agents/skills.md` | 완료 | 기능별 10개 모듈 스펙서(`docs/specs/README.md`·`_template.md`·`01`~`10`)와 스펙 작성·동기화 스킬(`daytwo-spec-authoring`)을 작성하고 링크·공백 검사를 통과했다. | - | Antigravity |
| 2026-12-11 | 개발 | `src/features/couple-journal/MemoCard.tsx`, `scripts/couple-demo-smoke.cjs`, `docs/specs/04-memo-checklist.md` | 완료 | 메모 위젯 별(`★`) 겹침 전 케이스 수정(접힌 상태·`sm(46px)` 단일 행 인라인 배치, `md`/`lg` 전용 `cardFooter` 및 체크리스트+본문 공동 높이 예산, `editMode` 칩 플렉스 배치) 후 타입·커버리지·Playwright 4해상도 좌표 비겹침 검증을 통과했다. | - | Antigravity |
| 2026-12-11 | 개발 | `App.tsx`, `src/shared/ui/ui.tsx`, `src/features/couple-journal/`, `.github/workflows/build-android-apk.yml`, `docs/specs/` | 완료 | 4개 대상 화면(홈·데이로그·메모·기록 상세) 당겨서 새로고침(`RefreshControl`), 데이로그 갤러리 좌우 스와이프(`👤 ↔ 👥`) 전환, `main` 푸시·수동 실행 시 GitHub Releases `latest`에 직접 설치 가능한 `.apk` 자동 게시 CI를 구현하고 전체 검증을 통과했다. | - | Antigravity |
| 2026-12-11 | 개발 | `src/shared/ui/PullToRefresh.tsx`, `src/shared/ui/ui.tsx`, `src/features/couple-journal/`, `scripts/couple-demo-smoke.cjs` | 완료 | 화면 콘텐츠가 실제로 러버밴드 탄성으로 내려왔다가 로더 표시 후 스프링으로 올라가는 `PullToRefresh` 래퍼를 4개 대상 화면에 적용하고 타입·커버리지·Playwright 4해상도 물리 이동/복귀 검증을 통과했다. | - | Antigravity |
| 2026-12-11 | 개발 | `index.ts`, `App.tsx`, `package.json`, `src/shared/ui/PullToRefresh.tsx`, `src/shared/ui/ui.tsx`, `src/features/couple-journal/PhotoGallery.tsx` | 완료 | Android `ReactScrollView`의 터치 가로채기 문제를 `react-native-gesture-handler`(`Gesture.Pan()`+`Gesture.Native()` 및 `Modal` 내부 `GestureHandlerRootView`)로 해결하고, Playwright 4해상도 및 로컬 Android 에뮬레이터(`arm64-v8a`) 실기 캡처로 4개 화면 당겨서 새로고침과 데이로그 좌우 스와이프를 모두 확인했다. | - | Antigravity |
