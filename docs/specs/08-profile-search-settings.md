# 08. 프로필 · 검색 · 설정 스펙

| 항목 | 내용 |
| --- | --- |
| **문서 ID** | `PROF`, `SRCH` |
| **관련 코드** | `src/features/couple-journal/SymbolColorEditor.tsx`, `src/features/couple-journal/JournalSearch.tsx`, `src/features/couple-journal/JournalSheets.tsx`, `src/features/couple-journal/ProfileTab.tsx` |
| **디자인 기준** | Figma v5 `홈 6`, `프로필 2`, `검색` / [01-design-system.md](01-design-system.md) |
| **최종 갱신** | `2026-12-11` |

---

## 1. 목적 및 진입 경로

- **목적**: 내 이름·상징 색상·문의하기·로컬 프로필 전환을 관리하고, 일정과 데이로그를 키워드·필터로 빠르게 검색한다.
- **진입 경로**:
  - 프로필/설정: 홈 상단 `내 프로필` 팝오버, 캘린더 상단 `설정` 톱니바퀴(`SettingsSheet`).
  - 통합 검색: 캘린더 상단 `Search`(`일정 검색`), 데이로그 상단 `Search`(`데이로그 검색`).

---

## 2. 기능 규칙 (`PROF-01` ~ `PROF-04`, `SRCH-01` ~ `SRCH-03`)

### 프로필 · 상징 색상 · 설정 (`PROF-*`)

| ID | 영역 | 규칙 | 비고 / 제약 |
| --- | --- | --- | --- |
| `PROF-01` | 이름 변경 (`NameEditor`) | `내 프로필` 시트(`X`/`Check` 헤더). 현재 활성 사용자의 이름(`names[active]`) 수정. | 최대 30자, 공백 저장 불가(`'이름을 입력해 주세요.'`). |
| `PROF-02` | 상징 색상 변경 (`SymbolColorEditor`) | `나` · `파트너` · `함께` 3행에 6색 팔레트([01-design-system.md](01-design-system.md#ds-02)) 표시. **서로 같은 색 선택 불가**(다른 대상이 사용 중인 색은 비활성화 + 대상 라벨 표시). **`파트너` 행은 읽기 전용**(`상대방 폰에서 변경` 안내). | 변경 시 캘린더·데이로그·검색 전체에 즉시 반영. |
| `PROF-03` | 문의하기 (`SupportDraft`) | 멀티라인 문의 내용 작성 후 `문의 내용 복사` 버튼으로 클립보드(`expo-clipboard`) 복사. | 입력 비어 있으면 복사 버튼 비활성화. |
| `PROF-04` | 로컬 프로필 전환 | 홈 `내 프로필` 팝오버 하단 및 캘린더 `SettingsSheet`에서 `active: 0 ↔ 1` 즉시 전환. | 1단계 로컬 테스트용 기능. 2단계 API 연동 시 실제 로그인 계정으로 대체. |

### 통합 검색 (`SRCH-*`)

| ID | 영역 | 규칙 | 비고 / 제약 |
| --- | --- | --- | --- |
| `SRCH-01` | 검색 스코프 · 필터 | `calendar`(`일정 검색`): `전체` / `나` / `파트너` / `함께`. `photos`(`데이로그 검색`): `전체` / `나` / `파트너`. | 전체화면 시트(`fullHeight`, `plainHeader`). |
| `SRCH-02` | 다중 키워드 매칭 | 공백으로 분리된 모든 단어가 `title`, `note`, `location` 중 하나 이상에 포함되는 항목을 한국어 로케일 소문자 비교(`toLocaleLowerCase('ko')`)로 필터링. | 본문 미리보기 시 선두 중복 제목 제거. |
| `SRCH-03` | 최근 검색어 · 결과 이동 | 스코프별 최근 검색어 최대 8개 영속 저장(중복 시 최상단 승격), 개별 `×` 삭제 및 `전체 삭제`. 결과 탭 시 캘린더는 해당 날짜 포커스 이동, 데이로그는 상세 시트 즉시 열기. | 검색어 비어 있을 때 최근 검색 + 검색 예시 힌트 카드 표시. |

---

## 3. 상태 · 예외 · 미저장 처리

- **미저장 확인**: `NameEditor`, `SymbolColorEditor`, `SupportDraft` 변경 후 닫기 시 확인 모달 표시.
- **클립보드 오류**: 복사 실패 시 `'문의 내용을 복사할 수 없어요.'` 안내.

---

## 4. 연관 데이터

- [09-data-and-storage.md](09-data-and-storage.md): `names`, `active`, `symbolColors`, `searchHistory`

---

## 5. 변경 이력

| 날짜 | 규칙 ID | 변경 요약 |
| --- | --- | --- |
| `2026-12-11` | `PROF-01` ~ `PROF-04`, `SRCH-01` ~ `SRCH-03` | v5 홈 프로필 팝오버 이관, 파트너 색상 읽기 전용, 중복 제목 제거 포함 초안 작성 |
