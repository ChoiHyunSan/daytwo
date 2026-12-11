# 09. 데이터 모델 · 저장소 · API 경계 스펙

| 항목 | 내용 |
| --- | --- |
| **문서 ID** | `DATA` |
| **관련 코드** | `src/features/couple-journal/coupleJournal.ts`, `src/shared/domain/model.ts`, `src/services/repository/`, `src/features/couple-journal/useCoupleJournal.ts` |
| **연관 저장소** | `../도토리데이-api` (2단계 연동 예정) |
| **최종 갱신** | `2026-12-12` |

> **Single Source of Truth**: 데이터 구조, 정규화·마이그레이션 규칙, 저장소 인터페이스, 2단계 API 확장 계약은 이 문서에만 정의한다.

---

## 1. 루트 스키마 `CoupleJournal` (`DATA-01`)

| 필드 | 타입 | 기본값 / 제약 |
| --- | --- | --- |
| `name` | `string` | `''` (최대 40자) |
| `firstDay` | `string` | `''` (`YYYY-MM-DD`) |
| `includeFirstDay` | `boolean` | `true` |
| `anniversaryReminder` | `boolean` | `false` |
| `names` | `[string, string]` | `['', '']` (인덱스 `0`=파트너, `1`=나; 최대 30자) |
| `bubbles` | `[string, string]` | `['', '']` (최대 20자) |
| `active` | `0 \| 1` | `1` |
| `outfitSets` | `Partial<Record<0 \| 1, CoupleOutfitSet>>` | `{}` (`{ male?, female?, background? }`) |
| `looks` / `backgrounds` | `Partial<Record<0 \| 1, ...>>` | 레거시 호환 필드 (`normalizeJournal`에서 `outfitSets`로 이관) |
| `records` | `DaylogEntry[]` | `{ id, version, date, note, location, media[] }` (레거시 `title`은 `normalizeJournal`에서 `note`로 병합, `mood` 제거) |
| `authors` | `Record<string, 0 \| 1>` | `{}` (기록 ID → 작성자) |
| `comments` | `Record<string, PhotoComment[]>` | `{}` (`{ id, author, note }`) |
| `media` | `Record<string, string>` | `{}` (미디어 ID → MIME 타입) |
| `memos` | `MemoNote[]` | `{ id, title, body, owner, category?, pinned, collapsed?, size, height?, order, homeOrder, background, textColor?, checklist, items[], images[], bold?, underline?, italic?, fontSize? }` |
| `memoCategories` | `string[]` | `[]` (최대 20자, `'전체'`·중복 제외) |
| `symbolColors` | `[number, number, number]` | `[1, 0, 2]` (중복 불가, 범위 `0..5`) |
| `searchHistory` | `Partial<Record<'calendar' \| 'photos', string[]>>` | `{}` (스코프별 최대 8개) |
| `homeLayout` | `{ showFeed: boolean }` | `{ showFeed: true }` |
| `schedules` | `Schedule[]` | `{ id, title, date, endDate, start, end, allDay, note, location?, reminder, owner: 0\|1\|2 }` |

---

## 2. 정규화 · 마이그레이션 (`DATA-02`)

`normalizeJournal(raw)`은 저장소에서 읽은 모든 데이터에 대해 아래 보정을 보장한다.

1. **글씨색 레거시 매핑**: `#2B2B2B → #000000`, `#C57D09 → #8C5600`, `#2D6CB5 → #3874CE`, `#6B4EAA → #533B99`.
2. **위젯 크기 스냅**: 숫자 `height`를 `sm(46) / md(100) / lg(154)` 중 가장 가까운 스냅 높이로 정규화.
3. **상징색 중복 보정**: 범위 밖이거나 중복된 `symbolColors`는 미사용 팔레트 인덱스로 자동 치환.
4. **아바타 코디 이관**: `outfitSets[active]`가 비어 있고 레거시 `looks`/`backgrounds`가 있으면 `outfitSets[active]`로 자동 마이그레이션.
5. **순번 재정렬**: `memos`의 `order`를 `0..n-1` 연속 정수로 정규화, `homeOrder` 누락 시 `order` 승계.

---

## 3. 저장소 경계 · 낙관적 상태 갱신 (`DATA-03`)

- **인터페이스 (`JournalRepository`)**: `readonly mode: 'local' | 'remote'`, `load(): Promise<CoupleJournal>`, `save(journal: CoupleJournal): Promise<void>`.
- **1단계 구현 (`LocalJournalRepository`)**: `AsyncStorage`에 JSON 직렬화 저장(`daytwo.journal.v1` / 데모 `daytwo.demo.v1`). 데모 첫 실행 시 `seedCoupleJournal()` 자동 시드(데이로그 5건, 댓글 3건, 샘플 사진 6종, 메모 6건, 카테고리 `요리`, 일정 5건, 파트너 커스텀 코디).
- **낙관적 업데이트 (`useCoupleJournal.update`)**: 상태 변환 결과를 React 상태에 즉시 반영한 뒤 비동기 `save()` 호출 → 편집 직후 프레임 드랍·빈 화면 방지.
- **플랫폼 어댑터 분리**: 미디어(`src/services/media/media.ts` ↔ `media.native.ts`), 알림(`src/services/reminders/reminders.ts` ↔ `reminders.native.ts`).

---

## 4. 2단계(DayTwo API) 연동 매핑 (`DATA-04`)

| 앱 도메인 | 2단계 `RemoteJournalRepository` 확장 필요사항 |
| --- | --- |
| 디데이 · 커플 이름 · 말풍선 | 커플 공간 메타데이터 `GET/PATCH` 확장 |
| 상징 색상 (`symbolColors`) | 커플 공유 설정 동기화 + 서버 중복 충돌 검증(`409`) + 본인/함께 수정 권한 제어 |
| 메모 · 체크리스트 · 카테고리 | 메모·카테고리 CRUD + 기기별 `homeOrder` / 공유 `order` 분리 정책 확정 |
| 다일 일정 (`schedules`) | `endDate`, `owner(0/1/2)`, `location` 필드 동기화 |
| 데이로그 · 코멘트 · 미디어 | 기존 기록·코멘트·미디어 API에 `location`, 최대 12개 첨부, 서명 URL 연결 (`title`/`mood` 미사용) |
| 커플 아바타 코디 세트 | 사용자별 `CoupleOutfitSet` JSON 저장·조회 |
| 충돌 · 재시도 | `도토리데이-api`의 멱등성 키 + 낙관적 버전 충돌(`version`) 처리 UI 연결 |

---

## 5. 변경 이력

| 날짜 | 규칙 ID | 변경 요약 |
| --- | --- | --- |
| `2026-12-11` | `DATA-01` ~ `DATA-04` | v5 스키마, 레거시 정규화, 낙관적 업데이트, 2단계 API 매핑 기준 초안 작성 |
| `2026-12-12` | `DATA-01`, `DATA-02` | `DaylogEntry`에서 미사용 `title`·`mood` 제거 및 레거시 `title` → `note` 정규화 마이그레이션 추가 |
