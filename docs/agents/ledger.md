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
