# 릴리즈와 Android APK CI

DayTwo는 GitHub Actions와 `release-please`를 사용해 버전을 관리하고 일반·데모 Android APK를 자동으로 빌드한다.

## 워크플로 구성

| 워크플로 | 파일 | 동작 |
| --- | --- | --- |
| CI | [.github/workflows/ci.yml](../.github/workflows/ci.yml) | `main` 푸시와 PR마다 타입 검사, 테스트·커버리지, Expo 설정 검증(일반·데모), 아바타 자산 무결성 검증 실행 |
| Release Please | [.github/workflows/release-please.yml](../.github/workflows/release-please.yml) | Conventional Commits 기반으로 릴리즈 PR 생성·갱신, PR 머지 시 태그·GitHub Release 생성 후 APK 빌드 워크플로 호출 |
| Build Android APK | [.github/workflows/build-android-apk.yml](../.github/workflows/build-android-apk.yml) | `main` 코드 푸시·수동 실행 시 `production`/`demo` APK를 병렬 생성해 GitHub Releases의 **`latest`**(사전 릴리즈)에 `daytwo-latest.apk`·`daytwo-demo-latest.apk` 2개만 게시하고(이전 에셋 자동 정리, SHA-256은 릴리즈 노트에 표기), 정식 릴리즈 호출 시 `vX.Y.Z` 릴리즈에 `daytwo-vX.Y.Z.apk`·`daytwo-demo-vX.Y.Z.apk` 2개만 첨부 |

## 버전 관리 흐름 (`release-please`)

1. `main`에 Conventional Commits(`feat:`, `fix:`, `!` 등)로 커밋을 푸시한다.
2. `Release Please` 워크플로가 `package.json`, `package-lock.json`, `app.json`(`expo.version`), `CHANGELOG.md`를 갱신하는 Release PR을 자동으로 유지한다.
3. Release PR을 머지하면 `vX.Y.Z` 태그와 GitHub Release가 생성되고, `daytwo-vX.Y.Z.apk`와 `daytwo-demo-vX.Y.Z.apk` 2개 파일이 릴리즈 에셋으로 자동 첨부된다(중복 `push` 빌드는 자동 생략).
4. Android `versionCode`는 [app.config.js](../app.config.js)에서 `major * 1_000_000 + minor * 1_000 + patch`로 자동 계산된다.

## 수동 APK 빌드

릴리즈 전에도 GitHub Actions의 **Build Android APK** 워크플로에서 `Run workflow`를 눌러 `both`, `production`, `demo` 중 원하는 변형을 수동 빌드하고 아티팩트를 내려받을 수 있다.

로컬에서는 아래 명령을 사용한다.

```sh
npm run build:android:apk
npm run build:android:apk:demo
```

## 서명 키 시크릿

동일한 서명으로 기기 데이터를 유지하며 덮어쓰기 업데이트하려면 GitHub 저장소 Secrets에 아래 4개 값을 등록한다.

- `ANDROID_KEYSTORE_BASE64`: PKCS12 키스토어 파일의 base64 인코딩 문자열
- `ANDROID_KEYSTORE_PASSWORD`: 키스토어 비밀번호
- `ANDROID_KEY_ALIAS`: 키 별칭
- `ANDROID_KEY_PASSWORD`: 키 비밀번호

서명 설정은 [plugins/withAndroidReleaseSigning.js](../plugins/withAndroidReleaseSigning.js)가 `expo prebuild` 시 `android/app/build.gradle`에 주입한다.

## 추후 데모 APK 빌드 제거 방법

데모 APK를 더 이상 릴리즈에 포함하지 않으려면 아래 두 곳에서 `demo`만 제거하면 된다.

1. [.github/workflows/release-please.yml](../.github/workflows/release-please.yml)의 `variants: '["production","demo"]'` → `'["production"]'`
2. [.github/workflows/build-android-apk.yml](../.github/workflows/build-android-apk.yml)의 `workflow_call` 기본값과 `workflow_dispatch` 선택지
