# 10. QA · 빌드 · CI/CD 스펙

| 항목 | 내용 |
| --- | --- |
| **문서 ID** | `OPS` |
| **관련 코드** | `package.json`, `app.json`, `app.config.js`, `plugins/withAndroidReleaseSigning.js`, `scripts/`, `.github/workflows/` |
| **참고 문서** | [docs/release-ci.md](../release-ci.md), [docs/demo-build.md](../demo-build.md) |
| **최종 갱신** | `2026-12-11` |

---

## 1. 자동화 검증 기준 (`OPS-01`)

| 검증 항목 | 명령 | 통과 기준 |
| --- | --- | --- |
| 타입 검사 | `npm run typecheck` | TypeScript 오류 0건 |
| 도메인 테스트 + 커버리지 | `npm run test:coverage` | `model.ts`, `holidays.ts`, `media-types.ts`, `coupleJournal.ts` 대상 Lines ≥ 90%, Functions ≥ 90%, Branches ≥ 85% |
| 네이티브 어댑터 커버리지 | `npm run test:coverage:native` | `src/services/**/*.native.ts` 대상 Lines/Functions/Branches ≥ 90% |
| 아바타 자산 무결성 | `npm run assets:wardrobe:check` | 여성·남성 매니페스트, 카탈로그, PNG 경계 일치 |
| 웹 데모 4해상도 스모크 | `npm run export:demo:web && npm run test:demo` | Playwright `393×852`, `320×568`, `568×320`, `820×1180` 전 화면 인터랙션 통과 |
| 공백 검사 | `git diff --check` | 경고 0건 |

---

## 2. Android APK 최적화 · 서명 빌드 (`OPS-02` ~ `OPS-03`)

| ID | 영역 | 규칙 |
| --- | --- | --- |
| `OPS-02` | 용량 최적화 (`scripts/build-android-apk.sh`, `build-demo.sh`) | `android.enableMinifyInReleaseBuilds=true` (R8), `android.enableShrinkResourcesInReleaseBuilds=true`, `android.enablePngCrunchInReleaseBuilds=true`, `android.enableBundleCompression=true`, `expo.useLegacyPackaging=true`, `expo.gif.enabled=false`, 기본 ABI `arm64-v8a` → **약 19MB APK** (초기 44MB 대비 ~57% 절감). |
| `OPS-03` | 버전 코드 · 서명 · 무결성 | `app.config.js`에서 `versionCode = major * 1_000_000 + minor * 1_000 + patch` 자동 산출(`ANDROID_VERSION_CODE` 오버라이드 가능). `withAndroidReleaseSigning.js`로 키스토어 서명 주입. 산출물은 `unzip -tq` 무결성 검증 및 `.sha256` 체크섬 생성. |

### 로컬 빌드 명령

- 일반 릴리즈 APK: `npm run build:android:apk` → `artifacts/android/daytwo-v<version>.apk`
- 데모 릴리즈 APK: `npm run build:android:apk:demo` → `artifacts/android/daytwo-demo-v<version>.apk`
- 배포용 데모 APK+ZIP: `npm run build:demo:android` → `artifacts/demo/android/daytwo-demo.apk` & `daytwo-demo.apk.zip`

---

## 3. GitHub Actions 워크플로 (`OPS-04`)

| 워크플로 | 파일 | 트리거 | 동작 |
| --- | --- | --- | --- |
| CI | `.github/workflows/ci.yml` | `main` push / PR | `typecheck`, `test:coverage`, `test:coverage:native`, `assets:wardrobe:check` |
| Release Please | `.github/workflows/release-please.yml` | `main` push | Conventional Commits 기반 Release PR 유지, 머지 시 태그·Release 생성 후 APK 빌드 호출 |
| Build Android APK | `.github/workflows/build-android-apk.yml` | `main` 코드 push / 수동(`workflow_dispatch`) / 릴리즈 호출 | `production` · `demo` 서명 APK 병렬 빌드, GitHub Releases **`latest`** 사전 릴리즈에 `daytwo-latest.apk`·`daytwo-demo-latest.apk` 즉시 게시(압축 없이 원클릭 다운로드) 및 정식 태그 릴리즈 첨부 |

---

## 4. 변경 이력

| 날짜 | 규칙 ID | 변경 요약 |
| --- | --- | --- |
| `2026-12-11` | `OPS-01` ~ `OPS-04` | 19MB R8 최적화, 4해상도 Playwright, GitHub Actions 3종 워크플로 기준 초안 작성 |
| `2026-12-11` | `OPS-04` | `main` 코드 푸시·수동 빌드 시 GitHub Releases `latest`에 직접 다운로드 가능한 `.apk` 자동 게시 추가 |
