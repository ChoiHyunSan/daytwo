# 07. 아바타 스튜디오 스펙

| 항목 | 내용 |
| --- | --- |
| **문서 ID** | `AVT` |
| **관련 코드** | `src/features/avatar/AvatarDressing.tsx`, `src/features/avatar/avatarStudio.tsx`, `src/features/avatar/avatarPng.ts`, `src/features/couple-journal/CouplePair.tsx` |
| **자산 경로** | `assets/wardrobe/` (여성), `assets/wardrobe/male/` (남성), `assets/design/pink-home/space-bg.png` |
| **디자인 기준** | Figma v5 아바타·배경 꾸미기 / [01-design-system.md](01-design-system.md#ds-04) |
| **최종 갱신** | `2026-12-11` |

---

## 1. 목적 및 진입 경로

- **목적**: 나와 파트너가 각자 원하는 남자·여자 커플 코디 세트와 배경을 꾸며 홈과 데이로그에 반영하고 PNG로 저장한다.
- **진입 경로**: 홈 `CouplePair` 스테이지 탭, 데이로그 갤러리(본인/`함께` 보기) 상단 `CouplePair` 탭.

---

## 2. 기능 규칙 (`AVT-01` ~ `AVT-06`)

| ID | 영역 | 규칙 | 비고 / 제약 |
| --- | --- | --- | --- |
| `AVT-01` | 독립 커플 코디 세트 | 사용자 `0`과 `1`은 각자 독립된 `CoupleOutfitSet({ male, female, background })`를 보유한다. 내 코디를 바꿔도 파트너의 코디 세트는 덮어쓰지 않는다. | 데이로그 파트너 보기 시 파트너가 만든 코디 세트가 그대로 표시됨. |
| `AVT-02` | `아바타` / `배경` 2탭 미리보기 | **`아바타` 탭**: 우주/UFO 배경 없이 깔끔한 미리보기 위에서 남/여 전환 및 7개 파츠 편집. **`배경` 탭**: 실제 커플 스테이지(남녀 동시 표시) 위에서 6종 배경 선택. | 배경 6종: [01-design-system.md](01-design-system.md#ds-04). |
| `AVT-03` | 7개 파츠 카테고리 · 자산 수량 | `앞머리(bang)` · `옆머리(side)` · `눈(eye)` · `눈썹(brow, '선택 안 함' 포함)` · `입(mouth)` · `상의(top)` · `하의(bottom)`. | **여성**: 9/18/8/5/13/13/9 + 얼굴 2 (총 75파츠). **남성**: 10/7/7/4/8/13/6 + 얼굴 1 (총 55파츠). |
| `AVT-04` | 1080×1337 SVG+PNG 합성 · 마스킹 | `StudioAvatar`가 `catalog.generated.json`의 타일 좌표·알파 컷아웃 마스크(`Cutout`)를 사용해 합성. 우주 배경(`showSpaceBg`) 위에서는 `opaqueBackdrop={true}`로 내부 흰 실루엣을 채워 행성 지평선이 캐릭터 선화 사이로 비치지 않게 처리. | 기본 미코디 상태에서는 투명 RGBA PNG(`avatar-male.png`, `avatar-female.png`) 사용. |
| `AVT-05` | 편집 편의 도구 | Undo(최대 30단계 `past`), 기본값 초기화, PNG 내보내기(`saveAvatarPng`), 웹 키보드 방향키 탐색 지원. | 열기 시 선택된 파츠 위치로 옵션 목록 자동 스크롤. |
| `AVT-06` | 자산 무결성 자동 검증 | `npm run assets:wardrobe`로 카탈로그 생성, `npm run assets:wardrobe:check`로 CI 및 로컬 무결성 검증. | 신규 파츠 추가 시 반드시 카탈로그 재생성 필요. |

---

## 3. 인터랙션 · 제스처 · 햅틱

| 동작 | 대상 | 결과 | 햅틱 |
| --- | --- | --- | --- |
| 탭 | 남/여 전환 버튼 | 편집 대상 `side('male' \| 'female')` 전환 | 없음 |
| 탭 | 파츠 옵션 썸네일 | 즉시 미리보기 반영 + Undo 스택 적재 | 없음 |
| 탭 | `PNG 저장` 버튼 | 현재 캐릭터를 PNG 파일로 저장/다운로드 | 없음 |

---

## 4. 상태 · 예외 · 미저장 처리

- **미저장 확인**: `draft.male`, `draft.female`, `draftBackground` 중 하나라도 저장본과 다르면 닫기 시 미저장 확인 모달 표시.
- **내보내기 중 잠금**: PNG 저장 또는 저장 중(`busy || exporting`) 모든 편집 버튼 잠금(`actionsDisabled`).

---

## 5. 연관 데이터

- [09-data-and-storage.md](09-data-and-storage.md): `outfitSets`, `CoupleOutfitSet`, `StudioAvatarLook`

---

## 6. 변경 이력

| 날짜 | 규칙 ID | 변경 요약 |
| --- | --- | --- |
| `2026-12-11` | `AVT-01` ~ `AVT-06` | v5 투명 우주 배경(`space-bg.png`), `opaqueBackdrop` 마스킹, `아바타`/`배경` 미리보기 분리 포함 초안 작성 |
