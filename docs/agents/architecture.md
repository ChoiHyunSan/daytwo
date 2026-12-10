# 구조 규약

화면과 저장소·외부 연동의 경계를 유지하고, 1단계 로컬 동작과 2단계 API 확장성을 함께 보존한다. [모바일과 API 구조](../architecture.md)

## 파일별 책임

| 위치 | 책임 |
| --- | --- |
| [index.ts](../../index.ts), [App.tsx](../../App.tsx) | Expo 앱 등록, 공통 초기화, 탭 및 시트 전환 |
| [src/features/couple-journal/](../../src/features/couple-journal/) | 홈 위젯, 통합 메모·체크리스트, 캘린더, 데이로그, 검색, 상징 색상 화면과 상태 훅 |
| [src/features/avatar/](../../src/features/avatar/) | 남녀 캐릭터 코디 스튜디오와 PNG 내보내기 |
| [src/shared/domain/](../../src/shared/domain/) | 공통 날짜·시간 계산, 공휴일, 데이로그·아바타 기본 타입 |
| [src/shared/ui/](../../src/shared/ui/) | 공통 컴포넌트(`Sheet`, `Button`, `Field`, `SwitchRow`), 디자인 토큰, 레이아웃 |
| [src/services/repository/](../../src/services/repository/) | `JournalRepository` 인터페이스와 1단계 로컬 저장 구현체(`LocalJournalRepository`) |
| [src/services/media/](../../src/services/media/), [src/services/reminders/](../../src/services/reminders/) | 플랫폼별 로컬 미디어 저장 및 기기 알림 어댑터 |
| [src/config/](../../src/config/) | 앱 변형(`demo` 등) 공통 실행 설정 |

기능 내부에서만 쓰는 파일은 해당 기능 폴더에 둔다. 공통 폴더에서 특정 화면을 참조하는 역의존성을 피한다.

## 저장소와 추후 API 연동

- 1단계 프로토타입과 데모는 API 주소 없이 `LocalJournalRepository`로 동작한다.
- 화면과 훅은 `AsyncStorage`나 HTTP 클라이언트를 직접 호출하지 않고 `JournalRepository` 경계를 따른다.
- 추후 2단계 API 연동 시 `RemoteJournalRepository`를 추가해 교체한다.
- 플랫폼에 따라 달라지는 어댑터는 공통 진입 파일과 `.native.ts` 구현을 같은 서비스 폴더에 둔다.
