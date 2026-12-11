---
name: daytwo-spec-authoring
description: Author, update, or synchronize modular DayTwo feature specifications under docs/specs/. Use whenever adding a feature, tweaking a UI/UX rule, changing data schemas or palettes, reviewing spec drift against code, or preparing a new feature spec.
---

# DayTwo 기능별 스펙 작성 · 갱신 가이드

DayTwo 스펙은 자잘한 기획·디자인 수정에 빠르게 대응할 수 있도록 [docs/specs/README.md](../../../docs/specs/README.md) 아래 **기능별 독립 파일 + 규칙 ID** 구조로 관리한다.

## 1. 어디를 수정할지 먼저 고른다 (Single Source of Truth)

한 가지 변경으로 여러 문서를 고치지 않도록 반드시 단일 원천 문서에만 적는다.

| 변경 내용 | 수정할 문서 |
| --- | --- |
| 컬러·팔레트·폰트·반응형·접근성·팝오버·`Sheet` | `docs/specs/01-design-system.md` (`DS-*`) |
| 하단 탭·상단 헤더·모달 호스트·`BackHandler`·햅틱·탭 재터치 | `docs/specs/02-navigation-and-ux.md` (`UX-*`) |
| 홈 화면 (디데이·팝오버·말풍선·캐릭터·위젯·피드) | `docs/specs/03-home.md` (`HOME-*`) |
| 메모 보드·카테고리·위젯 카드·드래그/리사이즈·에디터 | `docs/specs/04-memo-checklist.md` (`MEMO-*`) |
| 캘린더 그리드·직각 테이프·제스처·일정 편집·날짜 피커 | `docs/specs/05-calendar-schedule.md` (`CAL-*`) |
| 데이로그 갤러리·연속 스크롤 상세·댓글·작성/편집 | `docs/specs/06-daylog-photos.md` (`LOG-*`) |
| 아바타 코디 세트·파츠·배경·마스킹·PNG 저장 | `docs/specs/07-avatar-studio.md` (`AVT-*`) |
| 이름 변경·상징 색상·통합 검색·문의하기·프로필 전환 | `docs/specs/08-profile-search-settings.md` (`PROF-*`, `SRCH-*`) |
| 데이터 스키마·정규화·시드·저장소 경계·2단계 API 계약 | `docs/specs/09-data-and-storage.md` (`DATA-*`) |
| 테스트·커버리지·APK 최적화·CI/CD 워크플로 | `docs/specs/10-qa-build-ci.md` (`OPS-*`) |

## 2. 수정 · 추가 절차

1. **코드 사실 확인 먼저**: 추정으로 쓰지 않고 실제 구현 파일(`src/`, `App.tsx`, `app.config.js` 등)의 상수·제약·문구·제스처 임계값을 확인한다.
2. **규칙 ID 단위 편집**:
   - 기존 규칙 수정: 해당 `ID` 행의 규칙/비고 셀만 최소 수정한다.
   - 신규 규칙 추가: 해당 접두사의 다음 번호를 부여한다.
   - 규칙 폐기: 삭제된 ID를 다른 규칙에 재사용하지 않는다.
3. **신규 기능 문서 추가**:
   - [docs/specs/_template.md](../../../docs/specs/_template.md)를 복사해 다음 번호(`11-<feature>.md`)로 만든다.
   - [docs/specs/README.md](../../../docs/specs/README.md)의 목차 표에 1행 추가한다.
4. **중복 금지**: 색상 Hex, 데이터 타입 전체 정의, 공통 팝오버·시트 규칙은 개별 기능 문서에 복붙하지 않고 `01`/`02`/`09` 문서의 앵커 링크로 참조한다.
5. **갱신 메타 기록**: 수정한 문서 상단의 `최종 갱신` 날짜와 하단 `변경 이력` 표에 1줄을 추가한다.

## 3. 검증 체크리스트

- [ ] 문서 내 모든 상대 파일 링크가 실제 경로를 가리키는가?
- [ ] 글자수 제한, 비율(`46:100:154`), 롱프레스/스와이프 임계값, 오류 문구가 코드와 일치하는가?
- [ ] `git diff --check` 공백 오류가 없는가?
