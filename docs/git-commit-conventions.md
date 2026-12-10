# Git 커밋 컨벤션

DayTwo는 캠툴의 Conventional Commits 규약을 따른다. 커밋 제목을 읽으면
어느 영역에서 어떤 결과를 만들었는지 알 수 있어야 한다.

## 기본 형식

```text
<type>(<scope>): <summary>

[optional body]

[optional footer]
```

```text
feat(anniversary): show the next milestone on the home screen
fix(album): keep photos available after restarting the app
refactor(calendar): extract date calculations
docs(repo): define commit conventions
test(calendar): cover leap-day anniversaries
```

## Type

| Type | 사용 시점 |
| --- | --- |
| `feat` | 사용자가 사용할 수 있는 새 기능이나 기능 확장 |
| `fix` | 잘못된 동작, 오류, 회귀 문제 수정 |
| `refactor` | 동작을 유지하면서 코드 구조 개선 |
| `perf` | 측정 가능한 성능 개선 |
| `test` | 테스트 추가·수정 또는 테스트 구조 개선 |
| `docs` | README, 가이드, 용어 문서 등 문서만 변경 |
| `style` | 동작에 영향 없는 코드 포맷·표현 정리 |
| `build` | 빌드 도구, 패키지, 번들 설정 변경 |
| `ci` | 자동화·배포 파이프라인 변경 |
| `chore` | 그 밖의 저장소 유지보수 |
| `revert` | 이전 커밋 되돌리기 |

사용자에게 보이는 기능을 추가하거나 확장할 때 `feat`를, 잘못된 동작을 수정할
때 `fix`를 사용한다.

## Scope

변경의 주된 기능이나 구조 영역을 적는다. 한 도메인에 속하면 scope를 작성한다.
저장소 전반에 걸쳐 하나의 scope로 설명하기 어려울 때 생략할 수 있다.
새 제품 도메인은 아래 목록에 뜻을 함께 등록한다.

| Scope | 영역 |
| --- | --- |
| `home` | 홈 화면 |
| `anniversary` | D-day와 기념일 |
| `calendar` | 날짜 계산과 일정 |
| `album` | 사진·영상 앨범 |
| `places` | 방문 장소와 지도 |
| `notifications` | 기념일과 일정 알림 |
| `widget` | 홈 화면과 잠금 화면 위젯 |
| `sharing` | 커플 연결과 기록 공유 |
| `layout` | 내비게이션과 공통 화면 구조 |
| `i18n` | 번역과 지역별 표현 |
| `auth` | 로그인과 인증 |
| `config` | 실행 설정과 환경변수 |
| `tests` | 여러 도메인에 걸친 테스트 기반 |
| `repo` | 저장소 문서와 운영 규칙 |
| `deps` | 패키지와 lockfile |
| `release` | 앱 빌드와 스토어 배포 설정 |

## 제목 작성법

- 영어 명령형 현재 시제를 사용한다. 첫 글자를 소문자로 쓰고 마침표 없이 끝낸다.
- 변경 결과가 드러나게 구체적으로 쓴다.
- 전체 제목은 가능하면 72자 이내로 작성한다.
- `update files`, `fix bug`, `work in progress`처럼 범위를 알기 어려운 표현을 피한다.

## 기능 단위 커밋

- 커밋 하나에 독립적으로 설명하고 검토할 수 있는 기능이나 수정 의도 하나를 담는다.
- 기능에 직접 필요한 화면, 로직, 테스트, 문서는 함께 커밋한다.
- 기존 동작을 유지하면서 별도로 검토할 수 있는 선행 리팩터링은 먼저 커밋할 수 있다.
- 여러 기능을 제목에서 `and`로 연결해야 한다면 분리할 수 있는지 살펴본다.
- 각 커밋은 그 시점의 프로젝트에서 빌드 가능한 상태를 유지한다. `main`에 WIP 커밋을 남기지 않는다.

## 본문과 꼬리말

제목만으로 이유나 제약을 알기 어렵다면 본문에 변경 이유와 주요 제약을 적는다.
관련 이슈는 `Refs: #123`, 해결한 이슈는 `Closes: #123`으로 연결한다.
호환성을 깨는 변경은 scope가 있으면 닫는 괄호 뒤에, scope가 없으면 type 뒤에
`!`를 붙이고 꼬리말에 영향을 적는다.

```text
feat(sharing)!: replace legacy invitation links

BREAKING CHANGE: invitation links created with the previous format must be reissued.
```

## 커밋 전후 확인

1. `git status --short`로 변경 범위를 확인한다.
2. `git add -p` 또는 명시적인 파일 경로로 이번 커밋에 필요한 변경을 스테이징한다.
3. `git diff --cached --check`와 `git diff --cached`로 내용을 확인한다.
4. 변경에 필요한 빌드, 린트, 테스트를 실행한다.
5. 규약에 맞춰 커밋하고 `git log -1 --stat`으로 결과를 확인한다.
