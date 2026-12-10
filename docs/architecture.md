# 모바일과 API 구조

DayTwo는 모바일 앱과 API를 별도 Git 저장소에서 관리한다. 현재 1단계는 기기 로컬 기반으로 앱의 구조·디자인·기획을 완성하는 단계이며, 2단계에서 `JournalRepository` 구현체를 통해 DayTwo API를 연결한다.

| 프로젝트 | 실행 및 배포 단위 | 책임 |
| --- | --- | --- |
| DayTwo 모바일 앱 | Expo 개발 서버, Android 앱, iOS 앱 | 화면, 날짜·공휴일 계산, 로컬 저장(`LocalJournalRepository`), 로컬 미디어·기기 알림 |
| DayTwo API (2단계 연결 예정) | 독립 HTTP API 서비스 | 로그인 세션, 커플 초대, 공유 공간 권한, 공유 일정·데이로그·메모 동기화, 공유 미디어 접근 |

## 기기와 서버의 경계

- 1단계에서는 모든 기능(디데이, 말풍선, 메모·체크리스트, 캘린더, 데이로그, 코멘트, 아바타, 상징 색상)이 계정과 네트워크 없이 로컬에서 동작한다.
- 데이터 입출력은 `src/services/repository/journalRepository.ts`의 `JournalRepository` 인터페이스를 거친다.
- 플랫폼별 네이티브 기능(미디어 파일, 알림)은 `src/services/*/`의 웹 구현과 `.native.ts` 구현으로 분리한다.

## 단계별 로드맵

1. **1단계 (현재)**: 로컬 기반 DayTwo 프로토타입 완성 — Figma 31프레임 기능·디자인·타이포그래피 정합 및 테스트 구축.
2. **2단계 (예정)**: `RemoteJournalRepository` 구현 및 DayTwo API 스키마 정합(메모·체크리스트·다일 일정·데이로그·코멘트·아바타·상징 색상 동기화).
